# Theme Unification Build Plan
## Full-Site Theme-Aware Color System

**Status:** Planning Phase  
**Scope:** All 500+ components across the entire application  
**Goal:** Every color on every page comes from the theme palette. Instant swap. Zero hardcoded colors.  

---

## Executive Summary

The current system has a working CSS custom property foundation (`--color-learn`, `--color-build`, etc.) but is undermined by ~1,000 hardcoded hex color values scattered across 500+ component files. Two navbar items (`My Travel`, `My Community`) completely ignore the theme. Modals are inconsistent — some match the page, some are completely dark. The "4 pillars" concept (`learn/build/connect/premium`) limits the palette to 4 colors when the design needs more flexibility.

This plan replaces the 4-pillar system with a **6-color semantic token system** where each theme variant provides 6 curated colors, and components use semantic tokens (not pillar names) to pick the right color for their purpose.

---

## The Problem in Numbers

| Metric | Count |
|--------|-------|
| Component files with hardcoded colors | ~500 |
| Hardcoded hex color instances | ~1,000+ |
| Theme variants across regions | 216 |
| Colors per variant currently | 4 |
| Colors per variant after expansion | 6 |
| New colors to curate | 432 |
| Navbar items ignoring theme | 2 |
| Modal styles that don't match page | ~30 |

---

## The 6-Color Semantic Token System

### Why 6 Colors?

The original 4-color system (`learn/build/connect/premium`) was designed around "pillars" — Learn, Build, Connect, Premium. But the UI doesn't think in pillars. It thinks in purposes:

- **Primary action** — the main CTA button
- **Secondary action** — the secondary button, hover states
- **Accent highlight** — badges, tags, eyebrow text
- **Deep/rich tone** — dark backgrounds, premium borders
- **Warm complement** — card tints, subtle backgrounds
- **Cool complement** — info states, water/vegetation accents

### Token Mapping (Semantic, Not Pillar)

| Token | Purpose | Example (Outback) |
|-------|---------|-------------------|
| `primary` | Main CTAs, active nav, primary buttons | `#b84020` red earth |
| `secondary` | Secondary buttons, hover highlights | `#c07830` spinifex gold |
| `accent` | Badges, tags, eyebrow text, icons | `#e8c060` pale gold |
| `deep` | Dark backgrounds, rich borders, premium feel | `#8b5e3c` ironbark |
| `warm` | Card tints, subtle backgrounds, warm surfaces | `#d4a070` warm ochre |
| `cool` | Info states, complementary accents | `#5a8a3a` mulga green |

### How Tokens Map to the 6 Theme Colors

Each theme variant provides 6 colors in its `swatch: [C1, C2, C3, C4, C5, C6]`. The semantic tokens map to these positions consistently:

```
primary   = C1  (the signature color)
secondary = C2  (the region's accent)
accent    = C3  (complementary highlight)
deep      = C4  (darkest/rich tone)
warm      = C5  (warm surface tint)
cool      = C6  (cool complementary)
```

This means every theme variant controls all 6 semantic tokens. When you swap from Outback to Coastal, every token shifts simultaneously.

---

## Phase 0: Foundation (Week 1)

### 0.1 Expand Palette Data Structure

**Files to modify:**
- `src/lib/palette.ts` — add `primary/secondary/accent/deep/warm/cool` to `SitePalette`
- `src/lib/themePalettes.ts` — add C5 and C6 to all 216 variants
- `tailwind.config.ts` — add semantic token classes
- `src/index.css` — add CSS custom property injection

