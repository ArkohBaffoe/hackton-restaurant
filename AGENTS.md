# AGENTS.md

## Overview
De Klinic Diaspora Discovery to Visit Prototype (Profile 04, Portia Boateng). Walks an overseas diaspora traveller through four traceable steps:
1. Discover abroad (`?src=` or `?ref=`)
2. Decide before flying (stories + sample menu + Save to Itinerary)
3. Visit in Ghana (`/itinerary/[code]` arrival pass + `/staff` PIN checked visit confirmation)
4. Refer and return (post visit referral share link + `/trace` attribution dashboard)

## Stack & Commands
- **Framework**: Next.js 15 (App Router, TypeScript strict mode, Tailwind CSS)
- **Telegram + AI Concierge**: `grammY` webhook (`src/app/api/telegram/webhook/route.ts`) + `@google/genai` (`gemini-4-hydrogen` via `ai.interactions.create` with `create_arrival_pass` and `submit_visitor_story` tools in `src/lib/telegram-concierge.ts`)
- **Database**: Supabase Postgres (`vryzvwlkgliwlffemsbu`), all prototype tables prefixed `deklinic_`
- **Dev server**: `npm run dev`
- **Typecheck**: `npm run lint` (`tsc --noEmit`)
- **Production build**: `npm run build`

## Build & Workflow Conventions
- **Build approach**: Journey (complete one full user path end to end per phase)
- **Workflow tier**: Alpha (live app verification after build)
- **Scope**: `docs/scope/scope.md`
- **Architecture & feature specs**: `docs/specs/`
- **Design system**: `design.md` (Accra Editorial: `#F4F1EA` warm stone, `#141414` ink, `#B6F000` lime with `#141414` text, explicit `SAMPLE DATA` badges on all menu prices and unconfirmed policies)

## Supabase Rules
- Use `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` via `@supabase/ssr` (`src/lib/supabase/server.ts` and `src/lib/supabase/client.ts`). Never expose secret keys to the client.
- Keep Row Level Security enabled on every `deklinic_*` table and prefer `SECURITY INVOKER` database functions.
- Never touch non-`deklinic_*` tables in the shared Supabase project.

## Agent Skills
- `supabase` (`.agents/skills/supabase/`): Supabase client, RLS, and MCP workflows
- `supabase-postgres-best-practices` (`.agents/skills/supabase-postgres-best-practices/`): Postgres schema, index, and RLS rules
- `unslop` (`.agents/skills/unslop/`): Grounded editorial UI rules without generic AI styling
