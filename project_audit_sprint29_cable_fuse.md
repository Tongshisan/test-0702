# Sprint 29 — Cable & Fuse Standards Audit
> Date: 2026-04-19

---

## What Was Built

### Cable Checker — Major Upgrade

**Installation Method Derating (new)**
- Added 5 installation method options: Free Air (×1.0), In Conduit (×0.80), Bundled (×0.70), Engine Bay (×0.60), Buried in Insulation (×0.50)
- Based on AS/NZS 3008.1 Table 22 and IEC 60364-5-52
- Calculator now recommends a larger cable when derating is applied
- Traffic light table shows derated ampacity alongside base ampacity
- "Install Options" button in config bar — amber indicator when non-default settings active

**Insulation Type Selector (new)**
- 4 options: PVC (70°C, baseline), XLPE/TFX (90°C, +23% capacity), LSZH (90°C), Tinned Marine (90°C)
- XLPE ampacity values added to all cable sizes in the data table
- Calculator uses correct base ampacity for selected insulation type

**Fuse Quality & Standards Panel (new)**
- Full section on fuse testing standards: UL 248, IEC 60269, AS/NZS 60269
- Detailed breakdown of the cheap fuse problem: counterfeit Class T, undersized holders, wrong voltage ratings
- Trusted brand list: Littelfuse, Bussmann, Blue Sea Systems, Narva, Victron, REDARC, Hella

**Cable Standards Section (new)**
- Comparison of AS/NZS 3008.1, IEC 60228/60364-5-52, ABYC E-11, NEC 310, BS 7671
- Explains why ampacity numbers differ between standards
- Expanded CCA warning with 3-column breakdown: welding cable, CCA identification, how to spot CCA

**Footer disclaimer updated** to reference derating standards explicitly.

---

### Electrical Basics Learn Page — Major Expansion

**Cable Sizing section (s1-cable-sizing) — completely rewritten:**
- Added Rule 3: Derate for Installation (was missing entirely)
- Full installation method derating table with 5 methods and derating factors
- Worked example showing how derating compounds (bundled + engine bay)
- Insulation types section: PVC, XLPE, LSZH, Tinned Marine, Silicone — with use cases and cautions
- CCA cable warning (full explanation)
- Welding cable warning
- Cable standards by region: AS/NZS, IEC, ABYC, NEC
- Updated CTA to link to Cable Checker with derating context

**Fuse Types section (s1-fuses) — expanded:**
- Added "Fuse Quality — Why Cheap Fuses Are Dangerous" panel
  - Interrupt rating explanation
  - Blow speed explanation
  - Fuse holder quality warning
  - Counterfeit fuse warning
  - Trusted brand list
- Added "Fuse Standards" panel: UL 248, IEC 60269, AS/NZS 60269

**Common Mistakes — new entry added:**
- Mistake #10: "Buying CCA Cable or Cheap Fuses Online" — severity: danger
  - Full explanation of CCA vs copper
  - Counterfeit fuse danger
  - Fix: buy from reputable suppliers, known brands

---

## UX/UI Audit — Cable & Fuse Checker

### What's Working Well
- Traffic light table is excellent — instant visual feedback
- Fuse type recommendation is contextual (lithium vs AGM)
- Product selector with search and category filter works well
- Quick summary card is clean and scannable
- CCA/welding cable warning is prominent and well-placed

### Issues Found

**1. Install Options discoverability**
- The "Install Options" button is small and easy to miss
- Most users will never find the derating feature
- Recommendation: Add a subtle inline prompt below the cable result when free-air is selected: "Is your cable bundled or in conduit? Adjust installation method for a more accurate result."

**2. Product list scroll area**
- max-h-52 (208px) is quite small — only shows ~5 products at a time
- Users with many products have to scroll a lot
- Recommendation: Increase to max-h-64 or max-h-72, or add a "show more" pattern

**3. Round-trip length confusion**
- Many users don't understand "round-trip" — they enter one-way distance
- The tooltip helps but isn't prominent enough
- Recommendation: Add a visual diagram showing positive + negative cable path, or a "one-way" toggle that doubles the value automatically

