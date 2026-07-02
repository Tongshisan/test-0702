# Search & Card Unification Build Plan
## Unified Picker Experience — Sizing Help vs. Verification Modes

**Date:** 2026-05-27  
**Scope:** `ComponentSearchField`, `UnifiedPickerModal`, `CapabilityProductCard`, `WizardWiringStep`, color system  
**Goal:** One search brain, one card design, two layout contexts (inline vs. modal), clean colors, voice/photo everywhere.

---

## 0. Problem Statement (from UX audit)

| Issue | Evidence | User Impact |
|-------|----------|-------------|
| **Two different searches** | `ComponentSearchField` (dropdown, 5 rainbow colors, no voice/photo) vs `UnifiedPickerModal` (fullscreen, forest-green hardcodes, voice+photo+barcode) | Users learn one pattern, then hit the other and lose capabilities |
| **Cards are too busy** | `CapabilityProductCard` renders: icon + title + brand + dual-role pill + SizeBadge + QuickSpecStrip + capability badges (3+) + overflow + CommunityProofSkeleton + ecosystem warnings + key specs fallback | Cognitive overload; 9+ visual elements fight for attention |
| **Colors all over the place** | `#22c55e`, `#eab308`, `#f97316`, `#8b5cf6`, `#06b6d4` in `ComponentSearchField`; `#2d6a4f` hardcoded in modal; rainbow badge colors from `getCapabilityBadges` | No brand cohesion; feels like 3 different apps stitched together |
| **No mode for "I already own this"** | Both UIs treat every user as a shopper | Users with existing gear need verification (voltage match, chain compat), not sizing help |

---

## 1. Design Principles

1. **One search brain, two skins.** `productSearchFilter.ts` already handles tokenization. The UI shell (`SearchShell`) renders as a compact dropdown or a fullscreen modal depending on `layout="inline" | "modal"`.
2. **Three visual layers max on a card.** Identity → Context → Action. Everything else hides behind hover/tap or moves to a detail panel.
3. **One accent color everywhere.** `var(--color-learn)` drives all active states, badges, and focus rings. Category is communicated by **icon shape**, not color.
4. **Context-aware modes, not separate pages.** The same picker adapts its sort order, badge prominence, and default toggles based on whether the user is sizing a new build or verifying existing gear.

---

## 2. Phase 1 — Extract `UnifiedSearchShell` Component

**New file:** `src/components/feature/picker/UnifiedSearchShell.tsx`

This component owns everything both search UIs currently duplicate:
- Debounced search input with `/<focus>`, `↑↓<nav>`, `Enter<select>`, `Esc<close>`
- **Voice input button** (Web Speech API) — currently only in modal
- **Photo upload button** + `identify-product-photo` edge function call — currently only in modal
- **Barcode scanner button** — currently only in modal
- Category filter chips (All / Inverting / Battery / Solar / Charging / All-in-one / Monitoring)
- Brand sidebar (modal) or brand chip row (inline)
- Results list using a shared card component
- "Help me choose" toggle (sizing mode)
- Empty states with smart suggestions

**Props interface:**
```
layout: "inline" | "modal"
mode: "sizing" | "verification"   // drives defaults & sort order
systemVoltage: number
initialCapability?: string
initialQuery?: string
inventorySummary?: {...}
existingProductIds?: string[]
preferredBrands?: string[]
regionCode?: string
onSelect: (item) => void
onClose?: () => void
```

**Migration steps:**
1. Build `UnifiedSearchShell` with the modal's full feature set.
2. Replace `UnifiedPickerModal`'s body with `<UnifiedSearchShell layout="modal" ... />`.
3. Replace `ComponentSearchField`'s body with `<UnifiedSearchShell layout="inline" ... />`.
4. Delete `ComponentSearchField.tsx` once the wizard step uses the shell.
5. Keep `UnifiedPickerModal.tsx` as a thin wrapper that adds the Portal, backdrop, and config panels (solar/battery rich config stays in the modal wrapper).

**Effort:** 2–3 days. High risk: keyboard navigation and focus trapping must be retested in both layouts.

---

## 3. Phase 2 — Simplify `CapabilityProductCard`

**Current layers (9+):**
1. Icon / product image
2. Title + brand row
3. `CompatibilityBadge` (voltage / added / verified)
4. `DualRolePill` (e.g. "Inverter + AC Charger")
5. `SizeBadge` ("2× = 400Ah")
6. `QuickSpecStrip` (expandable specs)
7. Capability badges (up to 3 + overflow)
8. `CommunityProofSkeleton` (avatar cluster)
9. Ecosystem warnings
10. Key specs fallback

**Target layers (3):**
1. **Identity row** — Icon (category shape) + Model name + Brand + *single* compact status dot (compatible / added / mismatch)
2. **Context row** — *Conditional, only shown when relevant:*
   - **Sizing mode:** `SizeBadge` (e.g. "Covers your 400Ah target")
   - **Verification mode:** `CompatSummary` (e.g. "12V · fits your chain")
