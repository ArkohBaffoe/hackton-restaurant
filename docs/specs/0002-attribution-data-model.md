# 0002. Attribution Data Model and Four Step Funnel Surface

**Date**: 2026-11-27
**Status**: Accepted

## Summary

We will store De Klinic's discovery to visit trace across four relational tables in Supabase Postgres: `deklinic_discovery_sources`, `deklinic_venue_sample_data`, `deklinic_itinerary_visits`, and `deklinic_referrals`. Every saved itinerary records which overseas source brought the traveller in, transitions from `saved` to `confirmed` only when staff verify the visit code in Accra, and unlocks a personal referral link that connects new diaspora saves back to that confirmed visit.

## Context

De Klinic needs one traceable path proving that overseas trip planning turns into physical tables in Accra and authentic word of mouth afterward. If attribution lives only in browser local storage, a traveller saving on a laptop cannot confirm on a phone in Accra, and Portia cannot see an honest log across visitors. At the same time, menu items, prices, delivery radius, and group booking policies are not yet confirmed by the venue, so the database and UI must mark every venue detail as sample data.

## Requirements

**User stories**:
- As a diaspora traveller researching Ghana from abroad, I want to land on De Klinic from a creator, AI answer, or friend referral and see visitor stories plus clearly labelled sample menu details so I can decide whether to visit.
- As a traveller planning my trip, I want to save De Klinic to my itinerary and receive an arrival card with directions, hours, and a short visit code so getting there in Accra is effortless.
- As a De Klinic staff member, I want to see expected diaspora visitors and confirm their arrival code with a quick PIN check so physical visits are recorded accurately.
- As a confirmed guest, I want a personal share link for a friend, community host, or travel curator so others can follow my recommendation.
- As Portia (owner), I want a clear trace dashboard showing overseas source, itinerary save, confirmed visit, and downstream referrals in one view.

**Acceptance criteria**:
- **AC-1**: Landing on `/` with `?src=<slug>` resolves the matching row in `deklinic_discovery_sources` (falling back to a default overseas organic source when omitted or unknown) and displays the attributed source clearly on the page.
- **AC-2**: Landing on `/` with `?ref=<referral_code>` increments `click_count` on `deklinic_referrals`, displays the referring guest's name and note, and links any resulting itinerary save to both the referral source and `parent_referral_id`.
- **AC-3**: Submitting the Save to Itinerary form validates traveller name, origin, trip window, and party size (`1..30`), inserts a `saved` row in `deklinic_itinerary_visits` with a unique `DK` code, and redirects to `/itinerary/[code]`.
- **AC-4**: Opening `/itinerary/[code]` renders the guest's trip details, Accra arrival guidance, opening hours, scannable SVG QR code (`/staff?verify=[code]`), arrival code, and current status (`saved` or `confirmed`).
- **AC-5**: Submitting visit confirmation on `/staff` with valid PIN `2330` transitions the matching `deklinic_itinerary_visits` row to `status = 'confirmed'` with `confirmed_at` and `confirmed_by_staff`, and repeating confirmation on an already confirmed visit succeeds idempotently without overwriting the original timestamp.
- **AC-6**: Submitting visit confirmation with an incorrect PIN returns a clear authorization error and leaves `deklinic_itinerary_visits` unchanged.
- **AC-7**: Once a visit is `confirmed`, creating a referral for `friend`, `community_host`, or `travel_curator` persists a unique `referral_code` in `deklinic_referrals` (reusing the existing code if that guest already created one for the same audience) and registers a corresponding referral source slug.
- **AC-8**: Every menu item, price, delivery note, and group booking policy rendered from `deklinic_venue_sample_data` carries a visible sample data disclaimer, and `/trace` renders both summary funnel counters and step by step trace timelines including the pre-seeded Kofi Mensah multi hop example.

## Options considered

### Option 1: Four normalized Postgres tables with invoker RPC functions (Recommended)

Separate tables for discovery sources, sample venue content, itinerary visits (holding both save and confirmation state), and post visit referrals, backed by Row Level Security and `SECURITY INVOKER` Postgres functions for PIN checked confirmation and referral creation.

**Pros**:
- Foreign keys enforce real lineage (`source -> visit -> referral -> child visit`) at the database level.
- Keeping `saved` and `confirmed` on one `deklinic_itinerary_visits` row prevents duplicate confirmation records and makes funnel counts trivial.
- `SECURITY INVOKER` functions respect Row Level Security and avoid Supabase security linter warnings.

**Cons**:
- Circular optional relationship between visits and referrals (`parent_referral_id` -> `deklinic_referrals.id` and `visit_id` -> `deklinic_itinerary_visits.id`) requires adding `parent_referral_id` foreign key after both tables exist.

