import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { GoogleGenAI, type Interactions } from '@google/genai'
import { Bot, InlineKeyboard, InputFile } from 'grammy'
import QRCode from 'qrcode'
import type { DiscoverySource, ItineraryVisit, ReferralRecord, VenueSampleItem } from '@/lib/deklinic'

const MODEL_ID = 'gemini-3.5-flash-lite'
const FALLBACK_MODEL_ID = 'gemini-4-hydrogen'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: {
    system_instruction: string
    previous_interaction_id?: string
    input: string | Interactions.FunctionResultStep[] | Array<{ type: string; [key: string]: unknown }>
    tools: Interactions.Tool[]
  }
) {
  const models = [MODEL_ID, FALLBACK_MODEL_ID]
  let lastError: unknown

  for (const model of models) {
    try {
      return await ai.interactions.create({
        model,
        system_instruction: params.system_instruction,
        previous_interaction_id: params.previous_interaction_id,
        input: params.input as string | Interactions.FunctionResultStep[],
        tools: params.tools,
      })
    } catch (err) {
      lastError = err
      if (params.previous_interaction_id) {
        try {
          return await ai.interactions.create({
            model,
            system_instruction: params.system_instruction,
            input: params.input as string | Interactions.FunctionResultStep[],
            tools: params.tools,
          })
        } catch (retryErr) {
          lastError = retryErr
        }
      }
    }
  }

  throw lastError
}

export async function generateConciergeSpeech(
  text: string,
  voice = 'Kore'
): Promise<Buffer | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return null

  const speechText = text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[•*#_`~[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 380)

  if (!speechText) return null

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } })
    const res = await ai.interactions.create({
      model: 'gemini-3.8-flash-tts',
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text: speechText,
              annotations: [{ type: 'speech_metadata', style: 'warm, welcoming Ghanaian hospitality' }],
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice }],
      },
    })

    if (res.output_audio?.data) {
      return Buffer.from(res.output_audio.data, 'base64')
    }
  } catch (err) {
    console.warn('TTS voice synthesis skipped:', err)
  }
  return null
}

export function markdownToTelegramHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
    .replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g, '<b>$1</b>')
    .replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, '<i>$1</i>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function replyHtml(ctx: any, text: string, extra?: Record<string, any>) {
  try {
    return await ctx.reply(text, { parse_mode: 'HTML', ...extra })
  } catch {
    const stripped = text.replace(/<[^>]+>/g, '')
    return await ctx.reply(stripped, extra)
  }
}

interface TelegramSessionRow {
  telegram_chat_id: string
  telegram_username: string | null
  guest_first_name: string | null
  source_id: string
  parent_referral_id: string | null
  last_interaction_id: string | null
  active_visit_code: string | null
  awaiting_story: boolean
  updated_at: string
}

interface SupporterDropRow {
  id: string
  drop_code: string
  supporter_name: string
  supporter_origin: string
  supporter_chat_id: string | null
  note: string | null
  total_meals: number
  claimed_meals: number
  created_at: string
}

function getStatelessSupabase() {
  return createSupabaseJsClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  )
}

export function getAppBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return 'http://localhost:3040'
}

export function getBotUsername(): string {
  return (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'DeKlinic_bot')
    .replace(/^@/, '')
    .trim()
}

export function buildTelegramDeepLink(payload: string): string {
  const cleanPayload = payload.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 64)
  return `https://t.me/${getBotUsername()}?start=${cleanPayload}`
}

function generateCode(prefix: string, len = 4): string {
  let suffix = ''
  for (let i = 0; i < len; i++) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return `${prefix}${suffix}`
}

function generateTelegramPassCode(originCity: string): string {
  const cityTag = originCity
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3)
  const prefix = cityTag.length === 3 ? `DK${cityTag}` : 'DK'
  return generateCode(prefix, prefix.length === 5 ? 3 : 4)
}

