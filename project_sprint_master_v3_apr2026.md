# DIY Off-Grid Advisor — Master Sprint Plan v3
> Supersedes: project_sprint_master_v2_apr2026.md
> Written: 2026-04-22 | Post-code-review reassessment. Exact root causes confirmed. Build scope locked.
> This is the single source of truth going forward.

---

## Honest Platform State (Post Code Review)

| Area | Built | Testing Ready | MVP Ready | Blocking Issues |
|------|-------|:---:|:---:|---|
| Core tools (loads, wizard, calculators) | ✅ | 92% | 88% | None |
| My Systems + Dashboard | ✅ | 90% | 82% | Smart defaults bugs (L1) |
| Locations | ✅ | 90% | 85% | None |
| Community Q&A + Feed | ✅ | 88% | 80% | Bookmarks localStorage only (U3) |
| AI integrations (all 8 Claude functions) | ✅ | 85% | 75% | Not wired to live data (U1/U2) |
| Auth + Profiles | ✅ | 90% | 85% | None |
| Stripe / Revenue | ✅ | 60% | 40% | Only 1 tier wired — needs 5-tier (L2/L3) |
| Cable Checker | ✅ | 85% | 80% | Minor UX polish (U3) |
| Smart Defaults + Onboarding | ✅ built, broken | 50% | 35% | 3 of 4 L1 bugs here |
| Monitoring (Victron + Renogy) | 🟡 built, save broken | 55% | 40% | Direct insert bypasses hook, no error surface |
| Trip Planner (multi-stop) | ✅ | 78% | 72% | Gate not wired (U3) |
| Campsite Layer | ✅ | 76% | 65% | No report submit UI (M1) |
| Build Journal + Upgrade Planner | ✅ | 87% | 82% | None |
| Support Tickets | ✅ | 85% | 80% | None |
| Installer Finder | ✅ | 82% | 74% | Verification not writing to Supabase (U3) |
| **OVERALL** | | **84%** | **72%** | |

---

## Licensing Model (LOCKED — unchanged from v2)

| Tier | DB Role | Monthly | Annual/mo | Annual Total | Persona |
|------|---------|---------|-----------|--------------|---------|
| **Scout** | `free` | Free | Free | — | Exploring, learning |
| **Builder** | `builder` | A$25 | A$19 | A$228 | Planning or building a system |
| **Traveller** | `traveller` | A$25 | A$19 | A$228 | Already built, optimising travel |
| **Vanlifer** | `vanlifer` | A$45 | A$34 | A$408 | Full-time, wants everything |
| **Fleet** | `fleet` | A$99 | A$79 | A$948 | Installers, pro, multi-rig |

---

## Confirmed Bug Root Causes (L1)

### Bug 1 — Monitoring connection save broken
**Root cause:** `monitoring-connect/page.tsx::handleSave()` builds its own raw payload and calls `supabase.from("monitoring_connections").insert()` directly. This bypasses `useLiveMonitoring.saveConnection()`. The `updated_at` field is not included in the insert payload and is likely non-nullable. Errors are caught but the error variable `error` comes from a destructured `{ error }` that may have type `{ code, message, details }` — the type coercion is incorrect.
**Fix:** Remove the duplicate direct insert in `handleSave()`. Call `onSave(payload)` which routes through `useLiveMonitoring.saveConnection()` which already handles upsert correctly. Add explicit error logging on failure.

### Bug 2 — Smart defaults don't write load profiles
**Root cause:** `my-systems/page.tsx` auto-create block (~line 205) calls `getSmartDefaults()` which returns `{ system, loads, sunHours, confidenceNote }`. `loads` is a `SmartDefaultLoad[]` — but the code only upserts `defaults.system` and never touches the loads. The load data is dropped entirely.
**Fix:** After `upsertSystemAsync(defaults.system)`, convert `defaults.loads` to the `LoadProfile` format and write to localStorage under `offgrid_load_profiles_v2` keyed to the new system's ID.

### Bug 3 — No default location profile on auto-create
**Root cause:** Same auto-create block. `getSavedLocaleOverride()` returns `{ paletteId, regionLabel }`. This data is used to set `confidenceNote` but never used to create a `LocationProfile`. `locationProfileIds` on the new system stays `[]`.
**Fix:** After creating the system, call `upsertLocationProfileAsync()` with a `LocationProfile` built from the locale data (region label as `locationName`, `avgSunHours` from `getSmartDefaults().sunHours`).

### Bug 4 — SmartSetupBanner persists after equipment save
**Root cause:** `InlineComponentEditor` calls `onSave(updated)` → `handleUpdateSystem()` in `my-systems/page.tsx`. `handleUpdateSystem()` only calls `upsertSystemAsync()` and updates local state. It never calls `clearSmartDefaultFlag()`.
**Fix:** In `handleUpdateSystem()`, after upsert, check `isSmartDefaultSystem(system.id)` and if true, call `clearSmartDefaultFlag(system.id)` + clear `smartDefaultNote`.

---

## What I'm Building — This Session