3. **Action hint** — "Tap to configure" chevron (or "Added" checkmark)

**Everything else moves:**
- `QuickSpecStrip` → detail panel after selection
- `DualRolePill` → detail panel (show as capability list)
- `CommunityProofSkeleton` → detail panel (show as "Community confidence: 12 builds")
- Capability badges → detail panel (show as spec table)
- Ecosystem warnings → detail panel (show as alert banner)

**Card color rules:**
- Background: `var(--color-card)`
- Border: `var(--color-surface-border)`
- Focused state: `outline: 2px solid var(--color-learn-30)`
- Status dot colors:
  - Compatible: `var(--color-success)` (subtle, not neon)
  - Added: `var(--color-ink-muted)` (grey checkmark, not green)
  - Mismatch: `var(--color-danger)` (only red in the entire card)
- **No rainbow pills.** All text badges use `var(--color-ink-muted)` background with `var(--color-ink)` text.

**Effort:** 1–2 days. Medium risk: users who liked hover-expanding specs may need an explicit "View specs" affordance in the detail panel.

---

## 4. Phase 3 — Context-Aware Modes (`sizing` vs `verification`)

### Sizing Mode (`mode="sizing"`)
- Default when user is in the New Rig Wizard and has not yet added the component type.
- `helpMeChoose` toggle defaults to **ON**.
- Sort order: `getRecommendationMeta` score descending (gap-fillers first).
- Card context row shows: `SizeBadge` (target coverage math).
- Sidebar shows "System needs ~1,192W" target banner prominently.
- Empty state: "No inverters match 3000W. Try a 2000W + 1000W pair?" (suggests multi-unit combos).

### Verification Mode (`mode="verification"`)
- Default when user is in the "I already have gear" flow or editing an existing rig.
- `helpMeChoose` toggle hidden (irrelevant — they own it already).
- Sort order: Alphabetical by brand, or "Recently added" if re-opening.
- Card context row shows: `CompatSummary` — voltage match, chain position ("Fits after your MPPT"), and a **verification checklist**:
  - "12V ✓" (matches system)
  - "MPPT input range: 18-150V ✓" (matches your panels)
  - "Not in your rig yet"
- Empty state: "Search by model number or scan the barcode on your device."

### UI Toggle
Add a subtle segmented control at the top of the search shell:
- **"Help me size"** (default in wizard) → sizing mode
- **"I already have this"** → verification mode

This control only appears when the user has already completed loads/setup steps (i.e., they have sizing context). For brand-new users, sizing mode is locked.

**Effort:** 1 day. Low risk: mostly prop-passing and conditional rendering.

---

## 5. Phase 4 — Voice + Photo in Both Entry Points

### Voice Input
- Already implemented in `VoiceInputButton.tsx`.
- `UnifiedSearchShell` imports it for both `layout="inline"` and `layout="modal"`.
- Inline layout: microphone icon sits inside the search input as a suffix button (same as modal).

### Photo Input
- Already implemented in `PhotoComponents.tsx` (`PhotoUploadZone`).
- Inline layout: camera icon inside search input suffix → opens a small popover upload zone (not a full modal overlay).
- Modal layout: keeps the full upload zone in the results area.

### Barcode Input
- Already implemented in `BarcodeScanner.tsx`.
- Inline layout: barcode icon in search input suffix → opens a bottom-sheet scanner on mobile, small popover on desktop.
- Modal layout: keeps full-screen overlay.

**Effort:** 0.5 days. Low risk: components already exist; just wire them into the inline layout.

---

## 6. Phase 5 — Color System Enforcement

### Immediate fixes (no new files)

| File | Current sin | Fix |
|------|-------------|-----|
| `ComponentSearchField.tsx` | Hardcodes `#22c55e`, `#eab308`, `#f97316`, `#8b5cf6`, `#06b6d4` per category | Replace with `var(--color-ink-muted)` for all categories. Use icon shape to differentiate. |
| `UnifiedPickerModal.tsx` | Hardcodes `#2d6a4f` for active sidebar, brand counts, chip active states | Replace with `var(--color-learn)` |
| `CapabilityProductCard.tsx` | `getCapabilityBadges` returns rainbow colors per capability | Replace with `var(--color-ink-muted)` bg + `var(--color-ink)` text for all badges. Remove color prop from `getCapabilityBadges`. |
| `CapabilityProductCard.tsx` | `DualRolePill` uses `#7c3aed`, `#d97706`, `#059669` | Replace with `var(--color-ink-muted)` bg + `var(--color-learn)` accent border |
| `SizeBadge.tsx` | Likely uses its own color math | Constrain to `var(--color-learn)` for "fits target", `var(--color-ink-muted)` for neutral |

### New enforcement mechanism
Add an ESLint rule (or a manual check script) that bans literal hex colors in `src/components/feature/picker/*`. All colors must come from CSS custom properties.

**Effort:** 1 day. Medium risk: visual regression testing needed across all palettes (outback, fynbos, dark-forest, etc.).

---

