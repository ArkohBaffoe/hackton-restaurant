'use client'

import { useActionState, useState } from 'react'
import { saveToItineraryAction, type ActionState } from '@/app/actions'
import { ArrowRight } from 'lucide-react'

interface SaveItineraryFormProps {
  sourceId: string
  sourceLabel: string
  parentReferralId: string | null
  referringGuestName: string | null
}

const initialState: ActionState = { ok: false }

export function SaveItineraryForm({
  sourceId,
  sourceLabel,
  parentReferralId,
  referringGuestName,
}: SaveItineraryFormProps) {
  const [state, formAction, isPending] = useActionState(saveToItineraryAction, initialState)
  const [travellerName, setTravellerName] = useState('')
  const [travellerOrigin, setTravellerOrigin] = useState('')
  const [tripWindow, setTripWindow] = useState('December 2026')
  const [partySize, setPartySize] = useState('4')
  const [travellerContact, setTravellerContact] = useState('')

  function applySamplePreset(preset: 'uk' | 'canada') {
    if (preset === 'uk') {
      setTravellerName('Ama Boateng')
      setTravellerOrigin('Manchester, UK')
      setTripWindow('December 2026')
      setPartySize('4')
      setTravellerContact('ama.manchester@example.com')
    } else {
      setTravellerName('Tunde Mensah')
      setTravellerOrigin('Toronto, Canada')
      setTripWindow('26 Dec welcome dinner')
      setPartySize('7')
      setTravellerContact('tunde.yyz@example.com')
    }
  }

  return (
    <form action={formAction} className="panel-quiet p-6">
      <input type="hidden" name="sourceId" value={sourceId} />
      <input type="hidden" name="parentReferralId" value={parentReferralId ?? ''} />

      <div className="pr-10 hairline-b pb-4">
        <h3 className="text-[18px] font-medium text-ink">Save your Accra arrival pass</h3>
        <p className="mt-1 text-xs text-muted">
          Attributed to {sourceLabel}
          {referringGuestName ? ` via ${referringGuestName}` : ''}
        </p>

        <div className="mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => applySamplePreset('uk')}
            className="h-7 rounded-full bg-raised px-3 text-xs text-secondary transition-colors duration-150 hover:bg-raised-hover hover:text-ink hairline"
          >
            UK sample
          </button>
          <button
            type="button"
            onClick={() => applySamplePreset('canada')}
            className="h-7 rounded-full bg-raised px-3 text-xs text-secondary transition-colors duration-150 hover:bg-raised-hover hover:text-ink hairline"
          >
            Group of 7
          </button>
        </div>
      </div>

      {state.error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-negative/25 bg-negative/5 px-4 py-3 text-xs text-negative"
        >
          {state.error}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="travellerName" className="block text-xs font-medium text-ink">
            Name
          </label>
          <input
            id="travellerName"
            name="travellerName"
            type="text"
            required
            value={travellerName}
            onChange={(e) => setTravellerName(e.target.value)}
            placeholder="Ama Boateng"
            className="input-quiet mt-1"
          />
        </div>

        <div>
          <label htmlFor="travellerOrigin" className="block text-xs font-medium text-ink">
            Flying from
          </label>
          <input
            id="travellerOrigin"
            name="travellerOrigin"
            type="text"
            required
            value={travellerOrigin}
            onChange={(e) => setTravellerOrigin(e.target.value)}
            placeholder="London, UK"
            className="input-quiet mt-1"
          />
        </div>

        <div>
          <label htmlFor="tripWindow" className="block text-xs font-medium text-ink">
            Trip dates
          </label>
          <input
            id="tripWindow"
            name="tripWindow"
            type="text"
            required
            value={tripWindow}
            onChange={(e) => setTripWindow(e.target.value)}
            placeholder="December 2026"
            className="input-quiet mt-1"
          />
        </div>

        <div>
          <label htmlFor="partySize" className="block text-xs font-medium text-ink">
            Guests
          </label>
          <input
            id="partySize"
            name="partySize"
            type="number"
            min={1}
            max={30}
            required
            value={partySize}
            onChange={(e) => setPartySize(e.target.value)}
            className="input-quiet mt-1 tabular-nums"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="travellerContact" className="block text-xs font-medium text-ink">
            Email or WhatsApp <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="travellerContact"
            name="travellerContact"
            type="text"
            value={travellerContact}
            onChange={(e) => setTravellerContact(e.target.value)}
            placeholder="ama@example.com"
            className="input-quiet mt-1"
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end">
        <button type="submit" disabled={isPending} className="btn-primary w-full">
          <span>{isPending ? 'Saving pass' : 'Save to itinerary'}</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </form>
  )
}
