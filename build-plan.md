# Build Plan — Site-Wide Visual Consistency
## DIY Off-Grid Advisor | Version 1589 → Target: Unified Design Language

---

## Phase 1: Foundation — Shared Page Shell (Week 1)
**Goal:** Create a single wrapper that ALL pages use, eliminating the "every page rolls its own layout" problem.

### 1.1 Create `PageShell` Component
```
src/components/feature/PageShell.tsx
```
- Wraps: `<Navbar />` + `<main>` + `<Footer />`
- Accepts props:
  - `hero?: ReactNode` — optional hero section
  - `sidebar?: ReactNode` — optional sidebar
  - `sidebarPosition?: "left" | "right"` — default right
  - `sidebarWidth?: string` — default `w-72`
  - `maxWidth?: string` — default `max-w-6xl`
  - `padding?: string` — default `px-4 md:px-6`
  - `showFooter?: boolean` — default true
  - `className?: string` — extra classes for main
- Handles: `pt-[72px]` automatically (navbar offset)
- Uses CSS vars for all surfaces, borders, text colors

### 1.2 Create `HeroShell` Component
```
src/components/feature/HeroShell.tsx
```
Three variants:
- **HubHero** — gradient background, hub badge, title, subtitle, stats pills, CTAs (used by HubShell)
- **ContentHero** — breadcrumbs, title, subtitle, optional badge, read progress (used by learn pages)
- **ToolHero** — compact header bar with title + back button + optional tabs (used by calculators)

### 1.3 Create `SidebarShell` Component
```
src/components/feature/SidebarShell.tsx
```
- Standardized container: `w-72 flex-shrink-0 lg:sticky lg:top-[100px]`
- Standardized card wrapper inside sidebar
- Variants: `learn`, `tool`, `content`, `dashboard`

