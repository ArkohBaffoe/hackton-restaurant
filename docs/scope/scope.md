# Scope: De Klinic Diaspora Discovery to Visit Prototype

A traceable trip discovery, saved itinerary, staff visit check, and guest referral funnel for De Klinic Restaurant and Pub in Accra, built for diaspora travellers planning trips to Ghana.

**Build approach:** Journey (complete one user path end to end per phase).
**Workflow:** Alpha (run live app verification via `/check verify` after `/develop`). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (for example `· Beta`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Stack and architecture | Foundation | done |
| 2 | Coding standards and tooling | Foundation | done |
| 3 | Attribution data model | Foundation | done |
| 4 | Accra editorial design system | Foundation | done |
| 5 | Overseas discovery and trip save | Journey 1 | done |
| 6 | Accra arrival pass and staff visit check | Journey 2 | done |
| 7 | Guest referral loop and owner trace log | Journey 3 | done |

## Foundations

### 1. Stack and architecture · done
Decide the web stack and scaffold a runnable Next.js project wired to Supabase so every journey builds on real structure.
**Done when:** the stack is recorded in a spec and the Next.js scaffold boots locally and passes a production build.
- [x] Decide the stack (spec): `/architect stack and architecture`
- [x] Scaffold from the decision: `/develop stack and architecture`
- [x] Verify it runs: `/check verify stack and architecture`
Spec [0001](../specs/0001-stack-and-architecture.md) · code in `./`

### 2. Coding standards and tooling · done
Capture project conventions in `AGENTS.md` and confirm TypeScript strictness and linting run clean on the scaffold.
**Done when:** root `AGENTS.md` reflects the real stack, Supabase rules, and installed skills, and lint plus typecheck pass.
- [x] Capture conventions and tooling choices: `/audit`
- [x] Configure tooling: `/develop tooling`
- [x] Verify it runs clean: `/check verify tooling`
Code in `AGENTS.md`, `tsconfig.json`

### 3. Attribution data model · done
Core Postgres tables, foreign key indexes, Row Level Security policies, and sample seed data for overseas sources, sample venue facts, itinerary saves, and guest referrals.
**Done when:** all four `deklinic_*` tables hold seeded sample records in Supabase, enforce state transitions, and pass security advisors.
- [x] Design it (spec): `/architect attribution data model`
- [x] Build it: `/develop attribution data model`
   - [x] Schema, foreign key indexes, and check constraints (AC-1..4)
   - [x] Row Level Security policies and invoker RPC helpers (AC-5..7)
   - [x] Sample venue seed and pre-populated London to Accra trace (AC-8)
- [x] Verify it: `/check verify attribution data model`
Spec [0002](../specs/0002-attribution-data-model.md) · code in `supabase/migrations/`, `src/lib/deklinic.ts`

### 4. Accra editorial design system · done
Warm stone, deep charcoal ink, and electric lime visual tokens inspired by the De Klinic brief sheet, with explicit sample data badges and frictionless demo switcher navigation.
**Done when:** `design.md` and Tailwind tokens define type, colors, spacing, sample badges, and accessible focus states across desktop and mobile screens.
- [x] Design it (spec): `/architect accra editorial design system`
- [x] Build it: `/develop accra editorial design system`
   - [x] Global theme tokens, fonts, and editorial step badges (AC-1..2)
   - [x] Persistent demo role switcher bar and sample data banner primitives (AC-3..4)
- [x] Verify it: `/check verify accra editorial design system`
Spec [0003](../specs/0003-accra-editorial-design-system.md) · code in `design.md`, `src/app/globals.css`, `src/components/`

## Journey 1: Overseas discovery and trip save

### 5. Overseas discovery and trip save · done
Steps 01 and 02 of the funnel: a diaspora traveller lands from a tracked overseas source or friend referral, reads credible visitor stories plus clearly marked sample menu and venue facts, and saves De Klinic to their Ghana trip itinerary.
**Done when:** landing with `?src=` or `?ref=` records attribution, displays sample disclaimers on all unconfirmed prices and policies, and saving creates a persistent itinerary pass with a unique `DK` code.
- [x] Design it (spec): `/architect attribution data model`
- [x] Build it: `/develop overseas discovery and trip save`
   - [x] Source and referral attribution banner plus Restaurant JSON-LD metadata (AC-1, AC-2)
   - [x] Sample menu, pub highlights, visitor stories, and group or delivery sample notes (AC-8)
   - [x] Save to Ghana itinerary form and server action generating unique visit code (AC-3, AC-4)
- [x] Verify it: `/check verify overseas discovery and trip save`
Spec [0002](../specs/0002-attribution-data-model.md) · code in `src/app/page.tsx`, `src/components/save-itinerary-form.tsx`

## Journey 2: Accra arrival pass and staff visit check

### 6. Accra arrival pass and staff visit check · done
Step 03 of the funnel: the traveller opens their saved pass in Accra for clear directions, opening hours, QR code, and arrival code, and a De Klinic staff member confirms the physical visit behind a demo PIN.
**Done when:** `/itinerary/[code]` shows arrival guidance and QR code, `/staff` lists expected diaspora guests and confirms a code idempotently with PIN `2330`, and the pass updates to confirmed.
- [x] Design it (spec): `/architect attribution data model`
- [x] Build it: `/develop accra arrival pass and staff visit check`
   - [x] Traveller itinerary pass with Accra directions, hours, arrival code, and scannable QR (AC-4)
   - [x] Staff PIN gate, expected visitors queue, and one tap or code visit confirmation (AC-5, AC-6)
- [x] Verify it: `/check verify accra arrival pass and staff visit check`
Spec [0002](../specs/0002-attribution-data-model.md) · code in `src/app/itinerary/[code]/page.tsx`, `src/app/staff/page.tsx`

## Journey 3: Guest referral loop and owner trace log

### 7. Guest referral loop and owner trace log · done
Step 04 and the attribution dashboard: confirmed guests unlock a personal referral link for friends, community hosts, or travel curators, and Portia views the complete chain from overseas source to confirmed table and second generation saves.
**Done when:** confirmed visitors generate working `?ref=` share links that track clicks and downstream saves, and `/trace` visualizes the full four step chain clearly.
- [x] Design it (spec): `/architect attribution data model`
- [x] Build it: `/develop guest referral loop and owner trace log`
   - [x] Post visit referral generator for friend, community host, or travel curator (AC-7)
   - [x] Portia's visual trace dashboard with funnel counters and multi hop lineage cards (AC-7, AC-8)
- [x] Verify it: `/check verify guest referral loop and owner trace log`
Spec [0002](../specs/0002-attribution-data-model.md) · code in `src/components/referral-creator.tsx`, `src/app/trace/page.tsx`

## Deferred
Out of scope for the current prototype pass, kept so the plan stays honest.
- **Supporter buys meals for five followers**: diaspora supporter gifting flow mentioned publicly by Portia · needs a decision
- **Routine social posting tools**: explicitly out of scope per brief
- **Local promotions and brand design**: explicitly out of scope per brief
- **Online payments and table reservation calendar**: explicitly out of scope per brief

## Legend

**The decision box.** Every feature carries at most one sub-task whose label ends with `(spec)`. Every other box is an execution box.

**Feature lifecycle**:
- `planned` → `in-progress` → `done`, plus `dropped` for de-scoped items.
- **Workflow** (`Alpha`) runs `/check verify` on the live app after `/develop` before closing a feature `done`.
