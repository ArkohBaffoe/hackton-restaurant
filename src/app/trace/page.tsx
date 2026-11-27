import Link from 'next/link'
import { getFullAttributionTrace } from '@/lib/deklinic'
import { RouteSignature, SectionStep } from '@/components/ui-primitives'
import { ArrowUpRight, Check, Clock } from 'lucide-react'

export const dynamic = 'force-dynamic'

interface TracePageProps {
  searchParams: Promise<{ channel?: string }>
}

function shortDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const FILTERS = [
  { key: 'all', label: 'All channels' },
  { key: 'creator', label: 'Creators' },
  { key: 'ai_answer', label: 'AI travel answers' },
  { key: 'itinerary', label: 'Curated guides' },
  { key: 'referral', label: 'Guest referrals' },
]

export default async function TraceDashboardPage({ searchParams }: TracePageProps) {
  const params = await searchParams
  const activeFilter = params.channel || 'all'
  const { metrics, sources, chains } = await getFullAttributionTrace(activeFilter)

  const conversionPct =
    metrics.totalSaved > 0
      ? Math.round((metrics.totalConfirmed / metrics.totalSaved) * 100)
      : 0

  // Aggregate saved vs confirmed per source for the primary comparison bar chart
  const allChainsUnfiltered =
    activeFilter === 'all' ? chains : (await getFullAttributionTrace('all')).chains

  const channelRows = sources
    .map((src) => {
      const matching = allChainsUnfiltered.filter((c) => c.source?.id === src.id)
      const saved = matching.length
      const confirmed = matching.filter((c) => c.visit.status === 'confirmed').length
      return {
        id: src.id,
        label: src.label,
        region: src.origin_region,
        saved,
        confirmed,
      }
    })
    .filter((row) => row.saved > 0)
    .sort((a, b) => b.confirmed - a.confirmed || b.saved - a.saved)

  const maxSaved = Math.max(1, ...channelRows.map((r) => r.saved))
  const featuredSecondGen = allChainsUnfiltered.find((c) => Boolean(c.referredByGuest))

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 hairline-b pb-6">
        <div>
          <SectionStep step="04" label="Portia Boateng · Attribution overview" />
          <h1 className="mt-2 text-[32px] leading-[1.15] tracking-[-0.015em] font-medium text-ink">
            Overseas discovery to table check-in
          </h1>
        </div>

        <Link href="/?src=uk-creator-ama" className="btn-primary self-start sm:self-auto">
          <span>New traveller journey</span>
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
        </Link>
      </div>

      {/* Stat Cards: numbers, labels, and concrete context only */}
      <section aria-label="Funnel summary" className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-quiet p-5">
          <p className="text-xs text-muted">Overseas channels</p>
          <p className="mt-2 text-[32px] leading-none font-medium text-ink tabular-nums">
            {metrics.activeSourcesCount}
          </p>
          <p className="mt-2 text-xs text-secondary tabular-nums">
            Plus {metrics.totalReferralsShared} guest referral links
          </p>
        </div>

        <div className="card-quiet p-5">
          <p className="text-xs text-muted">Saved itineraries</p>
          <p className="mt-2 text-[32px] leading-none font-medium text-ink tabular-nums">
            {metrics.totalSaved}
          </p>
          <p className="mt-2 text-xs text-secondary tabular-nums">
            {metrics.referredSavesCount} from past diner referrals
          </p>
        </div>

        <div className="card-quiet p-5">
          <p className="text-xs text-muted">Confirmed visits in Accra</p>
          <p className="mt-2 text-[32px] leading-none font-medium text-ink tabular-nums">
            {metrics.totalConfirmed}
          </p>
          <p className="mt-2 text-xs text-sage-ink font-medium tabular-nums">
            {conversionPct}% of saved passes checked in
          </p>
        </div>

        <div className="card-quiet p-5">
          <p className="text-xs text-muted">Referral link opens</p>
          <p className="mt-2 text-[32px] leading-none font-medium text-ink tabular-nums">
            {metrics.totalReferralClicks}
          </p>
          <p className="mt-2 text-xs text-secondary tabular-nums">
            Across {metrics.totalReferralsShared} confirmed guest shares
          </p>
        </div>
      </section>

      {/* Varied Grid: Main Attribution Chart (8 cols) + Tactile Lineage Stub Moment (4 cols) */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card-quiet p-6 lg:col-span-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-[18px] leading-6 font-medium text-ink">
                  Visits by discovery source
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Confirmed Accra check-ins highlighted against total pre-flight saves
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-ember" />
                  <span>Confirmed visit</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-raised-hover" />
                  <span>Saved pass</span>
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              {channelRows.map((row) => {
                const savedWidth = Math.max(8, Math.round((row.saved / maxSaved) * 100))
                const confirmedWidth =
                  row.saved > 0 ? Math.round((row.confirmed / maxSaved) * 100) : 0
                return (
                  <div key={row.id} className="space-y-2">
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <span className="text-ink truncate">{row.label}</span>
                      <span className="shrink-0 font-mono text-xs text-secondary tabular-nums">
                        {row.confirmed} confirmed / {row.saved} saved
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full rounded-full bg-raised overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-raised-hover"
                        style={{ width: `${savedWidth}%` }}
                      />
                      {confirmedWidth > 0 ? (
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-ember"
                          style={{ width: `${confirmedWidth}%` }}
                        />
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Second Moment: Tactile Multi-Hop Pass Stub */}
        <div className="rounded-xl bg-scene p-6 text-scene-text lg:col-span-4 flex flex-col justify-between hairline-dark">
          <div>
            <p className="font-mono text-xs text-scene-muted">Verified multi-hop chain</p>
            {featuredSecondGen ? (
              <div className="mt-4 space-y-4">
                <RouteSignature
                  origin={featuredSecondGen.visit.traveller_origin}
                  destination="Accra"
                  code={featuredSecondGen.visit.visit_code}
                  dark
                />
                <div>
                  <p className="text-base font-medium text-scene-text">
                    {featuredSecondGen.visit.traveller_name}
                  </p>
                  <p className="mt-0.5 text-xs text-scene-secondary tabular-nums">
                    Party of {featuredSecondGen.visit.party_size} ·{' '}
                    {featuredSecondGen.visit.trip_window}
                  </p>
                </div>

                <ol className="space-y-2.5 border-l border-scene-text/15 pl-4 text-xs text-scene-secondary">
                  <li>
                    <span className="text-scene-muted">Root source · </span>
                    <span className="text-scene-text">
                      {featuredSecondGen.rootSource?.label ?? 'UK creator'}
                    </span>
                  </li>
                  <li>
                    <span className="text-scene-muted">Confirmed diner · </span>
                    <span className="text-scene-text">
                      {featuredSecondGen.referredByGuest?.traveller_name} (
                      {featuredSecondGen.referredByGuest?.visit_code})
                    </span>
                  </li>
                  <li>
                    <span className="text-ember font-medium">Referred pass · </span>
                    <span className="text-scene-text">
                      {featuredSecondGen.visit.traveller_name} saved itinerary
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <p className="mt-3 text-sm text-scene-secondary">
                Share a confirmed guest referral link to record a second-generation pass
              </p>
            )}
          </div>

          {featuredSecondGen ? (
            <div className="mt-6 pt-4 border-t border-scene-text/10 flex items-center justify-between text-xs">
              <span className="font-mono text-scene-muted tabular-nums">
                {featuredSecondGen.visit.visit_code}
              </span>
              <Link
                href={`/itinerary/${featuredSecondGen.visit.visit_code}`}
                className="inline-flex items-center gap-1 text-scene-text hover:text-ember-soft transition-colors duration-150"
              >
                <span>Open pass</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* Filter Row */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {FILTERS.map((f) => {
            const active = activeFilter === f.key
            return (
              <Link
                key={f.key}
                href={f.key === 'all' ? '/trace' : `/trace?channel=${f.key}`}
                className={`inline-flex h-8 items-center rounded-md px-3 text-xs transition-colors duration-150 ease-calm ${
                  active
                    ? 'bg-surface font-medium text-ink hairline shadow-card'
                    : 'text-secondary hover:text-ink hover:bg-raised/60'
                }`}
              >
                {f.label}
              </Link>
            )
          })}
        </div>
        <span className="font-mono text-xs text-muted tabular-nums">
          {chains.length} {chains.length === 1 ? 'journey' : 'journeys'}
        </span>
      </div>

      {/* Aligned Trace Ledger */}
      <section className="mt-4 card-quiet overflow-hidden">
        {chains.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-secondary">No journeys match this filter</p>
            <Link href="/trace" className="btn-secondary mt-4 h-8 px-3 text-xs">
              Show all channels
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="hairline-b bg-raised/45 text-xs text-muted">
                  <th className="py-3 pl-6 pr-4 font-normal">Guest &amp; route</th>
                  <th className="py-3 px-4 font-normal">01 · Overseas source</th>
                  <th className="py-3 px-4 font-normal">02 · Saved trip</th>
                  <th className="py-3 px-4 font-normal">03 · Accra check-in</th>
                  <th className="py-3 px-4 font-normal">04 · Referrals</th>
                  <th className="py-3 pl-4 pr-6 text-right font-normal">Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[0.08] text-sm">
                {chains.map((chain) => {
                  const {
                    visit,
                    source,
                    rootSource,
                    referredByGuest,
                    referralsShared,
                    downstreamVisits,
                  } = chain
                  const isConfirmed = visit.status === 'confirmed'
                  const totalOpens = referralsShared.reduce((s, r) => s + r.click_count, 0)

                  return (
                    <tr key={visit.id} className="align-top hover:bg-raised/30 transition-colors duration-150">
                      <td className="py-4 pl-6 pr-4">
                        <RouteSignature
                          origin={visit.traveller_origin}
                          destination="Accra"
                          code={visit.visit_code}
                        />
                        <p className="mt-1.5 font-medium text-ink">{visit.traveller_name}</p>
                        <p className="text-xs text-muted tabular-nums">
                          Party of {visit.party_size}
                          {visit.telegram_chat_id ? ' · Telegram' : ''}
                          {visit.supporter_drop_id ? ' · Supporter meal' : ''}
                        </p>
                      </td>

                      <td className="py-4 px-4 max-w-[240px]">
                        <p className="text-ink">{source?.label ?? 'Overseas source'}</p>
                        {referredByGuest && rootSource ? (
                          <p className="mt-1 text-xs text-muted">
                            Root: {rootSource.label}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-muted">{source?.origin_region}</p>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <p className="text-ink">{visit.trip_window}</p>
                        <p className="mt-1 font-mono text-xs text-muted tabular-nums">
                          {shortDate(visit.saved_at)}
                        </p>
                      </td>

                      <td className="py-4 px-4">
                        {isConfirmed ? (
                          <div>
                            <p className="inline-flex items-center gap-1.5 font-medium text-sage-ink">
                              <Check className="h-4 w-4" strokeWidth={1.5} />
                              <span>Confirmed</span>
                            </p>
                            <p className="mt-0.5 text-xs text-secondary">
                              {visit.confirmed_by_staff || 'Floor host'}
                            </p>
                            <p className="font-mono text-xs text-muted tabular-nums">
                              {shortDate(visit.confirmed_at)}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="inline-flex items-center gap-1.5 text-secondary">
                              <Clock className="h-4 w-4 text-muted" strokeWidth={1.5} />
                              <span>Awaiting arrival</span>
                            </p>
                            <div className="mt-2">
                              <Link
                                href={`/staff?verify=${visit.visit_code}`}
                                className="inline-flex h-7 items-center rounded-md bg-raised px-2.5 text-xs font-medium text-ink hairline hover:bg-raised-hover transition-colors duration-150"
                              >
                                Check in
                              </Link>
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        {referralsShared.length > 0 ? (
                          <div className="space-y-1">
                            <p className="font-mono text-xs text-ink tabular-nums">
                              {referralsShared.length}{' '}
                              {referralsShared.length === 1 ? 'link' : 'links'} · {totalOpens} opens
                            </p>
                            {downstreamVisits.length > 0 ? (
                              <p className="text-xs text-secondary">
                                Saved by {downstreamVisits.map((d) => d.traveller_name).join(', ')}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-muted">
                            {isConfirmed ? 'Ready to share' : 'After check-in'}
                          </span>
                        )}
                      </td>

                      <td className="py-4 pl-4 pr-6 text-right">
                        <Link
                          href={`/itinerary/${visit.visit_code}`}
                          className="inline-flex items-center justify-end gap-1 font-mono text-xs text-secondary hover:text-ink tabular-nums transition-colors duration-150"
                        >
                          <span>{visit.visit_code}</span>
                          <ArrowUpRight className="h-4 w-4 text-muted" strokeWidth={1.5} />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
