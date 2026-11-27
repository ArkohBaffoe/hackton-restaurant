import { resolveLandingAttribution, getVenueSampleContent } from '@/lib/deklinic'
import { buildTelegramDeepLink, getBotUsername } from '@/lib/telegram-concierge'
import { VenueShowcase } from '@/components/venue-showcase'
import { ArrowUpRight } from 'lucide-react'

export const dynamic = 'force-dynamic'

interface HomePageProps {
  searchParams: Promise<{ src?: string; ref?: string }>
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams
  const [attribution, sampleContent] = await Promise.all([
    resolveLandingAttribution(params.src, params.ref),
    getVenueSampleContent(),
  ])

  const { activeSource, referral, referringVisit, mode } = attribution
  const { visitorStories } = sampleContent

  const deepLinkPayload =
    mode === 'referral' && referral
      ? `ref_${referral.referral_code}`
      : `src_${activeSource.slug}`
  const telegramDeepLink = buildTelegramDeepLink(deepLinkPayload)
  const botUsername = getBotUsername()

  const restaurantJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: 'De Klinic Restaurant & Pub',
    servesCuisine: ['Ghanaian', 'West African Grill', 'Pub'],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Accra',
      addressCountry: 'GH',
    },
    description:
      'Charcoal-grilled tilapia, kyinkyinga skewers, and evening pub hospitality in Accra, owned by Portia Boateng.',
  }

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd) }}
      />

      <section className="relative overflow-hidden bg-scene text-scene-text">
        <div className="pointer-events-none absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/accra-courtyard-hero.jpg"
            alt="Evening courtyard table at De Klinic in Accra with charcoal-grilled tilapia and chilled drinks"
            width={1600}
            height={900}
            fetchPriority="high"
            className="h-full w-full object-cover object-center opacity-85 animate-courtyard"
          />

          <div
            aria-hidden="true"
            className="absolute -top-10 right-[12%] h-64 w-64 rounded-full blur-3xl animate-warm-glow"
            style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.28) 0%, transparent 70%)' }}
          />
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-[42%] h-48 w-48 rounded-full blur-3xl animate-warm-glow"
            style={{ background: 'radial-gradient(circle, rgba(181,75,34,0.22) 0%, transparent 70%)' }}
          />

          <span
            aria-hidden="true"
            className="absolute bottom-10 right-[26%] h-1.5 w-1.5 rounded-full bg-amber-300/75 animate-ember-1"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-6 right-[16%] h-1 w-1 rounded-full bg-orange-300/80 animate-ember-2"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-14 right-[34%] h-1 w-1 rounded-full bg-amber-200/70 animate-ember-3"
          />

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(27,21,18,0.92) 0%, rgba(27,21,18,0.72) 48%, rgba(27,21,18,0.28) 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-20"
            style={{
              background: 'linear-gradient(180deg, rgba(27,21,18,0) 0%, #1B1512 96%)',
            }}
          />
        </div>

        <div className="relative mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="max-w-lg enter-rise">
            <p className="inline-flex items-center gap-2 rounded-full bg-scene-card/75 px-3.5 py-1 text-xs text-scene-secondary backdrop-blur-sm hairline-dark">
              <span className="h-1.5 w-1.5 rounded-full bg-ember" />
              <span>
                {mode === 'referral' && referringVisit
                  ? `Recommended by ${referringVisit.traveller_name}`
                  : activeSource.label}
              </span>
            </p>

            <h1 className="mt-4 text-[34px] leading-[1.08] tracking-[-0.02em] font-medium text-scene-text sm:text-[46px]">
              A warm Accra table, saved before you fly
            </h1>

            <p className="mt-3 text-[15px] leading-6 text-scene-secondary">
              {mode === 'referral' && referral?.personal_note
                ? `“${referral.personal_note}”`
                : 'Charcoal-grilled tilapia, kyinkyinga skewers, and an arrival pass ready in Telegram when you land'}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={telegramDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary-lg"
              >
                <span>Plan on Telegram</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </a>
            </div>
          </div>
        </div>
      </section>

      <VenueShowcase
        visitorStories={visitorStories}
        telegramDeepLink={telegramDeepLink}
        deepLinkPayload={deepLinkPayload}
        botUsername={botUsername}
      />
    </main>
  )
}