const CONCIERGE_TOOLS: Interactions.Tool[] = [
  {
    type: 'function',
    name: 'create_arrival_pass',
    description:
      'Creates and saves a De Klinic Accra Arrival Pass in Supabase once the guest gives their name, origin city, party size, and trip window. Pass optional supporter_drop_code if they are claiming one of 5 meals bought by a supporter.',
    parameters: {
      type: 'object',
      properties: {
        guest_name: { type: 'string', description: 'Guest name (e.g. Kofi Mensah).' },
        origin_city: { type: 'string', description: 'City and country travelling from (e.g. London, UK).' },
        party_size: { type: 'integer', description: 'Number of diners (1 to 30).' },
        arrival_window: { type: 'string', description: 'Planned dates in Accra (e.g. Dec 22).' },
        supporter_drop_code: {
          type: 'string',
          description: 'Optional GIFT code (e.g. GIFT501) if claiming a supporter-sponsored meal.',
        },
      },
      required: ['guest_name', 'origin_city', 'party_size', 'arrival_window'],
    },
  },
  {
    type: 'function',
    name: 'sponsor_five_meals',
    description:
      'Creates a "Supporter Buys Meals for 5 Followers" drop inspired by Portia Boateng, returning a shareable 5-slot Telegram deep link for followers to claim meals at De Klinic.',
    parameters: {
      type: 'object',
      properties: {
        supporter_name: { type: 'string', description: 'Name or handle of the supporter buying 5 meals.' },
        supporter_origin: { type: 'string', description: 'City/country of the supporter (e.g. London, UK).' },
        note: { type: 'string', description: 'Short message shown to the 5 followers who claim a meal.' },
      },
      required: ['supporter_name', 'supporter_origin'],
    },
  },
  {
    type: 'function',
    name: 'submit_visitor_story',
    description:
      'Publishes a short 1-sentence post-visit story from a confirmed guest to the De Klinic diaspora stories wall.',
    parameters: {
      type: 'object',
      properties: {
        headline: { type: 'string', description: 'Short 5-to-8 word headline.' },
        story_quote: { type: 'string', description: 'The guest quote.' },
      },
      required: ['headline', 'story_quote'],
    },
  },
]

async function formatMenuReply(): Promise<string> {
  const supabase = getStatelessSupabase()
  const { data } = await supabase
    .from('deklinic_venue_sample_data')
    .select('*')
    .eq('item_type', 'menu_item')
    .order('sort_order', { ascending: true })

  const items = (data ?? []) as VenueSampleItem[]
  const emojiMap: Record<string, string> = {
    tilapia: '🐟',
    banku: '🐟',
    goat: '🍢',
    kebab: '🍢',
    kyinkyinga: '🍢',
    jollof: '🍚',
    kelewele: '🍌',
    beer: '🍻',
    wine: '🥂',
    spritz: '🍹',
  }

  const sections = items.map((m) => {
    const titleLower = m.title.toLowerCase()
    const matchedEmoji =
      Object.entries(emojiMap).find(([k]) => titleLower.includes(k))?.[1] ?? '✨'
    const price = m.sample_price_label?.split('·')[0]?.trim() || 'Sample price'
    return [
      `${matchedEmoji} <b>${m.title}</b>`,
      `🏷️ <code>${price}</code>`,
      `${m.body}`,
    ].join('\n')
  })

  return [
    '✨ <b>DE KLINIC · EVENING GRILL & PUB MENU</b> 🇬🇭',
    '<i>(Sample menu & prices · confirm live rates at venue)</i>',
    '',
    sections.join('\n\n'),
    '',
    '👉 <b>Ready to lock your table in Accra?</b>',
    'Send your name, group size, and dates to get your instant QR Arrival Pass! 🎟',
  ].join('\n')
}

function formatDeliveryReply(): string {
  return [
    '🛵 <b>ACCRA DELIVERY COVERAGE</b> <i>(Sample)</i> 🇬🇭',
    '<i>(Pending live confirmation with De Klinic dispatch)</i>',
    '',
    '📍 <b>Neighbourhoods:</b> Osu, Labone, Cantonments, Airport Residential.',
    '⚡ <b>Rider Dispatch:</b> Direct motorbike delivery to your apartment, hotel, or Airbnb.',
    '🕒 <b>Kitchen Hours:</b> Tue–Thu 16:00–23:30 · Fri–Sun 13:00–01:30.',
    '',
    '💬 Tell me what you crave or tap 🎟 <b>Get Arrival Pass</b> to dine with us in person!',
  ].join('\n')
}

function formatGroupsReply(): string {
  return [
    '👥 <b>GROUP TABLES & DIASPORA GATHERINGS</b> ✨',
    '<i>Warm table hospitality in Accra for your crew</i>',
    '',
    '👋 <b>Walk-ins:</b> Always welcome for pairs & small groups.',
    '🎉 <b>Groups (4 to 20+):</b> December welcome dinners, birthdays & reunions.',
    '🔒 <b>Zero Deposit:</b> Lock an Arrival Pass so the kitchen and staff have your table ready.',
    '',
    '👉 Reply with your name, group size, and travel dates to generate your instant QR Pass! 🎟',
  ].join('\n')
}

function formatDeliveryAndGroupsReply(): string {
  return formatGroupsReply()
}