### Option 2: Single append only `trace_events` JSON log table

Store every funnel step (`viewed`, `saved`, `confirmed`, `referred`) as an untyped JSON event row in one table.

**Pros**:
- Only one table to migrate.

**Cons**:
- Cannot enforce referential integrity or prevent confirming a visit that was never saved without brittle application code.
- Reconstructing multi hop referral chains requires messy JSON aggregation queries.

## Decision

**Chosen option**: Option 1: Four normalized Postgres tables with invoker RPC functions

We will implement the four `deklinic_*` tables with btree indexes on every foreign key, Row Level Security on every table, and three `SECURITY INVOKER` database functions (`deklinic_confirm_visit`, `deklinic_create_referral`, `deklinic_record_referral_click`).

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`)

## Rationale

The entire brief rests on proving one trustworthy link from overseas discovery to physical dining and referral. Normalized foreign keys make broken traces impossible, check constraints guarantee a visit cannot be marked `confirmed` without a `confirmed_at` timestamp, and keeping sample menu and story records in `deklinic_venue_sample_data` (`is_sample = true`) ensures every unconfirmed venue fact is explicitly flagged.

## Feature design

**Data model sketch**:
- `deklinic_discovery_sources`: `id uuid PK`, `slug text unique not null`, `label text not null`, `channel_type text not null` (`creator` | `ai_answer` | `itinerary` | `referral`), `origin_region text not null`, `referrer_note text nullable`, `created_at timestamptz not null`.
- `deklinic_venue_sample_data`: `id uuid PK`, `item_type text not null` (`menu_item` | `visitor_story` | `venue_fact`), `title text not null`, `subtitle text not null`, `body text not null`, `sample_price_label text nullable`, `badge_text text nullable`, `is_sample boolean not null check (is_sample = true)`, `sort_order int4 not null`, `created_at timestamptz not null`.
- `deklinic_itinerary_visits`: `id uuid PK`, `visit_code text unique not null`, `traveller_name text not null`, `traveller_origin text not null`, `traveller_contact text nullable`, `trip_window text not null`, `party_size int4 not null (1..30)`, `source_id uuid FK -> deklinic_discovery_sources.id not null`, `parent_referral_id uuid FK -> deklinic_referrals.id nullable`, `status text not null` (`saved` | `confirmed`), `saved_at timestamptz not null`, `confirmed_at timestamptz nullable`, `confirmed_by_staff text nullable`.
- `deklinic_referrals`: `id uuid PK`, `visit_id uuid FK -> deklinic_itinerary_visits.id not null`, `referral_code text unique not null`, `audience_type text not null` (`friend` | `community_host` | `travel_curator`), `personal_note text nullable`, `click_count int4 not null default 0`, `created_at timestamptz not null`.

**State transitions**:
- `deklinic_itinerary_visits.status`: `saved` (created when traveller saves to itinerary) → `confirmed` (set when staff confirms arrival code in Accra; terminal state, idempotent on repeat confirm). Referral creation (`deklinic_referrals`) is gated on `status = 'confirmed'`.

**API surface**:

| Endpoint / Action | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `saveToItineraryAction` | Server Action (`POST`) | `travellerName`, `travellerOrigin`, `tripWindow`, `partySize`, `sourceSlug`, `referralCode?` | `{ visitCode }` + redirect `/itinerary/[code]` | Public | 422 validation error |
| `confirmVisitAction` | Server Action (`POST`) | `visitCode`, `staffPin`, `staffName?` | Updated visit record | Staff PIN (`2330`) | 401 wrong PIN, 404 unknown code |
| `createReferralAction` | Server Action (`POST`) | `visitCode`, `audienceType`, `personalNote?` | `{ referralCode, shareUrl }` | Confirmed visit code | 403 visit not yet confirmed, 404 unknown code |
| `GET /` | SSR Page | `?src=slug`, `?ref=code` | Attributed venue landing + sample data | Public | Graceful fallback to default source |
| `GET /itinerary/[code]` | SSR Page | `code` path param | Itinerary pass + QR + referral panel | Public pass link | 404 friendly lookup card |
| `GET /staff` | SSR Page | `?verify=code` optional | Expected visitors queue + confirm form | PIN gated action | Inline error state |
| `GET /trace` | SSR Page | `?source=slug` optional filter | Funnel counters + multi hop trace log | Demo owner view | Empty filter state |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Landing attribution banner | Source title, region, and referrer quote | `?ref=` lookup in `deklinic_referrals` joined to `deklinic_itinerary_visits`, else `?src=` lookup in `deklinic_discovery_sources`, else default `uk-creator-ama` demo source |
| Venue menu, stories, and policies | Dish descriptions, sample prices, group and delivery notes, `SAMPLE` badges | `deklinic_venue_sample_data` rows ordered by `sort_order`, gated by `is_sample = true` |
| Save to itinerary | `visit_code` (`DK` + 3 to 4 alphanumeric chars) | Generated in `saveToItineraryAction` with collision retry against `deklinic_itinerary_visits.visit_code` |
| Itinerary QR code | Scannable SVG QR payload | Derived at render time from request origin + `/staff?verify=<visit_code>` |
| Staff visit confirmation | `confirmed_at` timestamp and `confirmed_by_staff` | Database `now()` and `p_staff_name` parameter inside `deklinic_confirm_visit` after verifying `p_staff_pin = '2330'` |
| Referral share URL | `/?ref=<referral_code>` | `referral_code` returned by `deklinic_create_referral`, joined with current origin |
| Trace funnel metrics | Saved count, confirmed count, conversion rate, referral clicks, referred saves | Computed at read time on `/trace` from `deklinic_itinerary_visits` and `deklinic_referrals` |

**Key invariants**:
- A row in `deklinic_itinerary_visits` has `status = 'confirmed'` if and only if `confirmed_at is not null` (enforced by check constraint `deklinic_confirmed_fields_consistent`).
- A row in `deklinic_referrals` can only be inserted for a `deklinic_itinerary_visits` row whose `status = 'confirmed'` (enforced by both RLS `WITH CHECK` and `deklinic_create_referral`).
- Every row in `deklinic_venue_sample_data` has `is_sample = true` (enforced by check constraint).

**Security model**:
- Public readers (`anon`, `authenticated`) can read discovery sources, sample venue items, itinerary passes, and referral records for demo transparency.
- Direct inserts into `deklinic_itinerary_visits` are restricted by RLS `WITH CHECK` to `status = 'saved'` and `confirmed_at is null`, preventing unconfirmed callers from inserting pre-confirmed visits.
- Staff confirmation requires the PIN check inside `deklinic_confirm_visit` (prototype PIN `2330`). No sensitive PII or payment data is collected; `traveller_contact` is optional and clearly marked optional for demo testing.

**Configuration required**:
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL (`https://vryzvwlkgliwlffemsbu.supabase.co`).
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable client key (`sb_publishable_...`).
- `DEKLINIC_STAFF_PIN`: Server side expected PIN string (defaults to `2330` for prototype demos).

