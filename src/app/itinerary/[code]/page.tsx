import Link from 'next/link'
import { headers } from 'next/headers'
import { getVisitWithLineage } from '@/lib/deklinic'
import { QrCodeSvg, RouteSignature, SectionStep } from '@/components/ui-primitives'
import { ReferralCreator } from '@/components/referral-creator'
import { ArrowUpRight, Check, Clock } from 'lucide-react'

export const dynamic = 'force-dynamic'

interface ItineraryPageProps {
  params: Promise<{ code: string }>
}

function formatDateTime(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default async function ItineraryPassPage({ params }: ItineraryPageProps) {
  const { code } = await params
  const detail = await getVisitWithLineage(code)

  if (!detail) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-20 sm:px-8">
        <div className="panel-quiet p-8 text-center">
          <p className="font-mono text-xs text-muted">{code}</p>
          <h1 className="mt-2 text-[24px] leading-8 font-medium text-ink">
            No saved itinerary pass found for this code
          </h1>
          <p className="mt-2 text-sm text-secondary">
            Check the code on your invitation or save a new pass from the venue page.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/?src=uk-creator-ama" className="btn-primary">
              Return to venue page
            </Link>
            <Link href="/itinerary/DK104" className="btn-secondary">
              Open sample pass DK104
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const { visit, source, parentGuest, ownReferrals, downstreamSaves } = detail
  const isConfirmed = visit.status === 'confirmed'

  const hdrs = await headers()
  const host = hdrs.get('host') || 'localhost:3040'
  const protocol = host.includes('localhost') ? 'http' : 'https'
  const staffScanUrl = `${protocol}://${host}/staff?verify=${visit.visit_code}`

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionStep step="03" label="Visit in Ghana · Arrival pass" />
        <Link
          href="/trace"
          className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-ink transition-colors duration-150"
        >
          <span>View on attribution trace</span>
          <ArrowUpRight className="h-4 w-4 text-muted" strokeWidth={1.5} />
        </Link>
      </div>

      {/* Tactile Perforated Boarding Stub */}
      <section className="mt-4 overflow-hidden panel-quiet">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 text-xs ${
            isConfirmed
              ? 'bg-sage-soft text-sage-ink font-medium hairline-b'
              : 'bg-scene text-scene-text'
          }`}
        >
          <div className="inline-flex items-center gap-2">
            {isConfirmed ? (
              <>
                <Check className="h-4 w-4 text-sage" strokeWidth={1.5} />
                <span>Confirmed in Accra by {visit.confirmed_by_staff || 'floor host'}</span>
              </>
            ) : (
              <>
                <Clock className="h-4 w-4 text-scene-secondary" strokeWidth={1.5} />
                <span>Saved to itinerary · Show code on arrival at De Klinic</span>
              </>
            )}
          </div>
          <span className="font-mono tabular-nums opacity-80">
            Saved {formatDateTime(visit.saved_at)}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="p-6 sm:p-8 lg:col-span-8 lg:border-r lg:border-dashed lg:border-ink/15">
            <RouteSignature
              origin={visit.traveller_origin}
              destination="Accra"
              code={visit.visit_code}
            />

            <h1 className="mt-3 text-[32px] leading-[1.15] tracking-[-0.015em] font-medium text-ink">
              {visit.traveller_name}
            </h1>
            <p className="mt-1 text-sm text-secondary">
              Travelling from {visit.traveller_origin}
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-6 hairline-t hairline-b py-5">
              <div>
                <dt className="text-xs text-muted">Trip window</dt>
                <dd className="mt-1 text-sm font-medium text-ink">{visit.trip_window}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Group size</dt>
                <dd className="mt-1 text-sm font-medium text-ink tabular-nums">
                  {visit.party_size} {visit.party_size === 1 ? 'guest' : 'guests'}
                </dd>
              </div>
            </dl>

            <div className="mt-6 rounded-xl bg-raised/65 p-4 hairline">
              <p className="text-xs text-muted">Overseas source recorded on pass</p>
              <p className="mt-1 text-sm font-medium text-ink">
                {source?.label ?? 'Overseas organic discovery'}
              </p>
              {parentGuest ? (
                <p className="mt-1 text-xs text-secondary">
                  Referred after confirmed visit by {parentGuest.traveller_name} (
                  <span className="font-mono tabular-nums">{parentGuest.visit_code}</span>)
                </p>
              ) : null}
            </div>

            {isConfirmed && visit.confirmed_at ? (
              <p className="mt-4 font-mono text-xs text-sage-ink tabular-nums">
                Checked in {formatDateTime(visit.confirmed_at)}
              </p>
            ) : null}
          </div>

          {/* Perforated QR Stub */}
          <div className="flex flex-col items-center justify-between bg-raised/40 p-6 sm:p-8 lg:col-span-4 text-center">
            <div>
              <p className="text-xs text-muted">Arrival code</p>
              <p className="mt-1 font-mono text-[28px] leading-none font-medium text-ink tabular-nums">
                {visit.visit_code}
              </p>
            </div>

            <div className="my-6">
              <QrCodeSvg value={staffScanUrl} size={140} />
              <p className="mt-2 text-xs text-muted">Scan or quote code at the table</p>
            </div>

            <Link
              href={`/staff?verify=${visit.visit_code}`}
              className={isConfirmed ? 'btn-secondary w-full' : 'btn-primary w-full'}
            >
              <span>{isConfirmed ? 'Open staff screen' : 'Confirm visit as staff'}</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* Arrival Guide */}
      <section className="mt-10 card-quiet p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[20px] leading-7 font-medium text-ink">
            Getting to De Klinic in Accra
          </h2>
          <span className="font-mono text-xs text-muted">
            Sample arrival notes · Confirm pin and hours with venue
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg bg-raised/55 p-4 hairline">
            <p className="text-xs font-medium text-ink">1 · Ride-hail drop-off</p>
            <p className="mt-1.5 text-sm leading-6 text-secondary">
              Enter De Klinic Restaurant &amp; Pub in Bolt or Uber. Typical evening ride from Osu,
              Labone, or Airport Residential runs 15 to 30 minutes.
            </p>
          </div>

          <div className="rounded-lg bg-raised/55 p-4 hairline">
            <p className="text-xs font-medium text-ink">2 · Sample hours</p>
            <p className="mt-1.5 text-sm leading-6 text-secondary tabular-nums">
              Tue to Thu, 16:00 to 23:30. Fri to Sun, 13:00 to 01:30. Evening grill service peaks
              from 19:00 onward.
            </p>
          </div>

          <div className="rounded-lg bg-raised/55 p-4 hairline">
            <p className="text-xs font-medium text-ink">3 · Table check-in</p>
            <p className="mt-1.5 text-sm leading-6 text-secondary">
              Share code <span className="font-mono text-ink tabular-nums">{visit.visit_code}</span>{' '}
              with your host so De Klinic connects your table to your pre-flight plan.
            </p>
          </div>
        </div>
      </section>

      {/* Step 04 Referral */}
      <section className="mt-10">
        <ReferralCreator
          visitCode={visit.visit_code}
          isConfirmed={isConfirmed}
          existingReferrals={ownReferrals}
          downstreamSaves={downstreamSaves}
        />
      </section>
    </main>
  )
}