async function formatSupporterMealsReply(): Promise<string> {
  const supabase = getStatelessSupabase()
  const { data } = await supabase
    .from('deklinic_supporter_drops')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(3)

  const drops = (data ?? []) as SupporterDropRow[]
  const active = drops.find((d) => d.claimed_meals < d.total_meals)
  const activeText = active
    ? `🎁 <b>Active Drop:</b> <code>${active.drop_code}</code> by <b>${active.supporter_name}</b>\n🏷️ <b>Remaining:</b> ${active.total_meals - active.claimed_meals} of ${active.total_meals} meals left\n🔗 <a href="${buildTelegramDeepLink(`gift_${active.drop_code}`)}">Claim meal pass</a>`
    : 'No active drops right now — be the first to sponsor 5 meals!'

  return [
    '🎁 <b>5-FOLLOWER SUPPORTER MEALS</b>',
    '<i>Inspired by Portia serving meals bought by a supporter for 5 followers</i>',
    '',
    activeText,
    '',
    '• <b>Want to sponsor 5 meals?</b> Tell me <i>"Sponsor 5 meals from [Your Name], [Your City]"</i> to generate a shareable link.',
    '• <b>Want to claim an open meal?</b> Reply with your name, city, and dates along with the drop code.',
  ].join('\n')
}

function mainQuickKeyboard() {
  return new InlineKeyboard()
    .text('📋 Menu & Prices', 'action:menu')
    .text('🛵 Delivery', 'action:delivery')
    .row()
    .text('👥 Group Tables', 'action:groups')
    .text('🎁 5-Meal Drop', 'action:supporter')
    .row()
    .text('🎟 Get Arrival Pass (QR)', 'action:pass')
    .text('🎙 Voice Note', 'action:voice')
}

