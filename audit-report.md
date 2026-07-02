# Full Site Visual Consistency Audit
## Version 1589 | DIY Off-Grid Advisor

---

## Executive Summary

The site has **good bones** (CSS vars, design tokens, HubShell for 5 hub pages) but **dozens of rogue deviations** across the remaining ~50+ pages. The biggest structural problem is that **only 5 hub pages use HubShell** — everything else (calculators, guides, tools, content pages, auth, etc.) rolls its own layout, spacing, hero pattern, and sidebar styling from scratch. This is the root cause of the "not from the same site" feeling.

---

## Category 1: CRITICAL — Structural / Shell-Level (Severity: 🔴 HIGH)

| # | Issue | Affected Pages | Root Cause | Fix Strategy |
|---|-------|---------------|------------|--------------|
| 1 | **No shared page shell** — 50+ pages don't use HubShell | loads, cable-checker, mppt-sizer, battery-bank, inverter-sizer, electrical-basics, faq, troubleshooting, glossary, guides, build-guide, etc. | Each page hand-rolls its own `<Navbar />` + `<Footer />` + padding + layout | Create `PageShell` wrapper that all pages use. Migrate all non-Hub pages |
| 2 | **Hero patterns are completely inconsistent** | electrical-basics, faq, troubleshooting, glossary, build-guide, loads | Some have `LearnPageHeader`, some have hand-rolled headers, some have no hero at all | Standardize on 3 hero templates: Hub-style (HubShell), Content-style (breadcrumbs + title + subtitle), Tool-style (compact header bar) |
| 3 | **Sidebar implementation varies wildly** | electrical-basics, faq, troubleshooting, glossary, guides, rig-hub | Some use `LearnSidebar`, some hand-roll, some are full-width | Standardize sidebar component with 3 variants: learn, tool, content |
| 4 | **Max-width chaos** | ~20 pages | max-w-5xl, max-w-6xl, max-w-7xl, max-w-4xl, max-w-3xl, no max-width | Lock to **max-w-6xl** for content, **max-w-7xl** for full-width layouts |
| 5 | **Content padding inconsistent** | All non-Hub pages | px-4, px-6, px-8, no px — mixing arbitrarily | Lock to **px-4 md:px-6** everywhere |
| 6 | **Vertical padding inconsistent below navbar** | electrical-basics, faq, troubleshooting, etc. | Some have `pt-[72px]`, some have `pt-[80px]`, some have extra gaps | Standardize on `pt-[72px]` (navbar height + 2px accent) for all non-hero pages |

---

## Category 2: MAJOR — Card & Component Styling (Severity: 🟡 MEDIUM)

| # | Issue | Affected Pages | Notes |
|---|-------|---------------|-------|
| 7 | **Card border radius varies** | All pages | `rounded-xl` (16px), `rounded-2xl` (20px), `rounded-lg` (8px) mixed on similar cards |
| 8 | **Card border colors inconsistent** | All pages | `#e0dbd0`, `var(--color-surface-border)`, `var(--color-border)`, `rgba(...)` — same visual, different code |
| 9 | **Card backgrounds inconsistent** | All pages | `#fff`, `var(--color-card)`, `#faf8f4`, `var(--color-surface-alt)` — visually identical in light mode, semantically different |
| 10 | **Badge/pill styling has 5+ variants** | All pages | Some use `badge-one-mind`, some hand-roll, some use inline styles, some use utility classes |
| 11 | **Button styling inconsistent** | All pages | Some use `btn-one-mind`, some hand-roll amber `#c8860a`, some use `var(--color-learn)`, some use `var(--color-connect)` |
| 12 | **Empty states look completely different** | loads, cable-checker, trips, campsites, faq | Some have icons, some don't, some have different border styles, some are centered, some are left-aligned |
| 13 | **Stat pill / metric cards vary** | learn-hub, travel-hub, support-hub, features, electrical-basics | Different border radius, different icon sizes, different number formatting |
| 14 | **Breadcrumb styling inconsistent** | electrical-basics, faq, troubleshooting, rig-hub | Some have custom breadcrumb components, some inline, some missing entirely |
| 15 | **Section divider style varies** | All content pages | `h-px bg-stone-200`, `h-px bg-[#e0dbd0]`, `h-px bg-var(--color-surface-border)`, `border-b` — all look the same but different code |