**Migration strategy:**
```typescript
// OLD (4 colors)
interface SitePalette {
  learn: string;    // C1
  build: string;    // C2
  connect: string;  // C3
  premium: string;  // C4
}

// NEW (6 colors + semantic aliases)
interface SitePalette {
  // Raw colors
  c1: string;  // signature
  c2: string;  // accent
  c3: string;  // highlight
  c4: string;  // deep
  c5: string;  // warm
  c6: string;  // cool

  // Semantic aliases (for backward compat)
  primary: string;   // = c1
  secondary: string;  // = c2
  accent: string;   // = c3
  deep: string;     // = c4
  warm: string;     // = c5
  cool: string;     // = c6

  // Legacy aliases (deprecation path)
  learn: string;    // = c1 (deprecated)
  build: string;    // = c2 (deprecated)
  connect: string;  // = c3 (deprecated)
  premium: string;  // = c4 (deprecated)
}
```

### 0.2 Curate C5 and C6 for All Variants

For each of the 216 variants, add 2 new colors:
- **C5 (warm):** A warm surface tint — lighter than C2, good for card backgrounds at 5-10% opacity
- **C6 (cool):** A cool complementary — often green/blue/teal that complements the warm tones

**Example: Outback Default**
```typescript
// Current: [C1, C2, C3, C4]
swatch: ["#b84020", "#c07830", "#e8c060", "#8b5e3c"]

// New: [C1, C2, C3, C4, C5, C6]
swatch: ["#b84020", "#c07830", "#e8c060", "#8b5e3c", "#d4a070", "#5a8a3a"]
// C5 = warm ochre (for card tints)
// C6 = mulga green (cool complement to red earth)
```

### 0.3 Update Tailwind Config

```typescript
// tailwind.config.ts
colors: {
  // Semantic tokens (NEW)
  primary:   "var(--color-primary)",
  secondary: "var(--color-secondary)",
  accent:    "var(--color-accent)",
  deep:      "var(--color-deep)",
  warm:      "var(--color-warm)",
  cool:      "var(--color-cool)",

  // Legacy tokens (deprecated, keep for transition)
  brand:   "var(--color-learn)",    // = primary
  build:   "var(--color-build)",    // = secondary
  connect: "var(--color-connect)",  // = accent
  premium: "var(--color-premium)",  // = deep

  // Alpha variants
  "primary-10":   "var(--color-primary-10)",
  "primary-20":   "var(--color-primary-20)",
  "secondary-10": "var(--color-secondary-10)",
  "accent-10":    "var(--color-accent-10)",
  "deep-10":      "var(--color-deep-10)",
  "warm-10":      "var(--color-warm-10)",
  "cool-10":      "var(--color-cool-10)",

  // Surface colors (theme-aware, not fixed)
  surface:  "var(--color-surface)",
  "surface-subtle": "var(--color-surface-subtle)",
  "surface-muted":  "var(--color-surface-muted)",
  "surface-border": "var(--color-surface-border)",

  // Text colors (theme-aware)
  ink:        "var(--color-ink)",
  "ink-muted": "var(--color-ink-muted)",
  "ink-faint": "var(--color-ink-faint)",

  // State colors (fixed — these don't shift with theme)
  success: "#16a34a",
  warning: "#d97706",
  danger:  "#dc2626",
  info:    "#0284c7",
}
```

### 0.4 Update CSS Custom Properties

```typescript
// applyPalette() in src/lib/palette.ts
export function applyPalette(palette: SitePalette): void {
  const root = document.documentElement;

  // New semantic tokens
  root.style.setProperty("--color-primary",   palette.c1);
  root.style.setProperty("--color-secondary", palette.c2);
  root.style.setProperty("--color-accent",    palette.c3);
  root.style.setProperty("--color-deep",      palette.c4);
  root.style.setProperty("--color-warm",      palette.c5);
  root.style.setProperty("--color-cool",      palette.c6);

  // Legacy aliases
  root.style.setProperty("--color-learn",   palette.c1);
  root.style.setProperty("--color-build",   palette.c2);
  root.style.setProperty("--color-connect", palette.c3);
  root.style.setProperty("--color-premium", palette.c4);

  // Alpha variants for all 6
  [1, 2, 3, 4, 5, 6].forEach((i) => {
    const color = palette[`c${i}` as keyof SitePalette] as string;
    const token = ["primary","secondary","accent","deep","warm","cool"][i-1];
    root.style.setProperty(`--color-${token}-10`, hexAlpha(color, 0.10));
    root.style.setProperty(`--color-${token}-20`, hexAlpha(color, 0.20));
  });

  // Theme-aware surfaces (shift subtly with theme)
  root.style.setProperty("--color-surface",  "#ffffff");
  root.style.setProperty("--color-surface-subtle", hexAlpha(palette.c5, 0.04));
  root.style.setProperty("--color-surface-muted",  hexAlpha(palette.c5, 0.08));
  root.style.setProperty("--color-surface-border", hexAlpha(palette.c1, 0.12));

  // Theme-aware text (subtle shift)
  root.style.setProperty("--color-ink",        "#1c2b1e");
  root.style.setProperty("--color-ink-muted",  "#6b7c6e");
  root.style.setProperty("--color-ink-faint",  "#9aab9d");
}
```

