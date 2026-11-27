# 0003. Accra Editorial Design System

**Date**: 2026-11-27
**Status**: Accepted

## Summary

We will style the De Klinic prototype using an editorial Accra hospitality palette drawn directly from the Profile 04 brief sheet: deep charcoal ink (`#141414`), warm stone paper (`#F4F1EA`), crisp white cards (`#FFFFFF`), and high contrast electric lime (`#B6F000`) for active journey steps and primary actions. Every sample price, menu dish, and unconfirmed policy carries a distinct warm amber sample tag so judges and visitors never mistake placeholder figures for confirmed restaurant pricing.

## Context

Generic dark purple gradients, glowing neon cards, and stock SaaS dashboards make hospitality prototypes feel synthetic and untrustworthy. Diaspora travellers deciding where to eat in Accra look for warmth, local credibility, clear directions, and honest pricing notes. Meanwhile, hackathon judges need immediate orientation across the four funnel steps without hunting through menus.

## Requirements

**User stories**:
- As a diaspora traveller on mobile or desktop, I want a warm, scannable venue page and itinerary pass that reads clearly in bright Accra daylight or evening pub lighting.
- As a hackathon judge, I want numbered `01..04` step cues and a persistent top demo switcher so I can follow the exact brief structure effortlessly.

**Acceptance criteria**:
- **AC-1**: Root CSS variables and typography load the `Plus Jakarta Sans` and `DM Sans` geometric humanist stack (from the `events` app) alongside system `ui-monospace` for visit codes and step numbers, with zero generic purple/indigo gradients or decorative emoji clutter.
- **AC-2**: Foreground and background combinations meet WCAG AA contrast, including dark ink `#141414` text on `#B6F000` lime buttons and `#F4F1EA` stone surfaces.
- **AC-3**: A compact top Demo Switcher bar lets viewers switch across Discover (`01/02`), Active Itinerary (`03`), Staff Check (`03b`), and Portia's Trace (`04`), plus trigger preset overseas discovery links in one tap.
- **AC-4**: All sample menu items, prices, delivery notes, and group booking facts display an explicit amber `SAMPLE DATA` pill stating that current details are pending confirmation with De Klinic.

## Options considered

### Option 1: Brief inspired Accra Editorial system (Recommended)

High contrast ink header bands, warm stone canvas, crisp bordered cards, bold numbered `01..04` lime step chips, and ticket style perforated itinerary passes.

**Pros**:
- Immediately echoes the visual language of the Profile 04 brief PDF, making the demo feel cohesive and intentional.
- Ticket pass metaphor fits travel itineraries and QR confirmation naturally on mobile screens.

**Cons**:
- Electric lime (`#B6F000`) cannot be used for small text on white backgrounds; it must strictly carry `#141414` ink text on lime fills or sit inside dark ink containers.

### Option 2: Dark nightclub pub theme

All black screens with neon accents throughout every page.

**Pros**:
- Evokes late night pub energy.

**Cons**:
- Hurts daytime readability for arrival directions, QR scanning, and Portia's trace log table.

## Decision

**Chosen option**: Option 1: Brief inspired Accra Editorial system

We will codify the Accra Editorial tokens in root `design.md` and `src/app/globals.css` and build clean, zero slop components around them.

**Implementation skills**: `unslop` (`heydamir/unslop`, `.agents/skills/unslop/`)

## Rationale

Matching the brief sheet's warm stone canvas, bold black header block, and sharp lime `01..04` markers lets judges map every screen directly back to the problem statement in under five seconds while giving De Klinic a grounded, authentic Accra venue character.

## Feature design

**Data model sketch**:
- Pure UI and token layer; consumes data shapes defined in Spec `0002` plus browser cookie `deklinic_active_visit` (stores last saved `visit_code` so the Demo Switcher links directly to the viewer's active pass).

**API surface**:
- Shared UI primitives in `src/components/`: `DemoBar`, `SampleBadge`, `StepTag`, `QrCodeSvg`, `ReferralPanel`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| DemoBar "My Itinerary" link | Active `/itinerary/[code]` href | `deklinic_active_visit` cookie if present, else seeded sample pass `/itinerary/DK104` |
| Sample disclaimer banner & pills | Sample status label | `deklinic_venue_sample_data.badge_text` and `is_sample` column |

**Key invariants**:
- Never render white text on `#B6F000` lime backgrounds; always pair `#B6F000` with `#141414` ink text.
- Never display a menu price or venue policy without an accompanying sample indicator.

**Security model**:
- `deklinic_active_visit` cookie holds only the non-secret short demo code (such as `DK482`) with `SameSite=Lax`.

**Critical test scenarios**:
- Happy path: Switching across all four views from the top DemoBar works on both 375px mobile width and 1280px desktop width, verifies **AC-1**, **AC-2**, **AC-3**.
- Sample clarity: Every dish card and venue policy card visibly renders its sample disclaimer badge, verifies **AC-4**.

## Build plan

1. Write root `design.md` and configure fonts plus CSS custom properties in `src/app/layout.tsx` and `src/app/globals.css`, satisfies **AC-1**, **AC-2**.
2. Build `DemoBar`, `SampleBadge`, `StepTag`, and inline SVG `QrCodeSvg` components in `src/components/`, satisfies **AC-3**, **AC-4**.

## Consequences

**Positive**:
- Distinctive editorial look with crisp legibility, tactile travel pass cards, and unmistakable sample data honesty.

**Negative / tradeoffs**:
- Persistent DemoBar uses ~48px of top viewport height; kept compact and collapsible on narrow mobile viewports.
