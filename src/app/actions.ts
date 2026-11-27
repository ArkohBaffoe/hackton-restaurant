'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { sendTelegramVisitConfirmedPush } from '@/lib/telegram-concierge'
import type { AudienceType, ItineraryVisit, ReferralRecord } from '@/lib/deklinic'

export interface ActionState {
  ok: boolean
  error?: string
  message?: string
  visitCode?: string
  referralCode?: string
  telegramPushed?: boolean
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function generateVisitCode(): string {
  let suffix = ''
  for (let i = 0; i < 4; i++) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return `DK${suffix}`
}

export async function saveToItineraryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const travellerName = String(formData.get('travellerName') ?? '').trim()
  const travellerOrigin = String(formData.get('travellerOrigin') ?? '').trim()
  const travellerContact = String(formData.get('travellerContact') ?? '').trim()
  const tripWindow = String(formData.get('tripWindow') ?? '').trim()
  const partySizeRaw = Number(formData.get('partySize') ?? 2)
  const sourceId = String(formData.get('sourceId') ?? '').trim()
  const parentReferralId = String(formData.get('parentReferralId') ?? '').trim()

  if (travellerName.length < 2 || travellerName.length > 80) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' }
  }
  if (travellerOrigin.length < 2 || travellerOrigin.length > 80) {
    return { ok: false, error: 'Please enter the city or country you are flying in from.' }
  }
  if (tripWindow.length < 3 || tripWindow.length > 60) {
    return { ok: false, error: 'Please enter when you plan to be in Ghana (for example December 2026).' }
  }
  if (!Number.isInteger(partySizeRaw) || partySizeRaw < 1 || partySizeRaw > 30) {
    return { ok: false, error: 'Group size must be between 1 and 30 guests.' }
  }
  if (!sourceId) {
    return { ok: false, error: 'Missing discovery source reference. Refresh the page and try again.' }
  }

  const supabase = await createClient()
  let createdCode = ''

  for (let attempt = 0; attempt < 4; attempt++) {
    const candidate = generateVisitCode()
    const { data, error } = await supabase
      .from('deklinic_itinerary_visits')
      .insert({
        visit_code: candidate,
        traveller_name: travellerName,
        traveller_origin: travellerOrigin,
        traveller_contact: travellerContact.length > 0 ? travellerContact : null,
        trip_window: tripWindow,
        party_size: partySizeRaw,
        source_id: sourceId,
        parent_referral_id: parentReferralId.length > 0 ? parentReferralId : null,
        status: 'saved',
      })
      .select('visit_code')
      .single()

    if (!error && data?.visit_code) {
      createdCode = data.visit_code
      break
    }
  }

  if (!createdCode) {
    return {
      ok: false,
      error: 'Could not save your itinerary pass right now. Please try again.',
    }
  }

  const cookieStore = await cookies()
  cookieStore.set('deklinic_active_visit', createdCode, {
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
  })

  revalidatePath('/staff')
  revalidatePath('/trace')
  redirect(`/itinerary/${createdCode}`)
}

export async function confirmVisitAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const visitCode = String(formData.get('visitCode') ?? '')
    .trim()
    .toUpperCase()
  const staffPin = String(formData.get('staffPin') ?? '').trim()
  const staffName = String(formData.get('staffName') ?? 'Accra Floor Host').trim()
  const expectedPin = process.env.DEKLINIC_STAFF_PIN || '2330'

  if (!visitCode) {
    return { ok: false, error: 'Enter or select a guest arrival code first.' }
  }
  if (staffPin !== expectedPin) {
    return {
      ok: false,
      error: 'Incorrect staff PIN. For prototype demos, enter 2330.',
    }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('deklinic_confirm_visit', {
    p_visit_code: visitCode,
    p_staff_pin: staffPin,
    p_staff_name: staffName || 'Accra Floor Host',
  })

  if (error || !data) {
    const notFound = error?.message?.toLowerCase().includes('not found')
    return {
      ok: false,
      error: notFound
        ? `No saved itinerary found for code ${visitCode}. Check the code on the guest pass.`
        : error?.message || 'Unable to confirm visit right now.',
    }
  }

  const confirmedVisit = data as ItineraryVisit
  let telegramPushed = false

  // Mint or retrieve the guest's referral link automatically so Telegram push includes it right away
  const { data: autoReferralData } = await supabase.rpc('deklinic_create_referral', {
    p_visit_code: confirmedVisit.visit_code,
    p_audience_type: 'friend',
    p_personal_note: `Visited De Klinic in Accra — add it to your Ghana trip plan.`,
  })

  const autoReferral = (autoReferralData as ReferralRecord | null) ?? null

  if (confirmedVisit.telegram_chat_id && autoReferral?.referral_code) {
    telegramPushed = await sendTelegramVisitConfirmedPush({
      telegramChatId: confirmedVisit.telegram_chat_id,
      travellerName: confirmedVisit.traveller_name,
      visitCode: confirmedVisit.visit_code,
      referralCode: autoReferral.referral_code,
    })

    await supabase
      .from('deklinic_telegram_sessions')
      .update({ awaiting_story: true, updated_at: new Date().toISOString() })
      .eq('telegram_chat_id', confirmedVisit.telegram_chat_id)
  }

  revalidatePath('/staff')
  revalidatePath('/trace')
  revalidatePath(`/itinerary/${confirmedVisit.visit_code}`)

  return {
    ok: true,
    visitCode: confirmedVisit.visit_code,
    referralCode: autoReferral?.referral_code,
    telegramPushed,
    message: telegramPushed
      ? `Confirmed ${confirmedVisit.traveller_name} (${confirmedVisit.visit_code}) and sent their referral link on Telegram`
      : `Confirmed ${confirmedVisit.traveller_name} (${confirmedVisit.visit_code}) at De Klinic`,
  }
}

export async function createReferralAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const visitCode = String(formData.get('visitCode') ?? '')
    .trim()
    .toUpperCase()
  const audienceType = String(formData.get('audienceType') ?? 'friend') as AudienceType
  const personalNote = String(formData.get('personalNote') ?? '').trim()

  if (!visitCode) {
    return { ok: false, error: 'Missing itinerary visit code.' }
  }
  if (!['friend', 'community_host', 'travel_curator'].includes(audienceType)) {
    return { ok: false, error: 'Choose who you are sharing this link with.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('deklinic_create_referral', {
    p_visit_code: visitCode,
    p_audience_type: audienceType,
    p_personal_note: personalNote.length > 0 ? personalNote : null,
  })

  if (error || !data) {
    return {
      ok: false,
      error:
        error?.message ||
        'Could not create referral link. Make sure staff confirmed the visit first.',
    }
  }

  const referral = data as ReferralRecord

  revalidatePath(`/itinerary/${visitCode}`)
  revalidatePath('/trace')

  return {
    ok: true,
    referralCode: referral.referral_code,
    message: 'Referral link ready to share.',
  }
}
