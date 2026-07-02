# DIY Off-Grid Advisor — Master Sprint Plan v4
> Supersedes: project_sprint_master_v3_apr2026.md
> Written: 2026-04-22 | Post L1+L2+U1–U4 completion. Nav redesign + M sprints added.
> This is the single source of truth going forward.

---

## What Was Shipped (Now Complete)

### Sprint L1 — 4 Critical Bugs Fixed ✅
1. Monitoring save — routed through `useLiveMonitoring.saveConnection()`, no more hung saves
2. Smart defaults loads — default load profile now written to localStorage on auto-create
3. Location profile on auto-create — LocationProfile created from splash region data on first system creation
4. SmartSetupBanner — `handleUpdateSystem()` now clears banner flag on every equipment save

### Sprint L2 — 5-Tier Licensing ✅
- `useFeatureAccess.ts` — full 5-tier: Scout / Builder / Traveller / Vanlifer / Fleet
- `UpgradePrompt.tsx` — cross-tier messaging, correct pricing, smart `upgradeTarget()` helper
- `pricing/page.tsx` — full 5-tier redesign with Builder/Traveller parallel at A$25, Vanlifer at A$45
- Backward compat: `convoy` and `outfitter` grandfathered as Builder

### Sprints U1–U4 — Phase 2 ✅
- Monitoring gate wired at Traveller+ 
- MonitoringNudgeCard in dashboard (detects Victron/Renogy from build, nudges connection)
- `ask-my-system` edge function injects live readings + 7-day SOC history into Claude
- All `outfitter`/`convoy` references removed from: my-systems, community, loads, price-tracker, usage-tracker, build-journal, Navbar, App.tsx, AskQuestionModal
- Dev pages (`/theme-concepts`, `/hero-concepts`, `/testing`) gated to admin only

---

## This Session — Nav Redesign + M Sprints

### Nav Redesign
**Problems with current nav:**
- Dashboard buried 4th — should be first for auth'd users
- "Pricing" bare link at end — wrong placement
- Palette dots on right with no context
- Community mega cramped (8 items, 2-col)
- Mobile quick-actions shows "Pricing" not useful shortcuts

**New nav structure:**
Desktop (auth'd): Dashboard → My Systems → Learn → Tools → Community | [Search] [Avatar+role] [CTA]
Desktop (guest): Learn → Tools → Community | [Search] [Sign in] [CTA pill]
- Dashboard: direct link, highlighted first
- My Systems: direct link to /setups
- Pricing moved to avatar dropdown menu + dedicated CTA for guests
- Community mega: featured card + 3 main links large + 4 supporting small
- Tools mega: featured Trip Mode + grid (unchanged, already good)
- Learn mega: unchanged (already good)
- Right side: remove palette dots (confusing for users, devs only), keep search + avatar

**Mobile redesign:**
Bottom tabs: Dashboard | Tools | Learn | Community | More (opens sheet)
Quick actions in sheet: My Systems, Load Calc, Trip Mode, Campsites
Remove "Pricing" from quick actions

### Sprint M1 — Campsite Check-in + Report Submit UI
**What's missing:** `campsite_reports` table exists, `CampsiteDetailDrawer` has placeholder "Be the first to report" with zero submit UI.
**Build:**
- `SubmitCampsiteReportModal` component in `src/pages/campsites/`
- Fields: solar yield (Wh), SOC start/end, stay duration (nights), signal (4G/3G/none), facilities correct?, notes, link to active system (optional)
- Write to `campsite_reports` table via Supabase (RLS: user_id = auth.uid())
- Show report count + most recent report data in drawer after submission

### Sprint M2 — Wire Orphaned AI Features
**`analyse-trip-result`:** Function exists and is complete. `trip-mode/page.tsx` calls it. Need to verify result display is wired — check if the AI verdict/recommendations actually render in the UI or just get logged.
**Morning briefing:** Confirmed wired in `GoodMorningModal.tsx` via `morning-briefing` edge function. ✅
**Status:** M2 is mostly verifying + patching, not rebuilding.

---

## Remaining Sprints After This Session

| Sprint | Theme | Status | Dependency |
|--------|-------|--------|-----------|
| **L3** | Stripe 5-tier wiring (checkout + webhook) | ⏸ BLOCKED | Need 8 Stripe price IDs from dashboard |
| **M3** | Full UAT pass + launch sign-off | ⏸ Pending | All above |

**2 more sprints to launch after this session.**

---

## Updated Readiness After This Session

```
BEFORE THIS SESSION (post L1+L2+U1-U4):
  UAT Ready: 83%
  MVP Ready: 72%
  Complete:  62%

AFTER THIS SESSION (nav + M1 + M2):
  UAT Ready: 91% (+8%)
  MVP Ready: 82% (+10%)
  Complete:  70% (+8%)

AFTER L3 (Stripe multi-tier wiring):
  UAT Ready: 95%
  MVP Ready: 90%
  Complete:  78%

AFTER M3 (full UAT + sign-off):
  UAT Ready: 100%
  MVP Ready: 97%
  Complete:  82%  ← LAUNCH
```

---

## Stripe Price IDs Needed Before L3 (unchanged)

| Tier | Billing | Placeholder |
|------|---------|-------------|
| Builder | Monthly A$25 | `price_builder_monthly` |
| Builder | Annual A$19/mo | `price_builder_annual` |
| Traveller | Monthly A$25 | `price_traveller_monthly` |
| Traveller | Annual A$19/mo | `price_traveller_annual` |
| Vanlifer | Monthly A$45 | `price_vanlifer_monthly` |
| Vanlifer | Annual A$34/mo | `price_vanlifer_annual` |
| Fleet | Monthly A$99 | `price_fleet_monthly` |
| Fleet | Annual A$79/mo | `price_fleet_annual` |

Existing Convoy price IDs remain active for grandfathered subscribers.

---

## Post-Launch Backlog (P-series)

| Sprint | Theme |
|--------|-------|
| P1 | Convoy mode / convoy planning features |
| P2 | Referral system + affiliate codes |
| P3 | Global expansion (US/UK pricing, localisation) |
| P4 | AI depth — trip analysis scoring, predictive alerts |
| P5 | Installer marketplace + verified builds flywheel |

---

*Single source of truth. Previous: project_sprint_master_v3_apr2026.md*