---

## Category 3: MINOR — Color & Typography (Severity: 🟢 LOW)

| # | Issue | Affected Pages | Notes |
|---|-------|---------------|-------|
| 16 | **Color values hardcoded instead of CSS vars** | faq, electrical-basics, some components | `text-stone-800`, `bg-stone-50`, `text-red-500` etc. used directly instead of `var(--color-ink)` |
| 17 | **Font weights inconsistent** | All pages | Some use `font-black`, some `font-bold`, some `font-extrabold` for same hierarchy level |
| 18 | **Text color for muted text varies** | All pages | `text-stone-500`, `var(--color-ink-muted)`, `var(--color-ink-faint)`, `#6b7c6e`, `#a0b0a4` |
| 19 | **Icon sizing not standardized** | All pages | Some icons are 16px, some 20px, some 24px for the same context |
| 20 | **Shadow usage inconsistent** | Some pages | Most pages correctly avoid shadows per design rules, but a few sneaky ones remain (`shadow-2xl`, `shadow-lg` in modals) |

---

## Category 4: NAVBAR-SPECIFIC (Severity: 🟡 MEDIUM)

| # | Issue | Notes |
|---|-------|-------|
| 21 | **Navbar is imported individually on every page** | Should be in a shared shell component |
| 22 | **Footer is missing from many tool pages** | loads, cable-checker, mppt-sizer, etc. don't show Footer |
| 23 | **Mobile bottom nav styling slightly different on some pages** | Community hub has its own mobile nav logic |
| 24 | **Scroll behavior on nav differs** | Some pages have smooth scroll, some don't |

---

## Similarity Score Summary

| Page | Score vs Learn Hub | Key Deductions |
|------|-------------------|--------------|
| Learn Hub | 100 (baseline) | — |
| Travel Hub | 78 | Uses HubShell but sidebar cards use `#e0dbd0` instead of CSS vars; hero stats pills slightly different |
| Rig Hub Detail | 65 | Custom 3-column layout (sidebar+main), no HubShell, different tab bar style, no shared hero pattern |
| Rigs List | 55 | Completely different layout (dashboard-style), no hero, different card styling |
| Community Hub | 72 | Uses HubShell but sidebar widgets have inconsistent borders; "Related" section styling different from other hubs |
| Features | 52 | No HubShell, hand-rolled hero, custom filter pills with `#c8860a`, different max-width |
| Electrical Basics | 48 | Custom 2-column layout, hand-rolled hero, stone-800 colors, different sidebar, different card styling |
| FAQ | 50 | Custom 2-column layout, hand-rolled hero, stone colors, different sidebar, different card styling |
| Loads (Watt Architect) | 45 | No hero at all, dark theme in some sections, completely different layout structure |
| Auth | 40 | Split-screen layout, no navbar, completely different visual language |

---

## The Root Cause

**HubShell is only used on 5 pages:** learn-hub, travel-hub, community-hub, support-hub, and a few trip pages. Every other page (~50+) implements its own:
- Navbar import
- Footer import (or none)
- Padding/margin below navbar
- Hero/header area
- Content max-width
- Sidebar (or none)
- Card styling
- Empty states
- Breadcrumbs

This is why the site feels like "5 different websites."

---

## Recommended Priority Order

1. **Create a shared `PageShell` component** that wraps ALL pages (not just hubs)
2. **Standardize 3 hero templates** and enforce them
3. **Migrate all non-Hub pages** to use the shell (biggest visual impact)
4. **Audit and unify card components** — create shared Card, Badge, Pill, StatPill, EmptyState components
5. **Standardize colors** — eliminate all hardcoded `stone-*`, `gray-*`, `#e0dbd0` etc.
6. **Unify sidebars** — single Sidebar component with variants