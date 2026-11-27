import { getStaffVisitorQueue } from '@/lib/deklinic'
import { SectionStep } from '@/components/ui-primitives'
import { StaffConfirmClient } from '@/components/staff-confirm-client'

export const dynamic = 'force-dynamic'

interface StaffPageProps {
  searchParams: Promise<{ verify?: string }>
}

export default async function StaffPage({ searchParams }: StaffPageProps) {
  const params = await searchParams
  const queue = await getStaffVisitorQueue()
  const initialCode = (params.verify ?? '').trim().toUpperCase()

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-8">
      <div className="mb-8 hairline-b pb-6">
        <SectionStep step="03b" label="Accra floor host check-in" />
        <h1 className="mt-2 text-[32px] leading-[1.15] tracking-[-0.015em] font-medium text-ink">
          Confirm diaspora arrivals
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-secondary">
          Select a guest pass or enter the code shown at the table to confirm the visit and send
          their referral link
        </p>
      </div>

      <StaffConfirmClient initialCode={initialCode} queue={queue} />
    </main>
  )
}
