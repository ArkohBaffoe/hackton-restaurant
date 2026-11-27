'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import { confirmVisitAction, type ActionState } from '@/app/actions'
import type { StaffQueueItem } from '@/lib/deklinic'
import { RouteSignature } from '@/components/ui-primitives'
import { ArrowUpRight, Check } from 'lucide-react'

interface StaffConfirmClientProps {
  initialCode: string
  queue: StaffQueueItem[]
}

const initialState: ActionState = { ok: false }

export function StaffConfirmClient({ initialCode, queue }: StaffConfirmClientProps) {
  const [state, formAction, isPending] = useActionState(confirmVisitAction, initialState)
  const [visitCode, setVisitCode] = useState(initialCode)
  const [staffPin, setStaffPin] = useState('2330')
  const [staffName, setStaffName] = useState('Akosua (Evening host)')

  const expectedGuests = queue.filter((q) => q.visit.status === 'saved')
  const confirmedGuests = queue.filter((q) => q.visit.status === 'confirmed')

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left Check-in Form */}
      <div className="lg:col-span-4">
        <form action={formAction} className="panel-quiet p-6">
          <div className="flex items-center justify-between gap-2 hairline-b pb-4">
            <h2 className="text-[18px] leading-6 font-medium text-ink">Verify arrival code</h2>
            <button
              type="button"
              onClick={() => setStaffPin('2330')}
              className="inline-flex h-6 items-center rounded-md bg-raised px-2 font-mono text-xs text-secondary hairline transition-colors duration-150 hover:text-ink tabular-nums"
            >
              PIN 2330
            </button>
          </div>

          {state.error ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-negative/25 bg-negative/5 p-3 text-xs text-negative"
            >
              {state.error}
            </div>
          ) : null}

          {state.ok && state.message ? (
            <div
              role="status"
              className="mt-4 rounded-xl bg-sage-soft p-4 text-xs text-ink hairline"
            >
              <p className="font-medium text-sage-ink">{state.message}</p>
              {state.visitCode ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/itinerary/${state.visitCode}`} className="btn-secondary h-8 px-3 text-xs">
                    <span>Open guest pass</span>
                    <ArrowUpRight className="h-4 w-4 text-secondary" strokeWidth={1.5} />
                  </Link>
                  <Link href="/trace" className="btn-secondary h-8 px-3 text-xs">
                    <span>View trace</span>
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="visitCode" className="block text-[13px] font-medium text-ink">
                Arrival code
              </label>
              <input
                id="visitCode"
                name="visitCode"
                type="text"
                required
                value={visitCode}
                onChange={(e) => setVisitCode(e.target.value.toUpperCase())}
                placeholder="DK482"
                className="input-quiet mt-2 font-mono text-base font-medium uppercase tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="staffName" className="block text-[13px] font-medium text-ink">
                Host on duty
              </label>
              <input
                id="staffName"
                name="staffName"
                type="text"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="input-quiet mt-2"
              />
            </div>

            <div>
              <label htmlFor="staffPin" className="block text-[13px] font-medium text-ink">
                Staff PIN
              </label>
              <input
                id="staffPin"
                name="staffPin"
                type="password"
                required
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value)}
                placeholder="2330"
                className="input-quiet mt-2 font-mono tabular-nums"
              />
              <p className="mt-1.5 text-xs text-muted">
                Pre-filled with demo PIN 2330; enter 0000 to test rejection
              </p>
            </div>

            <button type="submit" disabled={isPending} className="btn-primary w-full">
              <Check className="h-4 w-4" strokeWidth={1.5} />
              <span>{isPending ? 'Confirming visit' : 'Confirm visit'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Expected & Checked-In Lists */}
      <div className="lg:col-span-8 space-y-6">
        <section className="card-quiet p-6">
          <div className="flex items-baseline justify-between gap-2 hairline-b pb-4">
            <h2 className="text-[18px] leading-6 font-medium text-ink">
              Expected diaspora guests (
              <span className="tabular-nums">{expectedGuests.length}</span>)
            </h2>
            <span className="text-xs text-muted">Select a pass to load its code</span>
          </div>

          {expectedGuests.length === 0 ? (
            <p className="mt-5 text-sm text-secondary">
              Every saved itinerary pass has been checked in
            </p>
          ) : (
            <div className="mt-4 divide-y divide-ink/[0.08]">
              {expectedGuests.map(({ visit, source }) => {
                const isSelected = visitCode.toUpperCase() === visit.visit_code
                return (
                  <div
                    key={visit.id}
                    className={`py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl px-3 -mx-3 transition-colors duration-150 ${
                      isSelected ? 'bg-ember-soft/75' : ''
                    }`}
                  >
                    <div className="space-y-1">
                      <RouteSignature
                        origin={visit.traveller_origin}
                        destination="Accra"
                        code={visit.visit_code}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-medium text-ink">{visit.traveller_name}</p>
                        <span className="text-xs text-secondary tabular-nums">
                          · Party of {visit.party_size} · {visit.trip_window}
                        </span>
                        {visit.telegram_chat_id ? (
                          <span className="rounded-md bg-raised px-2 py-0.5 font-mono text-[11px] text-secondary hairline">
                            Telegram alert ready
                          </span>
                        ) : null}
                        {visit.supporter_drop_id ? (
                          <span className="rounded-md bg-ember-soft px-2 py-0.5 font-mono text-[11px] text-ember-ink">
                            Supporter 5-meal drop
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted">
                        Source: {source?.label ?? 'Direct'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setVisitCode(visit.visit_code)}
                      className="btn-secondary h-8 px-3 text-xs shrink-0 self-start sm:self-center"
                    >
                      {isSelected ? 'Selected' : 'Select code'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="card-quiet p-6">
          <div className="flex items-baseline justify-between gap-2 hairline-b pb-4">
            <h2 className="text-[18px] leading-6 font-medium text-ink">
              Checked-in guests (<span className="tabular-nums">{confirmedGuests.length}</span>)
            </h2>
            <span className="text-xs text-muted">Verified at venue</span>
          </div>

          <div className="mt-4 divide-y divide-ink/[0.08]">
            {confirmedGuests.map(({ visit, source }) => (
              <div
                key={visit.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-4 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-sage-ink tabular-nums">
                      {visit.visit_code}
                    </span>
                    <span className="font-medium text-ink">{visit.traveller_name}</span>
                    <span className="text-xs text-secondary">({visit.traveller_origin})</span>
                  </div>
                  <p className="text-xs text-muted">
                    {source?.label ?? 'Overseas'} · Checked in by {visit.confirmed_by_staff || 'staff'}
                  </p>
                </div>

                <Link
                  href={`/itinerary/${visit.visit_code}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-secondary hover:text-ink transition-colors duration-150"
                >
                  <span>Pass</span>
                  <ArrowUpRight className="h-4 w-4 text-muted" strokeWidth={1.5} />
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