## 7. File Inventory & Change Map

### New files
| File | Purpose |
|------|---------|
| `src/components/feature/picker/UnifiedSearchShell.tsx` | Shared search UI shell (input, chips, results, voice, photo, barcode) |
| `src/components/feature/picker/CompactCard.tsx` | Simplified 3-layer card for both inline and modal |
| `src/components/feature/picker/CompatSummary.tsx` | Verification-mode context row (voltage + chain fit) |
| `src/components/feature/picker/DetailPanel.tsx` | Slide-out / popover panel for full specs, badges, warnings |

### Modified files
| File | Change |
|------|--------|
| `UnifiedPickerModal.tsx` | Strip out search shell logic; wrap `UnifiedSearchShell` with portal, backdrop, and config panels |
| `ComponentSearchField.tsx` | Replace entire implementation with `UnifiedSearchShell layout="inline"`; delete after migration |
| `WizardWiringStep.tsx` | Switch from `ComponentSearchField` to `UnifiedSearchShell` inline; pass `mode` based on inventory state |
| `CapabilityProductCard.tsx` | Deprecate; swap to `CompactCard` in both search paths |
| `ProductCard.tsx` | Deprecate; ensure no orphaned references |
| `src/lib/productSearchFilter.ts` | No changes — already the shared brain |
| `src/index.css` | Add `.picker-accent` utility class; ensure no hardcoded greens in picker scope |

### Deleted files (post-migration)
| File | Reason |
|------|--------|
| `ComponentSearchField.tsx` | Functionality absorbed into `UnifiedSearchShell` |
| `CapabilityProductCard.tsx` | Replaced by `CompactCard` + `DetailPanel` |
| `ProductCard.tsx` | Replaced by `CompactCard` |

---

## 8. Interaction & Animation Spec

### Inline search (dropdown)
- **Open:** `dropdownSlide` (0.2s, `var(--ease-porsche)`) from top center
- **Results:** stagger `microFadeUp` (0.04s delay per item)
- **Close:** fade out (0.15s)
- **Voice active:** input border pulses `voiceRing` animation
- **Photo upload:** small popover scales in from camera icon anchor

### Modal search
- **Open:** `modalScaleIn` (0.3s) — existing animation, keep it
- **Results:** same stagger as inline
- **Config panel slide-in:** existing `slideInRight` for solar/battery panels — keep it

### Card hover (both layouts)
- **Lift:** `translateY(-2px)` + border color shift to `var(--color-learn-20)`
- **Detail panel trigger:** `long-press` (500ms) on mobile, `hover` on desktop → panel fades in from right edge of card

---

## 9. Risk & Rollback Plan

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Keyboard nav breaks in inline layout | Medium | Test `↑↓EnterEsc` in wizard wiring step before merging. Keep old `ComponentSearchField` as `ComponentSearchField.legacy.tsx` for 1 sprint. |
| Card simplification hides info users need | Medium | Add analytics event `detail_panel_open` to measure if users are finding specs. If <20% open rate, A/B test expanded vs collapsed. |
| Color unification makes categories hard to distinguish | Low | Icons are already distinct (battery, sun, plug, cpu, car). User testing with 5 builders before rollout. |
| `UnifiedSearchShell` becomes too large | Medium | Keep it under 400 lines. Delegate: `SearchInput`, `ChipBar`, `BrandSidebar`, `ResultsList`, `EmptyState` as sub-components in the same folder. |
| Modal loses features during wrapper refactor | Low | Feature checklist: voice, photo, barcode, keyboard hints, size buckets, brand sidebar, help-me-choose, solar quick-add, manual entry. Tick each in QA. |

**Rollback strategy:**
- Branch: `feature/unified-search-shell`
- Each phase is a separate commit (revertible independently).
- Keep `ComponentSearchField.tsx` alive until Phase 3 is signed off in production.

---

## 10. Success Metrics

| Metric | Baseline | Target |
|--------|----------|--------|
| Time to select a component (wizard step) | ~45s (estimated from modal logs) | <30s |
| Voice/photo usage rate | ~0% (not available in inline) | >5% of searches in inline |
| Card detail panel open rate | N/A (new) | >20% |
| "Help me choose" toggle usage | Unknown | >30% in sizing mode |
| Color-related UI bug reports | Frequent (rainbow complaints) | Zero in first 2 weeks |

---

## 11. Recommended Sprint Order

**Sprint A (Days 1–3):** Phase 1 — `UnifiedSearchShell` extraction + modal migration  
**Sprint A (Days 4–5):** Phase 2 — `CompactCard` + `DetailPanel` + card swap  
**Sprint B (Day 1):** Phase 3 — Sizing / verification mode wiring  
**Sprint B (Day 2):** Phase 4 — Voice + photo in inline search  
**Sprint B (Days 3–4):** Phase 5 — Color audit + CSS custom property enforcement  
**Sprint B (Day 5):** QA, keyboard nav testing, palette regression testing  

**Total estimated effort:** 2 developers × 2 weeks = 4 dev-weeks.