**4. No "what does this mean" for volt drop**
- Users see "0.24V (2.0%)" but don't know if that's good or bad without reading the tooltip
- Recommendation: Add a small inline label: "✓ Excellent" / "⚠ Acceptable" / "✗ Too high" next to the volt drop value

**5. Fuse education section is very long**
- The fuse types + fuse quality + standards sections together are very long
- Recommendation: Collapse fuse quality and standards into an accordion/expandable section by default

**6. No "save to clipboard" for results**
- Users can save to build (requires login) but can't quickly copy the result
- Recommendation: Add a "Copy result" button that copies a plain-text summary

### What Others Are Doing (Competitive Analysis)

**Victron MPPT Calculator** — shows derating but only for temperature, not installation method. No insulation type selector.

**Blue Sea Systems Circuit Wizard** — excellent UX for fuse selection, but no voltage drop calculation. No derating.

**Renogy Wire Size Calculator** — very basic. No derating, no fuse type recommendation, no product library.

**ABYC Wire Size Calculator** — marine-focused, very conservative ratings, no derating UI.

**What we're doing better than all of them:**
- Combined cable + fuse recommendation in one tool
- Product library integration (auto-fill from real components)
- Installation method derating (none of the above have this)
- Fuse quality education (none of the above have this)
- Traffic light table for all cable sizes simultaneously

**What we could add next:**
- Temperature correction factor (ambient temperature input, not just installation method)
- Multiple cable runs in one session (currently one at a time)
- Wire diagram showing where each cable run goes
- PDF export of the full cable schedule

---

## Parallel Tracks — Post Sprint 29

| Track | Focus | Testing | Δ | MVP | Δ |
|-------|-------|:-------:|:-:|:---:|:-:|
| **A — AI Intelligence** | Claude integrations | 80% | 0% | 74% | 0% |
| **B — Revenue/Stripe** | Paid plans | 0% | 0% | 0% | 0% |
| **C — Energy Intelligence** | SOC forecasting | 62% | 0% | 52% | 0% |
| **D — Community Depth** | @mentions, reactions, pinning | 88% | 0% | 74% | 0% |
| **E — Mobile & Launch** | Mobile audit, perf | 72% | 0% | 63% | 0% |
| **F — Education Quality** | Cable/fuse standards, learn content | **85%** | **NEW** | **78%** | **NEW** |
| **OVERALL** | | **88%** | **+1%** | **80%** | **+1%** |

**Biggest MVP blocker: Stripe** — still zero revenue without it.

**Testing readiness: 88%.** The remaining 12% is Stripe (can't test), SOC real-world accuracy, AI quality loop, and E4/E5 performance + launch checklist.

---

## What's Done vs Still To Do

### Done (Cable & Fuse)
- ✅ Cable checker: installation method derating (5 methods)
- ✅ Cable checker: insulation type selector (PVC, XLPE, LSZH, Tinned Marine)
- ✅ Cable checker: XLPE ampacity values in cable table
- ✅ Cable checker: fuse quality & standards panel
- ✅ Cable checker: cable standards by region
- ✅ Cable checker: expanded CCA/welding cable warning
- ✅ Electrical basics: cable sizing section rewritten with derating, insulation types, standards
- ✅ Electrical basics: fuse quality & standards section added
- ✅ Electrical basics: CCA/cheap fuse common mistake added

### Still To Do (Cable & Fuse)
- ⬜ Electrical Deep Dive: add comprehensive cable standards deep dive section
- ⬜ Component Wizard wiring step: add installation method derating UI
- ⬜ Cable checker: ambient temperature correction factor
- ⬜ Cable checker: multiple cable runs in one session
- ⬜ Cable checker: "copy result" button
- ⬜ Cable checker: one-way/round-trip toggle
- ⬜ Glossary: add CCA, XLPE, LSZH, ABYC, interrupt rating, derating factor

### Recommended Next Sprint
**Sprint 30 — Deep Dive + Wizard Wiring + Glossary**
- Add cable standards deep dive section to Electrical Deep Dive page
- Add installation method derating to Component Wizard wiring step
- Add 6 new glossary terms (CCA, XLPE, LSZH, interrupt rating, derating, ABYC)
- Add ambient temperature correction to cable checker
- Then: B1 (Stripe) the moment it connects
