# 0001. Adopt Next.js App Router and Supabase Postgres for the De Klinic Prototype

**Date**: 2026-11-27
**Status**: Accepted

## Summary

We will build the De Klinic prototype as a single TypeScript web application using Next.js App Router, Tailwind CSS, and Supabase Postgres. Server rendered pages let search engines, AI travel assistants, and WhatsApp link previews read real restaurant details and referral cards before a traveller flies to Ghana. Supabase stores saved itineraries, staff confirmations, and referral chains in real tables so QR scans work across laptops and phones during live demos.

## Context

Portia Boateng owns De Klinic Restaurant and Pub in Accra and wants diaspora travellers in the UK, North America, Europe, and across Africa to discover the venue while planning trips, save it to an itinerary, visit in person, and refer others. Today De Klinic cannot trace whether a diner in Accra found the venue through an overseas creator, an AI travel guide, or a past guest.

This hackathon prototype must walk judges through all four steps cleanly on sample data, persist real traces when testing QR codes or referral links across devices, and remain simple enough for one builder to ship and verify quickly without extra infrastructure.

## Options considered

### Option 1: Next.js App Router monolith with Supabase Postgres

A single Next.js TypeScript repository serving public server rendered pages, Server Actions for mutations, and a shared Supabase Postgres database accessed through `@supabase/ssr` and `@supabase/supabase-js`.

**Pros**:
- Server rendered HTML and Open Graph metadata directly support Step 01 discovery (search engines, AI travel answers, and rich referral share previews).
- One deployable codebase with zero separate backend server to host or keep awake.
- Live cloud Postgres persistence lets a judge scan an itinerary QR code on a phone and see confirmation update immediately on the laptop trace dashboard.

**Cons**:
- Requires network connectivity to reach the hosted Supabase database during demos.
- Next.js Server Component caching rules require explicit dynamic rendering on live trace and staff screens.

### Option 2: React with Vite plus a separate Fastify API server

A client rendered React single page app paired with a standalone Node.js Fastify REST backend talking to Postgres.

**Pros**:
- Strict separation between frontend UI bundle and backend REST endpoints.
- Fast local client hot reload.

**Cons**:
- Doubles deployment and configuration work during a hackathon (two processes, CORS setup, separate hosting targets).
- Client rendered pages give weaker out of the box metadata and social share previews for overseas referral links.

### Option 3: Next.js with local SQLite file storage

A Next.js application storing traces in a local SQLite file inside the repository.

**Pros**:
- Works completely offline on one laptop with zero external credentials.

**Cons**:
- Breaks on serverless hosts such as Vercel if deployed for mobile QR scanning, because local filesystem writes do not persist across serverless requests.

## Decision

**Chosen option**: Option 1: Next.js App Router monolith with Supabase Postgres

We will build a single Next.js App Router TypeScript monolith styled with Tailwind CSS and backed by the connected Supabase Postgres project (`vryzvwlkgliwlffemsbu`).

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`) · `unslop` (`heydamir/unslop`, `.agents/skills/unslop/`)

## Rationale

Step 01 and Step 04 of the De Klinic brief depend on links travelling across diaspora channels (WhatsApp groups, creator bios, curated itineraries, and AI travel tools). Server rendered Next.js pages emit complete structured data and share previews at request time while keeping UI and mutations in one codebase. Pairing Next.js with the already connected Supabase Postgres project gives durable multi device state for QR visit checks without standing up a separate API server.

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Language | TypeScript (strict mode) | Catches schema and server action mismatches at compile time before live demos. |
| Framework | Next.js App Router (React Server Components + Server Actions) | Delivers server rendered discovery pages, SEO structured data, and mutations in one deployable unit. |
| Styling | Tailwind CSS | Maps cleanly to our custom Accra editorial palette and responsive mobile itinerary cards. |
| Primary DB | Supabase Postgres (`vryzvwlkgliwlffemsbu`) | Persists attribution traces, Telegram chat sessions, sample venue items, and referral chains across devices with Row Level Security. |
| AI Concierge & Messaging | `grammY` Vercel webhook + `@google/genai` (`gemini-4-hydrogen`) | Captures `?start=src_...` and `?start=ref_...` deep links on Telegram, answers pre-trip questions, calls `create_arrival_pass` to drop QR passes in chat, and pushes instant referral links when staff confirm arrival. |
| Access & Roles | Lightweight guest pass codes + PIN gated staff confirmation (`2330`) | Lets hackathon judges test traveller, staff, and owner views in seconds without account signup friction. |
| Hosting | Local Node dev server, Vercel ready | Runs locally immediately and deploys to Vercel in one step for phone QR testing. |
| Observability | Next.js structured server error logging + Supabase Postgres logs | Sufficient visibility for prototype verification without third party SDK bloat. |

## Consequences

**Positive**:
- Single repository and single command startup (`npm run dev`) keeps focus on the four step attribution experience.
- Real relational constraints in Postgres prove genuine end to end traceability rather than browser memory mocks.

**Negative / tradeoffs**:
- Staff confirmation uses a shared prototype PIN (`2330`) rather than individual staff logins, which is appropriate for a hackathon demo but must be upgraded to Supabase Auth roles before real restaurant rollout.
- Live trace pages opt out of static caching (`force-dynamic`) so confirmations appear immediately on refresh.

**Neutral**:
- All prototype tables use the `deklinic_` prefix to avoid any naming collision in the shared Supabase project.

## Follow-up

- [ ] Capture root `AGENTS.md` conventions once the Next.js scaffold is initialized.
- [ ] Replace the prototype staff PIN with individual Supabase Auth staff accounts if De Klinic moves from prototype to pilot.