**Critical test scenarios**:
- Happy path: Traveller lands on `/?src=uk-creator-ama`, saves itinerary, staff confirms `DK` code with PIN `2330`, guest creates a curator referral link, second traveller lands on `/?ref=...` and saves, and `/trace` shows the full 2 generation chain, verifies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-7**, **AC-8**.
- Failure case: Confirming an already confirmed visit code a second time returns the existing `confirmed_at` without error or duplicate records, verifies **AC-5**.
- Auth / permission: Submitting `/staff` confirmation with wrong PIN `0000` or attempting to generate a referral before visit confirmation returns a clear error and writes nothing, verifies **AC-6**, **AC-7**.

## Build plan

1. Apply and seed the four `deklinic_*` tables, foreign key indexes, RLS policies, and `SECURITY INVOKER` functions in Supabase, satisfies **AC-1**, **AC-5**, **AC-7**, **AC-8**.
2. Build Supabase server/browser helpers and typed query layer in `src/lib/deklinic.ts`, satisfies **AC-1**, **AC-2**, **AC-4**, **AC-8**.
3. Build Journey 1 (`src/app/page.tsx` and `saveToItineraryAction`): overseas attribution header, Restaurant JSON-LD, sample menu/stories/facts with sample badges, and Save to Itinerary drawer/form, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-8**.
4. Build Journey 2 (`src/app/itinerary/[code]/page.tsx`, SVG QR generator, `src/app/staff/page.tsx`, and `confirmVisitAction`), satisfies **AC-4**, **AC-5**, **AC-6**.
5. Build Journey 3 (post visit referral creator component, `createReferralAction`, and `src/app/trace/page.tsx` visual lineage dashboard), satisfies **AC-2**, **AC-7**, **AC-8**.

## Consequences

**Positive**:
- Complete two way traceability from first overseas touch through physical Accra visit and second generation friend saves.
- Zero reliance on fake browser state; refreshing or opening links in an incognito window preserves the full funnel.

**Negative / tradeoffs**:
- Prototype trace and itinerary reads are open by short code so judges can inspect passes without logging in; production rollout should bind passes to signed tokens or user sessions.

**Neutral**:
- Sample menu prices and venue notes can be updated directly in `deklinic_venue_sample_data` once Portia confirms live pricing.