### 1.4 Migrate 5 Non-Hub Pages First (Pilot)
Pick 5 high-traffic non-Hub pages and migrate to PageShell:
1. `electrical-basics` — ContentHero + learn sidebar
2. `faq` — ContentHero + learn sidebar  
3. `troubleshooting` — ContentHero + learn sidebar
4. `glossary` — ContentHero + learn sidebar
5. `features` — Hub-style hero (it's a hub-like page)

**Deliverable:** All 5 pages look and feel identical in structure.

---

## Phase 2: Component Unification (Week 1-2)
**Goal:** Replace all hand-rolled UI with shared components.

### 2.1 Card Components
```
src/components/base/Card.tsx           — standard card wrapper
src/components/base/CardHeader.tsx      — card with icon + title + subtitle
src/components/base/StatCard.tsx        — metric display card
src/components/base/FeatureCard.tsx     — feature/icon card
```
All using:
- `rounded-xl` (16px) for cards
- `border: 1px solid var(--color-surface-border)`
- `background: var(--color-card)` (#fff in light)
- `transition-all` + hover state

### 2.2 Badge / Pill Components
```
src/components/base/Badge.tsx           — status/label badge
src/components/base/Pill.tsx             — filter/segment pill
src/components/base/CategoryPill.tsx     — category filter pill
src/components/base/StatPill.tsx       — hero stat pill
```
All using:
- `rounded-full` for pills
- `rounded-md` for badges
- Standardized font sizes: `text-[10px]` for badges, `text-xs` for pills
- Standardized padding scale

### 2.3 Empty State Component
```
src/components/base/EmptyState.tsx
```
Standardized layout:
- Icon (48px) in `var(--color-surface-muted)` circle
- Title: `text-sm font-bold`
- Message: `text-xs text-[var(--color-ink-muted)]`
- CTA button(s) below

### 2.4 Breadcrumb Component
```
src/components/base/Breadcrumb.tsx
```
Standardized:
- `text-[10px] font-semibold`
- `var(--color-ink-faint)` for inactive, `var(--color-ink-muted)` for active
- `ri-arrow-right-s-line` separator
- Optional: icon before first item

### 2.5 Section Divider Component
```
src/components/base/Divider.tsx
```
Single implementation:
- `h-px bg-[var(--color-surface-border)]` (or gradient variant)

---

## Phase 3: Color Standardization (Week 2)
**Goal:** Eliminate ALL hardcoded colors that don't use CSS vars.

### 3.1 Audit & Replace Tailwind Stone/Gray Colors
Search for and replace across all pages:
- `text-stone-800` → `text-[var(--color-ink)]`
- `text-stone-600` → `text-[var(--color-ink-muted)]`
- `text-stone-400` → `text-[var(--color-ink-faint)]`
- `bg-stone-50` → `bg-[var(--color-surface-alt)]`
- `bg-stone-100` → `bg-[var(--color-surface-muted)]`
- `border-stone-200` → `border-[var(--color-surface-border)]`

### 3.2 Audit & Replace Hardcoded Hex Colors
Replace all `#e0dbd0`, `#f0ece4`, `#faf8f4`, etc. with CSS var equivalents.

### 3.3 Fix Red/Amber/Green Semantic Colors
Ensure status colors use the semantic tokens:
- Success: `#22c55e` or `var(--color-success)`
- Warning: `#f97316` or `var(--color-warning)`  
- Danger: `#ef4444` or `var(--color-danger)`
- Info: `#0891b2` or `var(--color-info)`

---

## Phase 4: Mass Migration (Week 2-3)
**Goal:** Migrate ALL remaining pages to PageShell + shared components.

### 4.1 Calculator Pages (Priority: High Traffic)
- `loads` — ToolHero + no sidebar + max-w-6xl
- `cable-checker` — ToolHero + no sidebar
- `mppt-sizer` — ToolHero + no sidebar
- `battery-bank` — ToolHero + no sidebar
- `inverter-sizer` — ToolHero + no sidebar
- `dcdc-sizer` — ToolHero + no sidebar
- `panel-checker` — ToolHero + no sidebar
- `compare` — ToolHero + no sidebar

### 4.2 Content / Learn Pages (Priority: High SEO)
- `electrical-deep-dive` — ContentHero + learn sidebar
- `troubleshooting` — ContentHero + learn sidebar
- `guides` — ContentHero + learn sidebar
- `regulations` — ContentHero + learn sidebar
- `buyers-guide` — ContentHero + learn sidebar
- `fault-codes` — ContentHero + learn sidebar
- `glossary` — ContentHero + learn sidebar

### 4.3 Build Pages (Priority: Core Feature)
- `build-guide` — ContentHero + no sidebar (or tool sidebar)
- `build-guide-progress` — ToolHero
- `build-journal` — ContentHero
- `project-hub` — ContentHero
- `upgrade-planner` — ToolHero
- `usage-tracker` — ToolHero

### 4.4 Travel Pages (Priority: Medium)
- `trip-planner` — ToolHero
- `trip-mode` — ToolHero
- `campsites` — ContentHero + map sidebar
- `campsite-map` — Full-width (no max-width, no shell hero)
- `offline-map` — Full-width

### 4.5 Community Pages (Priority: Medium)
- `community` — HubShell (already mostly good)
- `community-rigs` — ContentHero
- `events` — ContentHero
- `challenges` — ContentHero
- `nearby-builders` — ContentHero

### 4.6 Auth & Misc (Priority: Low)
- `auth` — Keep as-is (special split-screen layout is fine)
- `signup` — Keep as-is
- `profile` — ContentHero
- `pricing` — ContentHero
- `about`, `privacy`, `terms`, `support` — ContentHero (simple pages)

### 4.7 Admin / Dashboard Pages (Priority: Low)
- `admin` — Keep existing layout (admin is always different)
- `monitoring-connect` — ToolHero
- `live-dashboard` — ToolHero
- `health-check` — ToolHero

---

## Phase 5: Polish & QA (Week 3)
**Goal:** Verify every page looks like it belongs.

### 5.1 Visual QA Checklist
For every page, verify:
- [ ] Navbar present and consistent
- [ ] Footer present (except full-width maps)
- [ ] Padding below navbar is exactly `pt-[72px]`
- [ ] Content max-width is consistent
- [ ] Cards use shared Card component
- [ ] Badges/pills use shared components
- [ ] Empty states use shared EmptyState
- [ ] Breadcrumbs use shared Breadcrumb
- [ ] No hardcoded colors (all CSS vars)
- [ ] Typography hierarchy is consistent
- [ ] Button styling is consistent
- [ ] Mobile layout works (hamburger, stacked cards)

### 5.2 Screenshot Comparison Matrix
Take screenshots of all 50+ pages at 3 breakpoints (mobile, tablet, desktop) and do side-by-side comparison against the Learn Hub baseline.

### 5.3 Animation Consistency
- [ ] All cards have `animate-fade-up` on mount
- [ ] All buttons have `animate-press`
- [ ] All interactive elements have hover states
- [ ] Tab crossfade works on all tabbed pages
- [ ] Scroll reveal works on all long pages

---

## Implementation Order (Detailed)

| Day | Task | Files Modified | Impact |
|-----|------|---------------|--------|
| 1 | Create PageShell, HeroShell, SidebarShell | `src/components/feature/PageShell.tsx`, `HeroShell.tsx`, `SidebarShell.tsx` | Foundation |
| 1 | Create shared base components | `src/components/base/Card.tsx`, `Badge.tsx`, `Pill.tsx`, `EmptyState.tsx`, `Breadcrumb.tsx`, `Divider.tsx` | Foundation |
| 2 | Migrate electrical-basics to PageShell | `src/pages/electrical-basics/page.tsx` | High |
| 2 | Migrate faq to PageShell | `src/pages/faq/page.tsx` | High |
| 3 | Migrate troubleshooting to PageShell | `src/pages/troubleshooting/page.tsx` | High |
| 3 | Migrate glossary to PageShell | `src/pages/glossary/page.tsx` | High |
| 3 | Migrate guides to PageShell | `src/pages/guides/page.tsx` | High |
| 4 | Migrate features to PageShell | `src/pages/features/page.tsx` | High |
| 4-5 | Migrate calculator pages (loads, cable-checker, mppt-sizer, battery-bank, inverter-sizer) | `src/pages/*/page.tsx` | High |
| 5-6 | Migrate remaining content pages (deep-dive, regulations, buyers-guide, fault-codes) | `src/pages/*/page.tsx` | Medium |
| 6-7 | Migrate build pages (build-guide, build-journal, project-hub, upgrade-planner) | `src/pages/*/page.tsx` | Medium |
| 7-8 | Migrate travel pages (trip-planner, trip-mode, campsites) | `src/pages/*/page.tsx` | Medium |
| 8-9 | Migrate community pages (community-rigs, events, challenges) | `src/pages/*/page.tsx` | Medium |
| 9-10 | Color audit: replace all stone-* and hardcoded hex | All `src/pages/*/page.tsx` | High |
| 10 | Final QA pass: screenshot all pages, fix remaining issues | All pages | Critical |

---

## Key Design Decisions

1. **Keep HubShell for hub pages** — It works well. Don't refactor it. Just ensure it uses the same base components.

2. **PageShell is for non-hub pages** — A simpler wrapper that provides the same structural consistency without the hub-specific hero/tab bar.

3. **Three hero types only** — No more custom heroes. Every page must use HubHero, ContentHero, or ToolHero.

4. **Two layout types** — Full-width content (max-w-6xl) or with sidebar (main + w-72 sidebar). No more custom widths.

5. **Color strategy** — ALL colors go through CSS vars. The `stone-*` and `gray-*` Tailwind colors are banned from page files (only allowed in components that abstract them behind CSS vars).

6. **Footer policy** — All pages show Footer EXCEPT full-width map pages (campsite-map, offline-map, signal-map) where the map is the entire viewport.

---

## Success Metrics

- [ ] All 50+ pages use PageShell or HubShell
- [ ] Zero pages import Navbar/Footer individually
- [ ] All pages share the same 3 hero templates
- [ ] All cards use the shared Card component
- [ ] All badges/pills use shared components
- [ ] All empty states use shared EmptyState
- [ ] All breadcrumbs use shared Breadcrumb
- [ ] Zero hardcoded `stone-*` or `gray-*` colors in page files
- [ ] Side-by-side screenshot comparison: every page scores 85+ vs Learn Hub baseline
- [ ] Build passes clean with zero errors

---

## Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| Breaking existing functionality | Migrate one page at a time, test thoroughly before next |
| PageShell too restrictive | Design props to be flexible: optional hero, optional sidebar, custom className |
| Dark mode breaks | All changes use CSS vars which already handle dark mode |
| Mobile layout breaks | Test each migrated page on mobile before marking complete |
| Build size increases | Components are small; tree-shaking will remove unused code |
| Auth page looks different | Auth is intentionally different (split-screen). That's fine. |