---

## Phase 1: Core Shell (Week 2)

### 1.1 Fix the Navbar

**File:** `src/pages/home/components/Navbar.tsx`

**Current broken state:**
- `My Travel` uses hardcoded `#f97316` (orange)
- `My Community` uses hardcoded `#e8a020` (gold)
- All other nav items use `T.accent` (theme-aware)

**Fix:** All 6 nav items use the same semantic token system:
- Active state: `var(--color-primary)`
- Inactive state: `var(--color-ink-muted)`
- Hover state: `var(--color-primary)` at 70% opacity
- Underline: `var(--color-primary)`

**The 6-color rotation (if desired):**
Instead of hardcoding different colors per tab, use the same primary color but vary the **accent decoration**:
- My Rig: primary underline
- My Tools: primary underline + secondary icon tint
- My Learn: primary underline + accent icon tint
- My Travel: primary underline + cool icon tint
- My Community: primary underline + warm icon tint
- My Support: primary underline + deep icon tint

This gives each tab a subtle identity without rainbow chaos.

### 1.2 Fix Modal Shells

**Problem:** Some modals use dark backgrounds (`#1a1a1a`), some use white (`#ffffff`). No consistency.

**Solution:** All modals use the same shell:
- **Backdrop:** `rgba(var(--color-deep), 0.5)` with `backdrop-blur`
- **Modal background:** `var(--color-surface)` (white in light mode, dark in dark mode)
- **Modal border:** `var(--color-surface-border)`
- **Modal text:** `var(--color-ink)`
- **Modal header accent:** `var(--color-primary)`

**Files to audit:**
- `src/pages/loads/components/AddLoadModal.tsx` — currently dark, should match page
- `src/pages/setup/components/SaveSetupModal.tsx`
- `src/pages/community/components/AskQuestionModal.tsx`
- `src/pages/my-systems/components/EditSystemModal.tsx`
- `src/pages/my-systems/components/NewSystemModal.tsx`
- `src/pages/profile/components/RegionPickerModal.tsx`
- All other `*Modal.tsx` files

### 1.3 Fix Page Backgrounds

**Current:** All pages use `#f8f6f1` (fixed cream)

**New:** Page backgrounds use `var(--color-surface-muted)` which shifts subtly with the theme:
- Outback: warm cream with red earth tint at 2%
- Coastal: cool cream with teal tint at 2%
- Fynbos: warm cream with honey gold tint at 2%

The shift is subtle (2-4% tint) but makes the whole page feel like it belongs to the theme.

---

## Phase 2: Systematic Color Removal (Weeks 3-4)

### 2.1 The Audit Strategy

**Tool:** Custom grep + manual review

**Priority order (highest impact first):**

1. **Core shell components** (Navbar, modals, page wrappers)
2. **High-traffic pages** (Home, Dashboard, Loads, Learn)
3. **Shared components** (buttons, cards, badges, inputs)
4. **Tool pages** (calculators, wizards)
5. **Admin/internal pages** (lower priority)

### 2.2 Color Replacement Rules

