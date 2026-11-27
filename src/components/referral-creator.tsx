'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { createReferralAction, type ActionState } from '@/app/actions'
import type { AudienceType, ItineraryVisit, ReferralRecord } from '@/lib/deklinic'
import { ArrowUpRight, Check, Copy, Lock } from 'lucide-react'

interface ReferralCreatorProps {
  visitCode: string
  isConfirmed: boolean
  existingReferrals: ReferralRecord[]
  downstreamSaves: ItineraryVisit[]
}

const initialState: ActionState = { ok: false }

const AUDIENCE_LABELS: Record<AudienceType, string> = {
  friend: 'Friend planning a Ghana trip',
  community_host: 'Diaspora community or supper club host',
  travel_curator: 'Travel curator or December guide',
}

export function ReferralCreator({
  visitCode,
  isConfirmed,
  existingReferrals,
  downstreamSaves,
}: ReferralCreatorProps) {
  const [state, formAction, isPending] = useActionState(createReferralAction, initialState)
  const [audienceType, setAudienceType] = useState<AudienceType>('friend')
  const [personalNote, setPersonalNote] = useState(
    'Save De Klinic for your first evening in Accra and order the coal-grilled tilapia'
  )
  const [origin, setOrigin] = useState('')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin)
    }
  }, [])

  function copyLink(code: string) {
    const url = `${origin || ''}/?ref=${code}`
    navigator.clipboard.writeText(url)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  if (!isConfirmed) {
    return (
      <div className="rounded-2xl bg-raised/70 p-6 sm:p-8 hairline">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Lock className="h-4 w-4 text-muted" strokeWidth={1.5} />
          <span>04 · Refer and return</span>
        </div>
        <h3 className="mt-2 text-[18px] leading-6 font-medium text-ink">
          Referral sharing opens after staff confirm your visit in Accra
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-secondary">
          Only guests checked in at De Klinic can create a referral link, keeping recommendations
          tied to real tables rather than cold promotion.
        </p>
        <div className="mt-5">
          <Link href={`/staff?verify=${visitCode}`} className="btn-primary">
            <span>Open staff check-in for {visitCode}</span>
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="panel-quiet p-6 sm:p-8">
      <div className="hairline-b pb-5">
        <p className="text-xs text-sage-ink font-medium">04 · Refer and return</p>
        <h3 className="mt-1 text-[20px] leading-7 font-medium text-ink">
          Send a personal referral link to someone planning Ghana
        </h3>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <input type="hidden" name="visitCode" value={visitCode} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="audienceType" className="block text-[13px] font-medium text-ink">
              Sharing with
            </label>
            <select
              id="audienceType"
              name="audienceType"
              value={audienceType}
              onChange={(e) => setAudienceType(e.target.value as AudienceType)}
              className="input-quiet mt-2"
            >
              <option value="friend">Friend planning a Ghana trip</option>
              <option value="community_host">Diaspora community or supper club host</option>
              <option value="travel_curator">Travel curator or December guide</option>
            </select>
          </div>

          <div>
            <label htmlFor="personalNote" className="block text-[13px] font-medium text-ink">
              Dish or evening tip
            </label>
            <input
              id="personalNote"
              name="personalNote"
              type="text"
              maxLength={160}
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
              className="input-quiet mt-2"
            />
          </div>
        </div>

        {state.error ? (
          <p
            role="alert"
            className="rounded-lg border border-negative/25 bg-negative/5 p-3 text-xs text-negative"
          >
            {state.error}
          </p>
        ) : null}

        <button type="submit" disabled={isPending} className="btn-primary">
          <span>{isPending ? 'Creating link' : 'Create referral link'}</span>
        </button>
      </form>

      {existingReferrals.length > 0 ? (
        <div className="mt-8 hairline-t pt-6">
          <h4 className="text-xs font-medium text-muted">
            Shared links (<span className="tabular-nums">{existingReferrals.length}</span>)
          </h4>
          <div className="mt-3 space-y-3">
            {existingReferrals.map((ref) => {
              const relativeHref = `/?ref=${ref.referral_code}`
              const fullUrl = `${origin || ''}${relativeHref}`
              const isCopied = copiedCode === ref.referral_code
              return (
                <div key={ref.id} className="rounded-xl bg-raised/60 p-4 hairline">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink">
                      {AUDIENCE_LABELS[ref.audience_type]}
                    </span>
                    <span className="font-mono text-muted tabular-nums">
                      {ref.click_count} {ref.click_count === 1 ? 'open' : 'opens'}
                    </span>
                  </div>
                  <p className="mt-2 break-all rounded-lg bg-surface px-3 py-2 font-mono text-xs text-secondary hairline">
                    {fullUrl}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyLink(ref.referral_code)}
                      className="btn-secondary h-8 px-3 text-xs"
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4 text-positive" strokeWidth={1.5} />
                      ) : (
                        <Copy className="h-4 w-4 text-secondary" strokeWidth={1.5} />
                      )}
                      <span>{isCopied ? 'Copied' : 'Copy link'}</span>
                    </button>
                    <Link href={relativeHref} className="btn-secondary h-8 px-3 text-xs">
                      <span>Open as referred friend</span>
                      <ArrowUpRight className="h-4 w-4 text-secondary" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {downstreamSaves.length > 0 ? (
        <div className="mt-6 hairline-t pt-5">
          <p className="text-xs font-medium text-ink">
            Friends who saved De Klinic from your link (
            <span className="tabular-nums">{downstreamSaves.length}</span>)
          </p>
          <ul className="mt-3 space-y-2 text-xs">
            {downstreamSaves.map((child) => (
              <li
                key={child.id}
                className="flex items-center justify-between rounded-lg bg-surface px-3.5 py-2.5 hairline"
              >
                <span className="text-ink">
                  <span className="font-medium">{child.traveller_name}</span> ·{' '}
                  <span className="text-secondary">{child.traveller_origin}</span> · Party of{' '}
                  <span className="tabular-nums">{child.party_size}</span>
                </span>
                <span className="font-mono text-muted">{child.status}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