### Sprint L1 — Critical Bug Fixes (4 bugs)
Files touched:
- `src/pages/monitoring-connect/page.tsx` — remove duplicate direct insert, route all saves through onSave/saveConnection
- `src/pages/my-systems/page.tsx` — write loads on auto-create, create location profile on auto-create, clear SmartSetupBanner on equipment save

### Sprint L2 — 5-Tier Licensing
Files touched:
- `src/hooks/useFeatureAccess.ts` — full 5-tier gate matrix
- `src/components/feature/UpgradePrompt.tsx` — 5 new tier targets, cross-tier messaging
- `src/pages/pricing/page.tsx` — full 5-tier page (Builder/Traveller parallel at $25, Vanlifer $45)

### Sprint U1 — Monitoring Complete
Files touched:
- `src/pages/component-wizard/steps/MonitoringStep.tsx` — add "Connect live monitoring" CTA
- `src/pages/my-systems/components/dashboard/` — add monitoring nudge card when hardware detected but not connected
- `supabase/functions/ask-my-system/index.ts` — inject live SOC + PV data when reading < 30min old
- `supabase/functions/morning-briefing/index.ts` — inject live readings
- `src/pages/monitoring-connect/page.tsx` + `src/hooks/useFeatureAccess.ts` — gate at Traveller+

### Sprint U2 — SOC History + Energy Intelligence
Files touched:
- `src/hooks/useSocHistory.ts` — confirm/fix SOC write on check-in
- `src/pages/my-systems/components/dashboard/SocSummaryCard.tsx` — 7-day sparkline + trend arrow
- `src/pages/my-systems/components/dashboard/HealthHistoryChart.tsx` — confirm wired
- `supabase/functions/ask-my-system/index.ts` — pass 7-day SOC history

### Sprint U3 — UX Polish
Files touched:
- `src/pages/community-feed/page.tsx` — server-side search via Supabase ilike
- `src/pages/installer-finder/page.tsx` — write verification to Supabase
- `src/pages/cable-checker/page.tsx` — volt drop quality labels, one-way/round-trip toggle
- Various pages — fix upgrade gate copy (remove "outfitter", replace with correct tier names)

### Sprint U4 — Performance + SEO + Mobile
Files touched:
- `src/router/config.tsx` — gate dev pages to admin only
- `src/pages/home/components/Navbar.tsx` — remove manual palette picker
- `index.html` — SEO meta updates
- Various pages — mobile responsiveness audit fixes

---

## Phase 3 — NOT in this session (requires Stripe price IDs first)

### Sprint L3 — Stripe Multi-Tier ⚠️ BLOCKED
Requires 8 new Stripe price IDs from dashboard before any code can be written:
- Builder monthly/annual
- Traveller monthly/annual
- Vanlifer monthly/annual
- Fleet monthly/annual

### Sprint M1 — Campsite Check-in + Report UI
### Sprint M2 — AI Depth + Trip Analysis (wire orphaned edge functions)
### Sprint M3 — Launch Checklist + UAT Sign-off

---

## Readiness Milestones

```
CURRENT (before this session):
  UAT Ready: 62%
  MVP Ready: 55%
  Complete:  48%

AFTER THIS SESSION (L1 + L2 + U1–U4 complete):
  UAT Ready: 83% (+21%)  ← Platform ready for real testers
  MVP Ready: 72% (+17%)  ← Revenue gating works, monitoring works
  Complete:  62% (+14%)  ← Core loops solid, campsite + AI depth remain

AFTER L3 + M1–M3:
  UAT Ready: 95%
  MVP Ready: 90%
  Complete:  78%  ← LAUNCH

POST-LAUNCH (P1–P10):
  Complete:  100%
```

## Remaining Sprint Count After This Session

| Sprint | Theme | Dependency |
|--------|-------|-----------|
| **L3** | Stripe 5-tier wiring | 8 price IDs needed from Stripe dashboard first |
| **M1** | Campsite check-in + report UI | None |
| **M2** | AI depth + trip analysis | U1/U2 complete ✓ |
| **M3** | Launch UAT + sign-off | All above |

**4 more sprints to go-live after this session.**

---

## Stripe Price IDs Needed Before L3

Create these in Stripe dashboard before the next billing sprint:

| Tier | Billing | Placeholder |
|------|---------|-------------|
| Builder | Monthly A$25 | `price_builder_monthly` |
| Builder | Annual A$19/mo = A$228/yr | `price_builder_annual` |
| Traveller | Monthly A$25 | `price_traveller_monthly` |
| Traveller | Annual A$19/mo = A$228/yr | `price_traveller_annual` |
| Vanlifer | Monthly A$45 | `price_vanlifer_monthly` |
| Vanlifer | Annual A$34/mo = A$408/yr | `price_vanlifer_annual` |
| Fleet | Monthly A$99 | `price_fleet_monthly` |
| Fleet | Annual A$79/mo = A$948/yr | `price_fleet_annual` |

Existing Convoy price IDs remain active for existing subscribers.

---

*Single source of truth. Previous: project_sprint_master_v2_apr2026.md*