| Hardcoded Color | Replacement | Notes |
|-----------------|-------------|-------|
| `#f97316` (orange) | `var(--color-primary)` or `var(--color-secondary)` | Was hardcoded for "travel" — now theme-aware |
| `#e8a020` (gold) | `var(--color-accent)` or `var(--color-secondary)` | Was hardcoded for "community" |
| `#e0dbd0` (warm grey border) | `var(--color-surface-border)` | All borders |
| `#1c2b1e` (dark green text) | `var(--color-ink)` | All primary text |
| `#6b7c6e` (muted green text) | `var(--color-ink-muted)` | All secondary text |
| `#a0b0a4` (faint green text) | `var(--color-ink-faint)` | All tertiary text |
| `#f8f6f1` (cream background) | `var(--color-surface-muted)` | Page backgrounds |
| `#ffffff` (white) | `var(--color-surface)` | Card backgrounds |
| `#f0ece4` (light warm grey) | `var(--color-surface-subtle)` | Subtle backgrounds |
| `#c8d4ca` (light green border focus) | `var(--color-cool)` at 30% | Focus states |

### 2.3 Inline Style Migration

**Pattern to eliminate:**
```tsx
// BAD — inline hex
<div style={{ color: "#1c2b1e", background: "#f8f6f1", borderColor: "#e0dbd0" }}>

// GOOD — CSS vars
<div className="text-ink bg-surface-muted border-surface-border">

// ALSO GOOD — Tailwind tokens
<div className="text-brand bg-brand/10 border-brand/20">
```

**Pattern for dynamic colors:**
```tsx
// BAD — inline dynamic
<div style={{ backgroundColor: `${color}15`, borderColor: `${color}30` }}>

// GOOD — use CSS vars
<div style={{ backgroundColor: "var(--color-primary-10)", borderColor: "var(--color-primary-20)" }}>
```

### 2.4 Batch Processing Strategy

Process files in batches of 20-30. For each batch:

1. Run grep to find hardcoded colors
2. Replace with semantic tokens
3. Test visually
4. Commit

**Estimated batches:** ~20 batches of 25 files each

---

## Phase 3: Component Library Standardization (Week 5)

### 3.1 Create Theme-Aware Base Components

**New files in `src/components/base/`:**

```typescript
// ThemeButton.tsx — all buttons use semantic tokens
interface ThemeButtonProps {
  variant: "primary" | "secondary" | "ghost" | "danger";
  size: "sm" | "md" | "lg";
  children: React.ReactNode;
}

// ThemeCard.tsx — all cards use semantic tokens
interface ThemeCardProps {
  variant: "default" | "elevated" | "subtle";
  children: React.ReactNode;
}

// ThemeBadge.tsx — all badges use semantic tokens
interface ThemeBadgeProps {
  variant: "primary" | "secondary" | "accent" | "success" | "warning" | "danger";
  children: React.ReactNode;
}

// ThemeInput.tsx — all inputs use semantic tokens
// ThemeModal.tsx — all modals use semantic tokens
// ThemeText.tsx — text with semantic color variants
```

### 3.2 Deprecate Inline Styles

**ESLint rule to add:**
```javascript
// .eslintrc
{
  "rules": {
    "no-restricted-syntax": [
      "error",
      {
        "selector": "JSXAttribute[name.name='style'] > JSXExpressionContainer > ObjectExpression > Property[key.name=/color|background|border/]",
        "message": "Use Tailwind semantic classes instead of inline color styles. See THEME_UNIFICATION_BUILD_PLAN.md"
      }
    ]
  }
}
```

### 3.3 Update Existing Base Components

**Files to update:**
- `src/components/base/GlassCard.tsx`
- `src/components/base/ProgressRing.tsx`
- `src/components/base/SkeletonCard.tsx`
- `src/components/base/SocGauge.tsx`
- `src/components/base/Sparkline.tsx`

All should use semantic tokens instead of hardcoded colors.

---

