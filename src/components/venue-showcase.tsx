'use client'

import { ArrowUpRight } from 'lucide-react'
import type { VenueSampleItem } from '@/lib/deklinic'
import { RouteSignature } from '@/components/ui-primitives'

interface VenueShowcaseProps {
  visitorStories: VenueSampleItem[]
  telegramDeepLink: string
  deepLinkPayload: string
  botUsername: string
}

export function VenueShowcase({
  visitorStories,
  telegramDeepLink,
  deepLinkPayload,
  botUsername,
}: VenueShowcaseProps) {
  const cleanBase = deepLinkPayload.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 50)
  const topicLink = (topic: 'menu' | 'delivery' | 'groups' | 'supporter') =>
    `https://t.me/${botUsername}?start=${cleanBase}__${topic}`

  const quickRequests = [
    { label: 'View current menu & prices', topic: 'menu' as const },
    { label: 'Check Accra delivery coverage', topic: 'delivery' as const },
    { label: 'Ask about group bookings & events', topic: 'groups' as const },
    { label: '5-follower supporter meals', topic: 'supporter' as const },
  ]

  return (
    <section className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10 space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 sm:items-stretch">
        <div className="sm:col-span-6 grid grid-cols-2 gap-3">
          <div className="overflow-hidden rounded-2xl hairline bg-scene aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/food-tilapia.jpg"
              alt="Charcoal-grilled tilapia with banku and pepper sauce"
              className="block h-full w-full object-cover transition-transform duration-500 ease-calm hover:scale-[1.04]"
            />
          </div>
          <div className="overflow-hidden rounded-2xl hairline bg-scene aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/food-kyinkyinga.jpg"
              alt="Spiced kyinkyinga skewers with kelewele and chilled sobolo"
              className="block h-full w-full object-cover transition-transform duration-500 ease-calm hover:scale-[1.04]"
            />
          </div>
        </div>

        <div className="sm:col-span-6 card-quiet p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-ember-ink font-medium">Everything lives in Telegram</p>
            <h2 className="mt-1 text-[20px] leading-7 font-medium text-ink">
              Request live details in Telegram before you fly
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {quickRequests.map((item) => (
                <a
                  key={item.topic}
                  href={topicLink(item.topic)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs text-secondary hairline hover:text-ink hover:bg-raised transition-colors duration-150"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-ink transition-colors"
                    strokeWidth={1.5}
                  />
                </a>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 hairline-t">
            <span className="font-mono text-xs text-muted">@{botUsername}</span>
            <a
              href={telegramDeepLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary h-9 px-4 text-xs"
            >
              <span>Open Telegram concierge</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            </a>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {visitorStories.slice(0, 3).map((story) => {
          const originPart = story.subtitle.split('·')[1]?.split('(')[0]?.trim() || 'London'
          const authorName = story.subtitle.split('·')[0]?.trim() || 'Guest'
          return (
            <article key={story.id} className="card-quiet flex flex-col justify-between p-5">
              <div>
                <RouteSignature origin={originPart} destination="Accra" />
                <p className="mt-2.5 text-sm leading-6 text-ink line-clamp-3">“{story.body}”</p>
              </div>
              <p className="mt-3 text-xs text-muted">{authorName}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
