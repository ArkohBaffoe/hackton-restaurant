import { createClient } from '@/lib/supabase/server'

export type ChannelType = 'creator' | 'ai_answer' | 'itinerary' | 'referral'
export type AudienceType = 'friend' | 'community_host' | 'travel_curator'

export interface DiscoverySource {
  id: string
  slug: string
  label: string
  channel_type: ChannelType
  origin_region: string
  referrer_note: string | null
  created_at: string
}

export interface VenueSampleItem {
  id: string
  item_type: 'menu_item' | 'visitor_story' | 'venue_fact'
  title: string
  subtitle: string
  body: string
  sample_price_label: string | null
  badge_text: string | null
  is_sample: boolean
  sort_order: number
  created_at: string
}

export interface ItineraryVisit {
  id: string
  visit_code: string
  traveller_name: string
  traveller_origin: string
  traveller_contact: string | null
  trip_window: string
  party_size: number
  source_id: string
  parent_referral_id: string | null
  supporter_drop_id: string | null
  telegram_chat_id: string | null
  status: 'saved' | 'confirmed'
  saved_at: string
  confirmed_at: string | null
  confirmed_by_staff: string | null
}

export interface ReferralRecord {
  id: string
  visit_id: string
  referral_code: string
  audience_type: AudienceType
  personal_note: string | null
  click_count: number
  created_at: string
}

export interface LandingAttribution {
  mode: 'referral' | 'source' | 'default'
  activeSource: DiscoverySource
  referral: ReferralRecord | null
  referringVisit: ItineraryVisit | null
  presetSources: DiscoverySource[]
}

export async function resolveLandingAttribution(
  srcSlug?: string,
  refCode?: string
): Promise<LandingAttribution> {
  const supabase = await createClient()

  const { data: allSourcesRaw } = await supabase
    .from('deklinic_discovery_sources')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(30)

  const allSources = (allSourcesRaw ?? []) as DiscoverySource[]
  const presetSources = allSources.filter((s) => s.channel_type !== 'referral')
  const fallbackSource: DiscoverySource =
    presetSources.find((s) => s.slug === 'uk-creator-ama') ??
    presetSources[0] ?? {
      id: '',
      slug: 'uk-creator-ama',
      label: 'Instagram reel by Ama Owusu (London food creator)',
      channel_type: 'creator',
      origin_region: 'United Kingdom',
      referrer_note: 'Put De Klinic on your first Friday night in Accra list.',
      created_at: new Date().toISOString(),
    }

  if (refCode && refCode.trim().length > 0) {
    const cleanRef = refCode.trim().toLowerCase()
    const { data: clickedReferral } = await supabase.rpc('deklinic_record_referral_click', {
      p_referral_code: cleanRef,
    })

    const referral = (clickedReferral as ReferralRecord | null) ?? null
    if (referral && referral.id) {
      const { data: parentVisitRaw } = await supabase
        .from('deklinic_itinerary_visits')
        .select('*')
        .eq('id', referral.visit_id)
        .maybeSingle()

      const referringVisit = (parentVisitRaw as ItineraryVisit | null) ?? null
      const { data: refSourceRaw } = await supabase
        .from('deklinic_discovery_sources')
        .select('*')
        .eq('slug', `ref-${cleanRef}`)
        .maybeSingle()

      const refSource = (refSourceRaw as DiscoverySource | null) ?? fallbackSource

      return {
        mode: 'referral',
        activeSource: refSource,
        referral,
        referringVisit,
        presetSources,
      }
    }
  }

  if (srcSlug && srcSlug.trim().length > 0) {
    const matched = allSources.find((s) => s.slug === srcSlug.trim().toLowerCase())
    if (matched) {
      return {
        mode: 'source',
        activeSource: matched,
        referral: null,
        referringVisit: null,
        presetSources,
      }
    }
  }

  return {
    mode: 'default',
    activeSource: fallbackSource,
    referral: null,
    referringVisit: null,
    presetSources,
  }
}