## Phase 4: Dark Mode Integration (Week 6)

### 4.1 Dark Mode Token Mapping

When `data-theme="dark"` is set:

| Light Token | Dark Value |
|-------------|------------|
| `--color-surface` | `#1a2b1c` |
| `--color-surface-subtle` | `#0f1a10` |
| `--color-surface-muted` | `#243528` |
| `--color-surface-border` | `rgba(255,255,255,0.08)` |
| `--color-ink` | `#e8f0e9` |
| `--color-ink-muted` | `#9ab09d` |
| `--color-ink-faint` | `#6b8070` |

The 6 semantic colors (`primary`, `secondary`, `accent`, `deep`, `warm`, `cool`) stay the same — they just appear against dark backgrounds.

### 4.2 Fix Dark Mode Overrides

**Current problem:** Dark mode uses `!important` CSS overrides that miss inline styles.

**Solution:** All colors come from CSS vars. Dark mode just changes the var values. No `!important` needed.

---

## Phase 5: Prevention & Guidelines (Week 7)

### 5.1 New Component Guidelines

**Rule 1: No hardcoded hex colors in components**
- Exception: State colors (success/warning/danger/info) — these are fixed
- Exception: Pure black/white for specific contrast needs
- Everything else: semantic token or CSS var

**Rule 2: Use Tailwind semantic classes**
- `bg-primary`, `text-primary`, `border-primary`
- `bg-surface`, `text-ink`, `border-surface-border`
- `bg-primary/10`, `text-secondary/60`

**Rule 3: Dynamic colors use CSS vars, not inline hex**
- Bad: `style={{ color: palette.learn }}`
- Good: `className="text-primary"` or `style={{ color: "var(--color-primary)" }}`

**Rule 4: Alpha variants use Tailwind syntax**
- Bad: `style={{ backgroundColor: hexAlpha(color, 0.1) }}`
- Good: `className="bg-primary/10"`

### 5.2 Lint Rules

```javascript
// eslint.config.ts additions
{
  rules: {
    // Ban hardcoded hex in JSX style props
    "no-restricted-syntax": [
      "warn",
      {
        selector: "Literal[value=/^#[0-9a-fA-F]{6}$/]",
        message: "Hardcoded hex colors should use semantic tokens. Use var(--color-*) or Tailwind classes.",
      },
    ],
    // Ban inline style color properties
    "no-restricted-properties": [
      "warn",
      {
        object: "style",
        property: ["color", "backgroundColor", "borderColor", "background"],
        message: "Use Tailwind semantic classes instead of inline color styles.",
      },
    ],
  },
}
```

### 5.3 Code Review Checklist

- [ ] No new hardcoded hex colors introduced
- [ ] All buttons use `ThemeButton` or semantic classes
- [ ] All cards use `ThemeCard` or semantic classes
- [ ] All modals use `ThemeModal`
- [ ] All text uses `text-ink`, `text-ink-muted`, or `text-ink-faint`
- [ ] Dynamic colors use CSS vars, not inline hex

---

## Implementation Timeline

| Phase | Duration | Deliverables |
|-------|----------|--------------|
| 0. Foundation | Week 1 | 6-color data structure, C5/C6 curation, Tailwind config, CSS vars |
| 1. Core Shell | Week 2 | Navbar fixed, modal shells unified, page backgrounds theme-aware |
| 2. Color Removal | Weeks 3-4 | 500+ files audited, hardcoded colors replaced |
| 3. Component Lib | Week 5 | ThemeButton, ThemeCard, ThemeBadge, ThemeModal, ThemeInput |
| 4. Dark Mode | Week 6 | Dark mode uses var overrides, no !important hacks |
| 5. Prevention | Week 7 | Lint rules, code review checklist, component guidelines |

**Total: 7 weeks** (can be parallelized to 4-5 weeks with 2 developers)

---

## Success Metrics

