import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import './globals.css'
import { DemoBar } from '@/components/demo-bar'

export const metadata: Metadata = {
  title: 'De Klinic Restaurant & Pub · Accra Trip Pass',
  description:
    'Plan a visit to De Klinic Restaurant & Pub in Accra before you fly to Ghana. Read diaspora diner notes, review sample dishes, save an arrival pass, and trace referrals.',
  openGraph: {
    title: 'De Klinic Restaurant & Pub · Accra',
    description:
      'Charcoal grill plates and evening pub tables in Accra. Save De Klinic to your Ghana itinerary.',
    type: 'website',
    locale: 'en_GB',
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const cookieStore = await cookies()
  const activeVisitCode = cookieStore.get('deklinic_active_visit')?.value || 'DK104'

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-canvas text-ink">
        <DemoBar activeVisitCode={activeVisitCode} />
        <div className="flex-1">{children}</div>
        <footer className="hairline-t bg-canvas text-xs text-muted">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
            <span>De Klinic · Accra · Sample prototype for Portia Boateng</span>
            <div className="flex items-center gap-3">
              <Link href="/?src=uk-creator-ama" className="hover:text-ink transition-colors">
                UK creator
              </Link>
              <Link href="/?src=ai-december-accra" className="hover:text-ink transition-colors">
                AI answer
              </Link>
              <Link href="/?ref=kofi-dk104-cur" className="hover:text-ink transition-colors">
                Guest referral
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}
