'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

interface DemoBarProps {
  activeVisitCode: string
}

export function DemoBar({ activeVisitCode }: DemoBarProps) {
  const pathname = usePathname()

  const isDiscover = pathname === '/'
  const isItinerary = pathname.startsWith('/itinerary')
  const isStaff = pathname.startsWith('/staff')
  const isTrace = pathname.startsWith('/trace')

  const navItem = (active: boolean) =>
    `inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[13px] transition-colors duration-150 ease-calm ${
      active
        ? 'bg-surface text-ink font-medium hairline shadow-card'
        : 'text-secondary hover:text-ink hover:bg-raised/70'
    }`

  return (
    <header className="sticky top-0 z-40 hairline-b bg-canvas/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/?src=uk-creator-ama" className="shrink-0 text-[16px] font-semibold text-ink">
          De Klinic
        </Link>

        <nav aria-label="Journey views" className="flex items-center gap-1 overflow-x-auto">
          <Link href="/?src=uk-creator-ama" className={navItem(isDiscover)}>
            Discover
          </Link>
          <Link href={`/itinerary/${activeVisitCode}`} className={navItem(isItinerary)}>
            Pass · <span className="ml-1 font-mono text-xs tabular-nums">{activeVisitCode}</span>
          </Link>
          <Link href={`/staff?verify=${activeVisitCode}`} className={navItem(isStaff)}>
            Staff
          </Link>
          <Link href="/trace" className={navItem(isTrace)}>
            Trace
          </Link>
        </nav>
      </div>
    </header>
  )
}