| Metric | Before | After |
|--------|--------|-------|
| Hardcoded hex instances | ~1,000 | <50 (only state colors + exceptions) |
| Theme-aware color coverage | ~15% | >95% |
| Modal consistency | 50% match page | 100% match page |
| Navbar theme compliance | 67% (4/6 items) | 100% (6/6 items) |
| New component theme compliance | 0% | 100% (enforced by lint) |
| Theme swap visual impact | Buttons only | Full page shift |

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| C5/C6 colors look bad in some variants | Medium | Medium | Preview all variants before merge |
| Inline style removal breaks layouts | Medium | High | Visual regression testing per batch |
| Dark mode var system has edge cases | Medium | Medium | Test all pages in dark mode |
| Team introduces new hardcoded colors | High | Medium | Lint rules + code review checklist |
| 7-week timeline slips | Medium | Medium | Parallelize phases 2+3, phase 4+5 |
| Performance impact from CSS vars | Low | Low | CSS vars are native, zero overhead |

---

## Appendix A: Color Audit Sample

### Files with most hardcoded colors (top 20):

| File | Hardcoded Color Count |
|------|----------------------|
| `src/pages/compare/page.tsx` | 104 |
| `src/pages/home/components/SlideShow.tsx` | 89 |
| `src/pages/loads/components/AddLoadModal.tsx` | 79 |
| `src/pages/component-wizard/steps/ChargerStep.tsx` | 52 |
| `src/pages/component-wizard/steps/DcDcStep.tsx` | 50 |
| `src/pages/component-wizard/steps/InverterStep.tsx` | 48 |
| `src/pages/admin/components/UnifiedWorkBoardTab.tsx` | 37 |
| `src/pages/admin/components/ProjectPlannerTab.tsx` | 41 |
| `src/pages/loads/components/LoadPlanVersioning.tsx` | 50 |
| `src/pages/loads/components/DraggableHourlyGrid.tsx` | 43 |
| `src/pages/loads/components/ShareableLoadProfile.tsx` | 36 |
| `src/pages/loads/components/LoadSheddingAdvisor.tsx` | 36 |
| `src/pages/loads/components/SocProjectionCurve.tsx` | 36 |
| `src/pages/community/components/ExperienceReportModal.tsx` | 51 |
| `src/pages/admin/components/BriefGeneratorTab.tsx` | 29 |
| `src/pages/admin/components/DevCommandsTab.tsx` | 27 |
| `src/pages/admin/components/TaskBoardTab.tsx` | 30 |
| `src/pages/setup/components/SetupEntryModal.tsx` | 10 |
| `src/pages/home/components/Navbar.tsx` | 6 |
| `src/pages/loads/components/LoadsHeader.tsx` | 23 |

---

## Appendix B: Per-Region C5/C6 Examples

| Region | C1 (primary) | C2 (secondary) | C3 (accent) | C4 (deep) | C5 (warm) | C6 (cool) |
|--------|-------------|----------------|-------------|-----------|-----------|-----------|
| Outback | `#b84020` | `#c07830` | `#e8c060` | `#8b5e3c` | `#d4a070` | `#5a8a3a` |
| Coastal NSW | `#2a7a8a` | `#c8a86a` | `#4a9aaa` | `#0a4a5a` | `#b8c8a0` | `#3a6a5a` |
| Fynbos | `#b8760a` | `#5b8a8b` | `#e8a030` | `#7a5a00` | `#c8a860` | `#4a7a6a` |
| Nordic | `#3a5a7a` | `#5a7a9a` | `#8a9aaa` | `#1a2a3a` | `#7a8a9a` | `#4a6a5a` |
| Temperate South | `#1a4a2a` | `#3a6a3a` | `#5a7a5a` | `#0a2a1a` | `#8a9a7a` | `#2a5a4a` |
| Desert Oasis | `#c8920a` | `#2a7a6a` | `#e8c050` | `#7a5a00` | `#d4b860` | `#4a8a6a` |

---

*This plan is a living document. Updated 2026-04-26.*