export async function getVenueSampleContent() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('deklinic_venue_sample_data')
    .select('*')
    .order('sort_order', { ascending: true })
    .limit(50)

  const items = (data ?? []) as VenueSampleItem[]
  return {
    menuItems: items.filter((i) => i.item_type === 'menu_item'),
    visitorStories: items.filter((i) => i.item_type === 'visitor_story'),
    venueFacts: items.filter((i) => i.item_type === 'venue_fact'),
  }
}

export interface VisitLineageDetail {
  visit: ItineraryVisit
  source: DiscoverySource | null
  parentReferral: ReferralRecord | null
  parentGuest: ItineraryVisit | null
  ownReferrals: ReferralRecord[]
  downstreamSaves: ItineraryVisit[]
}

export async function getVisitWithLineage(visitCode: string): Promise<VisitLineageDetail | null> {
  const supabase = await createClient()
  const cleanCode = visitCode.trim().toUpperCase()

  const { data: visitRaw } = await supabase
    .from('deklinic_itinerary_visits')
    .select('*')
    .eq('visit_code', cleanCode)
    .maybeSingle()

  const visit = (visitRaw as ItineraryVisit | null) ?? null
  if (!visit) return null

  const [{ data: sourceRaw }, { data: ownReferralsRaw }] = await Promise.all([
    supabase
      .from('deklinic_discovery_sources')
      .select('*')
      .eq('id', visit.source_id)
      .maybeSingle(),
    supabase
      .from('deklinic_referrals')
      .select('*')
      .eq('visit_id', visit.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  const ownReferrals = (ownReferralsRaw ?? []) as ReferralRecord[]

  let parentReferral: ReferralRecord | null = null
  let parentGuest: ItineraryVisit | null = null
  if (visit.parent_referral_id) {
    const { data: pRefRaw } = await supabase
      .from('deklinic_referrals')
      .select('*')
      .eq('id', visit.parent_referral_id)
      .maybeSingle()
    parentReferral = (pRefRaw as ReferralRecord | null) ?? null

    if (parentReferral) {
      const { data: pGuestRaw } = await supabase
        .from('deklinic_itinerary_visits')
        .select('*')
        .eq('id', parentReferral.visit_id)
        .maybeSingle()
      parentGuest = (pGuestRaw as ItineraryVisit | null) ?? null
    }
  }

  let downstreamSaves: ItineraryVisit[] = []
  if (ownReferrals.length > 0) {
    const refIds = ownReferrals.map((r) => r.id)
    const { data: childrenRaw } = await supabase
      .from('deklinic_itinerary_visits')
      .select('*')
      .in('parent_referral_id', refIds)
      .order('saved_at', { ascending: false })
      .limit(25)
    downstreamSaves = (childrenRaw ?? []) as ItineraryVisit[]
  }

  return {
    visit,
    source: (sourceRaw as DiscoverySource | null) ?? null,
    parentReferral,
    parentGuest,
    ownReferrals,
    downstreamSaves,
  }
}

export interface StaffQueueItem {
  visit: ItineraryVisit
  source: DiscoverySource | null
}

export async function getStaffVisitorQueue(): Promise<StaffQueueItem[]> {
  const supabase = await createClient()
  const [{ data: visitsRaw }, { data: sourcesRaw }] = await Promise.all([
    supabase
      .from('deklinic_itinerary_visits')
      .select('*')
      .order('saved_at', { ascending: false })
      .limit(50),
    supabase.from('deklinic_discovery_sources').select('*').limit(100),
  ])

  const visits = (visitsRaw ?? []) as ItineraryVisit[]
  const sourceMap = new Map<string, DiscoverySource>()
  for (const s of (sourcesRaw ?? []) as DiscoverySource[]) {
    sourceMap.set(s.id, s)
  }

  return visits.map((visit) => ({
    visit,
    source: sourceMap.get(visit.source_id) ?? null,
  }))
}

export interface TraceChainRow {
  visit: ItineraryVisit
  source: DiscoverySource | null
  rootSource: DiscoverySource | null
  referredByGuest: ItineraryVisit | null
  parentReferral: ReferralRecord | null
  referralsShared: ReferralRecord[]
  downstreamVisits: ItineraryVisit[]
}

export interface AttributionDashboardData {
  metrics: {
    activeSourcesCount: number
    totalSaved: number
    totalConfirmed: number
    totalReferralsShared: number
    totalReferralClicks: number
    referredSavesCount: number
  }
  sources: DiscoverySource[]
  chains: TraceChainRow[]
}

export async function getFullAttributionTrace(
  channelFilter?: string
): Promise<AttributionDashboardData> {
  const supabase = await createClient()

  const [{ data: sourcesRaw }, { data: visitsRaw }, { data: referralsRaw }] = await Promise.all([
    supabase
      .from('deklinic_discovery_sources')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(100),
    supabase
      .from('deklinic_itinerary_visits')
      .select('*')
      .order('saved_at', { ascending: false })
      .limit(100),
    supabase
      .from('deklinic_referrals')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  const sources = (sourcesRaw ?? []) as DiscoverySource[]
  const visits = (visitsRaw ?? []) as ItineraryVisit[]
  const referrals = (referralsRaw ?? []) as ReferralRecord[]

  const sourceById = new Map(sources.map((s) => [s.id, s]))
  const visitById = new Map(visits.map((v) => [v.id, v]))
  const referralById = new Map(referrals.map((r) => [r.id, r]))

  const referralsByVisit = new Map<string, ReferralRecord[]>()
  for (const r of referrals) {
    const list = referralsByVisit.get(r.visit_id) ?? []
    list.push(r)
    referralsByVisit.set(r.visit_id, list)
  }

  const childrenByReferral = new Map<string, ItineraryVisit[]>()
  for (const v of visits) {
    if (v.parent_referral_id) {
      const list = childrenByReferral.get(v.parent_referral_id) ?? []
      list.push(v)
      childrenByReferral.set(v.parent_referral_id, list)
    }
  }

  const resolveRootSource = (v: ItineraryVisit, depth = 0): DiscoverySource | null => {
    if (depth > 5) return sourceById.get(v.source_id) ?? null
    if (v.parent_referral_id) {
      const pRef = referralById.get(v.parent_referral_id)
      const pVisit = pRef ? visitById.get(pRef.visit_id) : undefined
      if (pVisit) return resolveRootSource(pVisit, depth + 1)
    }
    return sourceById.get(v.source_id) ?? null
  }

  let chains: TraceChainRow[] = visits.map((visit) => {
    const source = sourceById.get(visit.source_id) ?? null
    const parentReferral = visit.parent_referral_id
      ? (referralById.get(visit.parent_referral_id) ?? null)
      : null
    const referredByGuest = parentReferral
      ? (visitById.get(parentReferral.visit_id) ?? null)
      : null
    const referralsShared = referralsByVisit.get(visit.id) ?? []
    const downstreamVisits = referralsShared.flatMap((r) => childrenByReferral.get(r.id) ?? [])

    return {
      visit,
      source,
      rootSource: resolveRootSource(visit),
      referredByGuest,
      parentReferral,
      referralsShared,
      downstreamVisits,
    }
  })

  if (channelFilter && channelFilter !== 'all') {
    chains = chains.filter((c) => c.source?.channel_type === channelFilter)
  }

  return {
    metrics: {
      activeSourcesCount: sources.filter((s) => s.channel_type !== 'referral').length,
      totalSaved: visits.length,
      totalConfirmed: visits.filter((v) => v.status === 'confirmed').length,
      totalReferralsShared: referrals.length,
      totalReferralClicks: referrals.reduce((sum, r) => sum + r.click_count, 0),
      referredSavesCount: visits.filter((v) => Boolean(v.parent_referral_id)).length,
    },
    sources,
    chains,
  }
}