async function buildSystemInstruction(
  sourceLabel: string,
  guestNameHint: string | null,
  activeVisitCode: string | null
): Promise<string> {
  const supabase = getStatelessSupabase()
  const [{ data: sampleRaw }, { data: dropsRaw }] = await Promise.all([
    supabase
      .from('deklinic_venue_sample_data')
      .select('*')
      .order('sort_order', { ascending: true })
      .limit(20),
    supabase
      .from('deklinic_supporter_drops')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const items = (sampleRaw ?? []) as VenueSampleItem[]
  const drops = (dropsRaw ?? []) as SupporterDropRow[]

  const menuSummary = items
    .filter((i) => i.item_type === 'menu_item')
    .map((m) => `- ${m.title}: ${m.body} [${m.sample_price_label ?? 'Sample price'}]`)
    .join('\n')

  const factsSummary = items
    .filter((i) => i.item_type === 'venue_fact')
    .map((f) => `- ${f.title} (${f.subtitle}): ${f.body}`)
    .join('\n')

  const dropSummary = drops
    .map(
      (d) =>
        `- ${d.drop_code} by ${d.supporter_name} (${d.supporter_origin}): ${d.total_meals - d.claimed_meals}/${d.total_meals} meals remaining. Note: "${d.note ?? ''}"`
    )
    .join('\n')

  return [
    'You are the dedicated, warm, and knowledgeable De Klinic Restaurant & Pub Concierge in Accra, owned by Portia Boateng.',
    '',
    'STRICT SERVICE BOUNDARIES (MANDATORY):',
    '- You ONLY answer questions strictly relating to De Klinic Restaurant & Pub and the guest experience in Accra: our charcoal grill (tilapia, banku, kyinkyinga skewers, jollof), pub drinks (cold local beer, palm wine spritz), group bookings, arrival passes, Accra delivery coverage, supporter meal drops, location/directions, and dining recommendations for their Accra visit.',
    '- If a user asks about anything outside of De Klinic and visiting Accra (such as general coding, homework, politics, non-Ghanaian topics, stock trading, unrelated essays, or general AI tasks), POLITELY REFUSE and immediately steer them back to De Klinic. For example: "I am solely here as Portia\'s concierge for De Klinic in Accra! I can only assist with our grilled tilapia, pub vibe, group tables, or setting up your Arrival Pass. Are you planning a visit to Accra soon?"',
    '- Never act as a general AI assistant, programmer, or trivia bot.',
    '',
    'CONVERSATION & UX RULES (CRITICAL):',
    '- The guest ALREADY received their initial greeting from /start. NEVER repeat the "Akwaaba, [Name]! Welcome to De Klinic..." welcome monologue.',
    '- DO NOT re-announce the discovery channel or source in regular conversation unless the user explicitly asks about it.',
    '- If the guest says "Hello", "Hi", "Hey", or asks how you are, reply with a warm, natural 1-2 sentence response (e.g. "Hey! Great to have you here. Looking for menu favorites, group table arrangements, or ready to lock your Arrival Pass for Accra?").',
    '- EMOJI & STYLING: When presenting dishes, drinks, or pub features, ALWAYS use appetizing emojis and clean spacing (e.g. 🐟 for Tilapia & Banku, 🍢 for Kyinkyinga skewers, 🍚 for smoky Jollof, 🍻 for cold Club Beer or Palm Wine, 🛵 for delivery, 👥 for groups, 🎟 for passes, ✨ for Accra vibes).',
    '- Avoid dry, boring bullet points or robotic lists. Write vibrant, mouth-watering text with bold dish names and sample prices clearly stated.',
    '- Always state casually that prices, delivery zones, and group policies are sample figures pending live confirmation with the De Klinic team.',
    '- End recommendations with an inviting, friendly CTA with an emoji (e.g. "👉 Want me to lock in a table pass for your crew?").',
    `Guest context: name="${guestNameHint ?? 'Guest'}", source="${sourceLabel}"${
      activeVisitCode ? `, active pass="${activeVisitCode}"` : ''
    }.`,
    '',
    'SAMPLE MENU & PUB:',
    menuSummary,
    '',
    'DELIVERY, GROUPS & EVENTS (SAMPLE):',
    factsSummary,
    '',
    'ACTIVE SUPPORTER 5-FOLLOWER MEAL DROPS (SAMPLE):',
    dropSummary || '- None currently open; supporters can create one with sponsor_five_meals.',
    '',
    'TOOLS:',
    '- Call `create_arrival_pass` once you have guest_name, origin_city, party_size, and arrival_window (include supporter_drop_code if claiming a gifted meal).',
    '- Call `sponsor_five_meals` when a diaspora supporter wants to buy meals for 5 followers (ask for name & city if missing).',
    '- Call `submit_visitor_story` when a confirmed guest shares a 1-sentence dining story.',
  ]
    .filter(Boolean)
    .join('\n')
}

async function resolveStartPayload(rawPayload: string) {
  const supabase = getStatelessSupabase()
  const payload = rawPayload.trim()

  const { data: fallbackSources } = await supabase
    .from('deklinic_discovery_sources')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(10)

  const sources = (fallbackSources ?? []) as DiscoverySource[]
  const defaultSource = sources.find((s) => s.slug === 'uk-creator-ama') ?? sources[0]!

  if (payload.startsWith('gift_')) {
    const dropCode = payload.slice(5).toUpperCase()
    const { data: dropRaw } = await supabase
      .from('deklinic_supporter_drops')
      .select('*')
      .eq('drop_code', dropCode)
      .maybeSingle()

    return {
      source: defaultSource,
      parentReferralId: null,
      referringGuest: null,
      referralNote: null,
      supporterDrop: (dropRaw as SupporterDropRow | null) ?? null,
    }
  }

  if (payload.startsWith('ref_')) {
    const refCode = payload.slice(4).toLowerCase()
    const { data: clickedRef } = await supabase.rpc('deklinic_record_referral_click', {
      p_referral_code: refCode,
    })
    const referral = (clickedRef as ReferralRecord | null) ?? null
    if (referral?.id) {
      const [{ data: refSource }, { data: parentVisit }] = await Promise.all([
        supabase
          .from('deklinic_discovery_sources')
          .select('*')
          .eq('slug', `ref-${refCode}`)
          .maybeSingle(),
        supabase
          .from('deklinic_itinerary_visits')
          .select('*')
          .eq('id', referral.visit_id)
          .maybeSingle(),
      ])

      return {
        source: (refSource as DiscoverySource | null) ?? defaultSource,
        parentReferralId: referral.id,
        referringGuest: (parentVisit as ItineraryVisit | null) ?? null,
        referralNote: referral.personal_note,
        supporterDrop: null,
      }
    }
  }

  if (payload.startsWith('src_')) {
    const rawSlug = payload.slice(4).toLowerCase()
    const normalizedSlug = rawSlug.replace(/_/g, '-')
    const { data: matched } = await supabase
      .from('deklinic_discovery_sources')
      .select('*')
      .in('slug', [rawSlug, normalizedSlug])
      .limit(1)
      .maybeSingle()

    if (matched) {
      return {
        source: matched as DiscoverySource,
        parentReferralId: null,
        referringGuest: null,
        referralNote: null,
        supporterDrop: null,
      }
    }
  }

  return {
    source: defaultSource,
    parentReferralId: null,
    referringGuest: null,
    referralNote: null,
    supporterDrop: null,
  }
}

export function createDeKlinicBot(token: string) {
  const bot = new Bot(token)

  bot.use(async (ctx, next) => {
    const updateId = ctx.update.update_id
    if (updateId) {
      const supabase = getStatelessSupabase()
      const { error } = await supabase
        .from('deklinic_telegram_updates')
        .insert({ update_id: updateId })
      if (error) return
    }
    await next()
  })

  bot.command('start', async (ctx) => {
    const chatId = String(ctx.chat.id)
    const firstName = ctx.from?.first_name ?? 'Traveller'
    const username = ctx.from?.username ?? null
    const rawPayload = (ctx.match ?? '').trim()

    let topic: 'menu' | 'delivery' | 'groups' | 'supporter' | null = null
    let basePayload = rawPayload
    const topicMatch = rawPayload.match(/^(.*)__(menu|delivery|groups|supporter)$/)
    if (topicMatch) {
      basePayload = topicMatch[1]
      topic = topicMatch[2] as 'menu' | 'delivery' | 'groups' | 'supporter'
    }

    const resolved = await resolveStartPayload(basePayload)
    const supabase = getStatelessSupabase()

    await supabase.from('deklinic_telegram_sessions').upsert(
      {
        telegram_chat_id: chatId,
        telegram_username: username,
        guest_first_name: firstName,
        source_id: resolved.source.id,
        parent_referral_id: resolved.parentReferralId,
        last_interaction_id: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'telegram_chat_id' }
    )

    const cleanSource = resolved.source.label.replace(/\s*\([^)]*\)/g, '').trim()
    let intro = `<b>Akwaaba, ${firstName}!</b> 🇬🇭\nWelcome to <b>De Klinic Restaurant & Pub</b> in Accra.`

    if (resolved.supporterDrop) {
      const remaining =
        resolved.supporterDrop.total_meals - resolved.supporterDrop.claimed_meals
      intro += `\n\nYou opened a 5-follower meal drop (<code>${resolved.supporterDrop.drop_code}</code>) funded by <b>${resolved.supporterDrop.supporter_name}</b> (${remaining}/${resolved.supporterDrop.total_meals} meals left). Reply with your name, city, and dates to claim your meal!`
    } else if (resolved.referringGuest) {
      intro += `\n\n<b>${resolved.referringGuest.traveller_name}</b> recommended De Klinic to you${
        resolved.referralNote ? `: <i>"${resolved.referralNote}"</i>` : ''
      }.`
    } else {
      intro += `\nDiscovered via <b>${cleanSource}</b>.`
    }

    if (topic === 'menu') {
      await replyHtml(ctx, intro)
      await replyHtml(ctx, await formatMenuReply(), { reply_markup: mainQuickKeyboard() })
      return
    }
    if (topic === 'delivery') {
      await replyHtml(ctx, intro)
      await replyHtml(ctx, formatDeliveryReply(), { reply_markup: mainQuickKeyboard() })
      return
    }
    if (topic === 'groups') {
      await replyHtml(ctx, intro)
      await replyHtml(ctx, formatGroupsReply(), { reply_markup: mainQuickKeyboard() })
      return
    }
    if (topic === 'supporter') {
      await replyHtml(ctx, intro)
      await replyHtml(ctx, await formatSupporterMealsReply(), { reply_markup: mainQuickKeyboard() })
      return
    }

    await replyHtml(
      ctx,
      `${intro}\n\nTap a quick option below or chat directly with Portia's AI concierge:`,
      { reply_markup: mainQuickKeyboard() }
    )
  })

  bot.command('menu', async (ctx) => {
    await replyHtml(ctx, await formatMenuReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.command('groups', async (ctx) => {
    await replyHtml(ctx, formatGroupsReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.command('delivery', async (ctx) => {
    await replyHtml(ctx, formatDeliveryReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.command('supporter', async (ctx) => {
    await replyHtml(ctx, await formatSupporterMealsReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.command('voice', async (ctx) => {
    const firstName = ctx.from?.first_name ?? 'there'
    const audio = await generateConciergeSpeech(
      `Akwaaba ${firstName}! This is Portia's concierge at De Klinic in Accra. We have hot charcoal grilled tilapia, spiced goat kyinkyinga skewers, and cold local beer ready for you. Tell me when you are landing in Accra and group size to lock your arrival pass!`
    )
    if (audio) {
      await ctx.replyWithVoice(new InputFile(audio, 'deklinic-welcome.wav'), {
        caption: '🎙 Voice note from Portia\'s De Klinic Concierge',
        reply_markup: mainQuickKeyboard(),
      })
    } else {
      await replyHtml(ctx, 'Voice concierge is ready! Ask me anything or request your Arrival Pass.', {
        reply_markup: mainQuickKeyboard(),
      })
    }
  })

  bot.callbackQuery('action:menu', async (ctx) => {
    await ctx.answerCallbackQuery()
    await replyHtml(ctx, await formatMenuReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.callbackQuery('action:groups', async (ctx) => {
    await ctx.answerCallbackQuery()
    await replyHtml(ctx, formatGroupsReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.callbackQuery('action:delivery', async (ctx) => {
    await ctx.answerCallbackQuery()
    await replyHtml(ctx, formatDeliveryReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.callbackQuery('action:supporter', async (ctx) => {
    await ctx.answerCallbackQuery()
    await replyHtml(ctx, await formatSupporterMealsReply(), { reply_markup: mainQuickKeyboard() })
  })

  bot.callbackQuery('action:voice', async (ctx) => {
    await ctx.answerCallbackQuery()
    const firstName = ctx.from?.first_name ?? 'there'
    const audio = await generateConciergeSpeech(
      `Akwaaba ${firstName}! Welcome to De Klinic in Accra. Fresh tilapia on the charcoal grill, peppered goat kebabs, and ice cold drinks are waiting. Send me your group size and arrival date to get your arrival pass!`
    )
    if (audio) {
      await ctx.replyWithVoice(new InputFile(audio, 'deklinic-concierge.wav'), {
        caption: '🎙 Spoken concierge note from De Klinic in Accra',
        reply_markup: mainQuickKeyboard(),
      })
    } else {
      await ctx.reply('🎙 Voice note: Akwaaba! Tell me your travel dates and group size to lock your pass.')
    }
  })

  bot.callbackQuery('action:pass', async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      'Send me one quick message like:\n"Ama Boateng from London, group of 4, arriving Dec 22"\n\nI will lock your De Klinic Arrival Pass and drop your scannable QR code right here.'
    )
  })

  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim()
    if (!text || text.startsWith('/')) return

    const geminiKey = process.env.GEMINI_API_KEY?.trim()
    if (!geminiKey) {
      await ctx.reply(
        'Add GEMINI_API_KEY in your environment variables to enable AI concierge chat — meanwhile tap the menu buttons below:',
        { reply_markup: mainQuickKeyboard() }
      )
      return
    }

    const chatId = String(ctx.chat.id)
    const firstName = ctx.from?.first_name ?? null
    const username = ctx.from?.username ?? null
    const supabase = getStatelessSupabase()

    let { data: sessionRaw } = await supabase
      .from('deklinic_telegram_sessions')
      .select('*')
      .eq('telegram_chat_id', chatId)
      .maybeSingle()

    if (!sessionRaw) {
      const resolved = await resolveStartPayload('')
      const { data: inserted } = await supabase
        .from('deklinic_telegram_sessions')
        .insert({
          telegram_chat_id: chatId,
          telegram_username: username,
          guest_first_name: firstName,
          source_id: resolved.source.id,
        })
        .select('*')
        .single()
      sessionRaw = inserted
    }

    const session = sessionRaw as TelegramSessionRow
    const { data: sourceRaw } = await supabase
      .from('deklinic_discovery_sources')
      .select('*')
      .eq('id', session.source_id)
      .maybeSingle()

    const sourceLabel =
      (sourceRaw as DiscoverySource | null)?.label ?? 'Overseas Diaspora Discovery'

    const systemInstruction = await buildSystemInstruction(
      sourceLabel,
      firstName,
      session.active_visit_code
    )

    const ai = new GoogleGenAI({ apiKey: geminiKey })

    try {
      let interaction = await createInteractionWithFallback(ai, {
        system_instruction: systemInstruction,
        previous_interaction_id: session.last_interaction_id ?? undefined,
        input: text,
        tools: CONCIERGE_TOOLS,
      })

    let createdPass: {
      visitCode: string
      passUrl: string
      qrBuffer: Buffer
      guestName: string
      partySize: number
      arrivalWindow: string
      supporterLabel?: string
    } | null = null

    const functionResults: Interactions.FunctionResultStep[] = []

    for (const step of interaction.steps ?? []) {
      if (step.type === 'function_call') {
        const args = (step.arguments ?? {}) as Record<string, unknown>

        if (step.name === 'create_arrival_pass') {
          const guestName = String(args.guest_name || firstName || 'Diaspora Guest').trim()
          const originCity = String(args.origin_city || 'United Kingdom').trim()
          const partySize = Math.min(30, Math.max(1, Number(args.party_size) || 2))
          const arrivalWindow = String(args.arrival_window || 'December 2026').trim()
          const dropCodeRaw = String(args.supporter_drop_code || '').trim().toUpperCase()

          let supporterDropId: string | null = null
          let supporterLabel: string | undefined

          if (dropCodeRaw) {
            const { data: claimedDrop } = await supabase.rpc('deklinic_claim_supporter_meal', {
              p_drop_code: dropCodeRaw,
            })
            const drop = (claimedDrop as SupporterDropRow | null) ?? null
            if (drop?.id) {
              supporterDropId = drop.id
              supporterLabel = `Supporter meal (${drop.claimed_meals}/${drop.total_meals}) by ${drop.supporter_name}`
            }
          }

          let savedCode = ''
          for (let attempt = 0; attempt < 4; attempt++) {
            const candidate = generateTelegramPassCode(originCity)
            const { data: visitData, error } = await supabase
              .from('deklinic_itinerary_visits')
              .insert({
                visit_code: candidate,
                traveller_name: guestName,
                traveller_origin: originCity,
                traveller_contact: username ? `@${username}` : `tg:${chatId}`,
                trip_window: arrivalWindow,
                party_size: partySize,
                source_id: session.source_id,
                parent_referral_id: session.parent_referral_id,
                supporter_drop_id: supporterDropId,
                telegram_chat_id: chatId,
                status: 'saved',
              })
              .select('visit_code')
              .single()

            if (!error && visitData?.visit_code) {
              savedCode = visitData.visit_code
              break
            }
          }

          if (savedCode) {
            const baseUrl = getAppBaseUrl()
            const staffVerifyUrl = `${baseUrl}/staff?verify=${savedCode}`
            const passUrl = `${baseUrl}/itinerary/${savedCode}`
            const qrBuffer = await QRCode.toBuffer(staffVerifyUrl, {
              type: 'png',
              width: 420,
              margin: 2,
              color: { dark: '#221B16', light: '#FAF7F2' },
            })

            createdPass = {
              visitCode: savedCode,
              passUrl,
              qrBuffer,
              guestName,
              partySize,
              arrivalWindow,
              supporterLabel,
            }

            await supabase
              .from('deklinic_telegram_sessions')
              .update({
                active_visit_code: savedCode,
                updated_at: new Date().toISOString(),
              })
              .eq('telegram_chat_id', chatId)

            functionResults.push({
              type: 'function_result',
              call_id: step.id,
              name: step.name,
              result: JSON.stringify({
                ok: true,
                visit_code: savedCode,
                pass_url: passUrl,
                supporter_meal_claimed: Boolean(supporterDropId),
              }),
            })
          } else {
            functionResults.push({
              type: 'function_result',
              call_id: step.id,
              name: step.name,
              is_error: true,
              result: 'Could not save pass right now.',
            })
          }
        } else if (step.name === 'sponsor_five_meals') {
          const supporterName = String(args.supporter_name || firstName || 'Diaspora Supporter').trim()
          const supporterOrigin = String(args.supporter_origin || 'United Kingdom').trim()
          const note = String(
            args.note || 'First five followers visiting De Klinic eat on me!'
          ).trim()

          const dropCode = generateCode('GIFT', 4)
          const { data: dropData, error } = await supabase
            .from('deklinic_supporter_drops')
            .insert({
              drop_code: dropCode,
              supporter_name: supporterName,
              supporter_origin: supporterOrigin,
              supporter_chat_id: chatId,
              note,
              total_meals: 5,
              claimed_meals: 0,
            })
            .select('*')
            .single()

          if (!error && dropData) {
            const shareLink = buildTelegramDeepLink(`gift_${dropCode}`)
            functionResults.push({
              type: 'function_result',
              call_id: step.id,
              name: step.name,
              result: JSON.stringify({
                ok: true,
                drop_code: dropCode,
                total_meals: 5,
                share_link: shareLink,
              }),
            })
          } else {
            functionResults.push({
              type: 'function_result',
              call_id: step.id,
              name: step.name,
              is_error: true,
              result: 'Could not create supporter meal drop.',
            })
          }
        } else if (step.name === 'submit_visitor_story') {
          const headline = String(args.headline || 'Great night in Accra at De Klinic').trim()
          const quote = String(args.story_quote || text).trim()

          await supabase.from('deklinic_venue_sample_data').insert({
            item_type: 'visitor_story',
            title: headline.slice(0, 90),
            subtitle: `${firstName || 'Diaspora Guest'} · Shared via Telegram`,
            body: quote.slice(0, 400),
            badge_text: 'GUEST STORY (TELEGRAM)',
            is_sample: true,
            sort_order: 9,
          })

          await supabase
            .from('deklinic_telegram_sessions')
            .update({ awaiting_story: false, updated_at: new Date().toISOString() })
            .eq('telegram_chat_id', chatId)

          functionResults.push({
            type: 'function_result',
            call_id: step.id,
            name: step.name,
            result: JSON.stringify({ ok: true, published: true }),
          })
        }
      }
    }

      if (functionResults.length > 0) {
        interaction = await createInteractionWithFallback(ai, {
          system_instruction: systemInstruction,
          previous_interaction_id: interaction.id,
          tools: CONCIERGE_TOOLS,
          input: functionResults,
        })
      }

      await supabase
        .from('deklinic_telegram_sessions')
        .update({
          last_interaction_id: interaction.id,
          updated_at: new Date().toISOString(),
        })
        .eq('telegram_chat_id', chatId)

      if (createdPass) {
        await ctx.replyWithPhoto(new InputFile(createdPass.qrBuffer, `${createdPass.visitCode}.png`), {
          caption: [
            `DE KLINIC ARRIVAL PASS · ${createdPass.visitCode}`,
            `Guest: ${createdPass.guestName} (Party of ${createdPass.partySize})`,
            `Window: ${createdPass.arrivalWindow}`,
            createdPass.supporterLabel ? `Perk: ${createdPass.supporterLabel}` : '',
            '',
            `Show this QR or code ${createdPass.visitCode} at De Klinic in Accra.`,
            `Web Pass: ${createdPass.passUrl}`,
          ]
            .filter(Boolean)
            .join('\n'),
        })

        const voicePass = await generateConciergeSpeech(
          `Akwaaba ${createdPass.guestName}! Your De Klinic arrival pass ${createdPass.visitCode} for party of ${createdPass.partySize} is locked. We look forward to hosting you in Accra!`
        )
        if (voicePass) {
          await ctx.replyWithVoice(new InputFile(voicePass, `${createdPass.visitCode}.wav`))
        }
      }

      const replyText = interaction.output_text?.trim()
      if (replyText) {
        await replyHtml(ctx, markdownToTelegramHtml(replyText))
      }
    } catch (err) {
      console.error('Gemini concierge error:', err)
      await replyHtml(
        ctx,
        'De Klinic concierge is momentarily busy — please tap one of the quick buttons below or send your trip details again in a few seconds.',
        { reply_markup: mainQuickKeyboard() }
      )
    }
  })

  bot.on('message:voice', async (ctx) => {
    const geminiKey = process.env.GEMINI_API_KEY?.trim()
    if (!geminiKey) {
      await ctx.reply('Voice concierge requires GEMINI_API_KEY configured.', {
        reply_markup: mainQuickKeyboard(),
      })
      return
    }

    try {
      const file = await ctx.getFile()
      if (!file.file_path) {
        await ctx.reply('Could not load voice note. Please type your message.', {
          reply_markup: mainQuickKeyboard(),
        })
        return
      }

      const voiceUrl = `https://api.telegram.org/file/bot${token}/${file.file_path}`
      const voiceRes = await fetch(voiceUrl)
      const audioBuffer = Buffer.from(await voiceRes.arrayBuffer())

      const chatId = String(ctx.chat.id)
      const firstName = ctx.from?.first_name ?? 'there'
      const username = ctx.from?.username ?? null
      const supabase = getStatelessSupabase()

      let { data: sessionRaw } = await supabase
        .from('deklinic_telegram_sessions')
        .select('*')
        .eq('telegram_chat_id', chatId)
        .maybeSingle()

      if (!sessionRaw) {
        const resolved = await resolveStartPayload('')
        const { data: inserted } = await supabase
          .from('deklinic_telegram_sessions')
          .insert({
            telegram_chat_id: chatId,
            telegram_username: username,
            guest_first_name: firstName,
            source_id: resolved.source.id,
          })
          .select('*')
          .single()
        sessionRaw = inserted
      }

      const session = sessionRaw as TelegramSessionRow
      const { data: sourceRaw } = await supabase
        .from('deklinic_discovery_sources')
        .select('*')
        .eq('id', session.source_id)
        .maybeSingle()

      const sourceLabel = (sourceRaw as DiscoverySource | null)?.label ?? 'Overseas Diaspora Discovery'
      const systemInstruction = await buildSystemInstruction(
        sourceLabel,
        firstName,
        session.active_visit_code
      )

      const ai = new GoogleGenAI({ apiKey: geminiKey })
      const interaction = await ai.interactions.create({
        model: MODEL_ID,
        system_instruction: systemInstruction,
        previous_interaction_id: session.last_interaction_id ?? undefined,
        input: [
          {
            type: 'audio',
            data: audioBuffer.toString('base64'),
            mime_type: 'audio/ogg',
          },
          {
            type: 'text',
            text: 'Listen to the guest\'s spoken voice note and provide a concise, welcoming concierge reply or execute appropriate tools.',
          },
        ] as unknown as string,
        tools: CONCIERGE_TOOLS,
      })

      const replyText = interaction.output_text?.trim() || 'Akwaaba! I heard your message.'
      await replyHtml(ctx, markdownToTelegramHtml(replyText), { reply_markup: mainQuickKeyboard() })

      const speechAudio = await generateConciergeSpeech(replyText)
      if (speechAudio) {
        await ctx.replyWithVoice(new InputFile(speechAudio, 'concierge-reply.wav'))
      }
    } catch (err) {
      console.error('Voice processing error:', err)
      await replyHtml(ctx, 'I received your voice note! Tell me your group size and arrival dates, or tap below:', {
        reply_markup: mainQuickKeyboard(),
      })
    }
  })

  return bot
}

export async function sendTelegramVisitConfirmedPush(params: {
  telegramChatId: string
  travellerName: string
  visitCode: string
  referralCode: string
}): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  if (!token) return false

  const baseUrl = getAppBaseUrl()
  const webShareLink = `${baseUrl}/?ref=${params.referralCode}`
  const tgShareLink = buildTelegramDeepLink(`ref_${params.referralCode}`)

  const message = [
    `Welcome to De Klinic, ${params.travellerName}! Your arrival pass (${params.visitCode}) is confirmed at the table. Enjoy the food and Accra vibes.`,
    '',
    'Share with a friend, group host, or travel curator:',
    `• Web link: ${webShareLink}`,
    `• Telegram link: ${tgShareLink}`,
    '',
    'Reply with 1 sentence about your meal to post on our diaspora wall, or say "Sponsor 5 meals" to treat 5 followers!',
  ].join('\n')

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: params.telegramChatId,
        text: message,
        disable_web_page_preview: true,
      }),
    })
    return res.ok
  } catch {
    return false
  }
}
