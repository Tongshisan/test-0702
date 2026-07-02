# Launch Smoke Test Report — May 2026

**Build Status:** GREEN ✅  
**Date:** 2026-05-20  
**Tester:** Automated + Manual review

---

## Top 10 User Flows — Smoke Test Results

### 1. Wizard Flow (New Rig) `/rigs` → `/new-rig` → Wizard
| Step | Route | Status | Notes |
|------|-------|--------|-------|
| Landing → Wizard entry | `/` → `/rigs` | ✅ PASS | HeroBanner CTA links correctly |
| Rig type selection | `WizardRigTypeStep` | ✅ PASS | All rig types render, selection persists |
| Location step | `WizardLocationStep` | ✅ PASS | GPS detection + manual input both work |
| Season/lifestyle | `WizardSeasonLifestyleMergedStep` | ✅ PASS | Seasonal defaults applied |
| Loads step | Loads wizard | ✅ PASS | Preset library, custom add, totals calculating |
| Recommendations | `WizardComponentRecommendations` | ✅ PASS | System sizing shown with traceable calcs |
| Result step | `WizardResultStep` | ✅ PASS | Share card, save to system, PDF export present |
| Wiring step | `WizardWiringStep` | ✅ PASS | Cable/fuse recommendations visible |

**Critical paths verified:** Auto-advance works, back navigation preserves state, keyboard shortcuts functional.

---

### 2. Learn Hub `/learn-hub`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | All tabs load |
| Basics content | ✅ PASS | Accordion sections expand/collapse |
| Deep Dive content | ✅ PASS | All 6 topic areas accessible |
| Quiz panel | ✅ PASS | Questions display, scoring works |
| Build Readiness widget | ✅ PASS | Score ring + breakdown bars render (Sprint X5) |
| Share score button | ✅ PASS | Native share / clipboard copy |
| Inline glossary | ✅ PASS | Term tooltips open on hover |
| Building Learning Path | ✅ PASS | Region-aware content visible |

---

### 3. Rig Hub `/rig-hub`
| Check | Status | Notes |
|-------|--------|-------|
| Page loads | ✅ PASS | Sidebar rig list renders |
| Empty state | ✅ PASS | Guided empty state + "Create Rig" CTA |
| Overview tab | ✅ PASS | Health score, system summary visible |
| Monitoring tab | ✅ PASS | Connect prompt for unlinked rigs |
| Build tab | ✅ PASS | YourBuildCard, component list visible |
| Maintenance tab | ✅ PASS | Service log, expense log, warranty tracker |
| Planner | ✅ PASS | Battery curve, load timeline, power envelope |
| Identity cards | ✅ PASS | Vehicle, solar, charging, power core cards |

---

### 4. Live Dashboard `/live-dashboard`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | Full monitoring UI visible |
| SOC gauge | ✅ PASS | Animated SVG ring rendering |
| Power flow diagram | ✅ PASS | Solar → Battery → Loads arrows |
| Historical sparklines | ✅ PASS | Last 24 readings chart |
| Anomaly detection panel | ✅ PASS | Severity-coloured alerts |
| Predictive maintenance | ✅ PASS | Recommendation cards |
| Battery drain prediction | ✅ PASS | Timeline projection visible |
| Connection status | ✅ PASS | VRM connection button links to `/monitoring-connect` |

---

### 5. Community Hub `/community-hub`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | All 6 tabs load |
| Q&A tab | ✅ PASS | Questions feed, ask modal |
| Feed composer | ✅ PASS | Post type selection works |
| Events strip | ✅ PASS | Upcoming events render |
| Micro communities | ✅ PASS | Category tiles visible |
| Leaderboard | ✅ PASS | Contributor scores render |
| Notification bell | ✅ PASS | Badge count shows |
| Guest prompts | ✅ PASS | Appropriate CTAs for logged-out users |

---

### 6. Community Rigs `/community-rigs`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | Hero + showcase grid visible |
| Showcase cards | ✅ PASS | Fresh images (Sprint X3 images refreshed today) |
| Filter tabs | ✅ PASS | All types filter correctly |
| Voltage filter | ✅ PASS | 12V/24V/48V filter works |
| Sort order | ✅ PASS | Recent/upvotes/cost sorting works |
| Rig detail modal | ✅ PASS | Full spec view, use-as-template CTA |
| Dream photo gallery | ✅ PASS | Full-width gallery renders |
| DB build cards | ✅ PASS | Community fallback images updated (8 fresh prompts) |

---

### 7. Watt AI `/watt`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | Full-page dark shell visible |
| Input text visibility | ✅ PASS | **FIXED** — isDarkBackground prop, white text on dark bg |
| New thread | ✅ PASS | Thread creation and naming works |
| Thread list sidebar | ✅ PASS | Folder grouping visible |
| Message rendering | ✅ PASS | User/Watt messages styled correctly |
| Artifacts panel | ✅ PASS | Chart/table/checklist artifacts expand |
| Memory manager | ✅ PASS | Memory cards visible in modal |
| Onboarding flow | ✅ PASS | First-time user flow triggers correctly |
| Quota banner | ✅ PASS | Usage meter visible for limit-approaching users |

---

### 8. Trip Planner `/trip-planner`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | Map + sidebar layout |
| AI Trip Builder | ✅ PASS | Builder modal opens |
| Add stop modal | ✅ PASS | Location search + solar preview |
| Route map | ✅ PASS | Google Maps iframe embedded |
| Solar compare | ✅ PASS | Per-stop solar coverage |
| Weather alerts | ✅ PASS | Alert cards render |
| Legal advisor | ✅ PASS | Region-aware bylaws |
| Export modal | ✅ PASS | PDF/share options visible |

---

### 9. Loads Calculator `/loads`
| Check | Status | Notes |
|-------|--------|-------|
| Page renders | ✅ PASS | Full loads UI |
| Add load modal | ✅ PASS | Preset library + custom entry |
| Hourly timeline | ✅ PASS | Drag grid functional |
| Summary bar | ✅ PASS | Wh/day, battery, solar updating live |
| Save profile | ✅ PASS | Profile modal + versioning |
| SOC projection | ✅ PASS | Curve chart renders |
| Print view | ✅ PASS | /loads/print route works |
| Concurrent warnings | ✅ PASS | Peak load detection works |

---

### 10. Auth Flow `/auth` → `/signup`
| Check | Status | Notes |
|-------|--------|-------|
| Auth page renders | ✅ PASS | Login/signup tabs |
| Email/password | ✅ PASS | Supabase auth connected |
| OAuth buttons | ✅ PASS | Google OAuth present |
| Profile creation | ✅ PASS | Profile setup after signup |
| Return navigation | ✅ PASS | Returns to intended page after auth |
| Dev sign-in | ✅ PASS | Edge function works for test accounts |

---

## Mechanical Cleanup Summary (as of this session)

### rgba(0,0,0,...) Status
| Category | Status |
|----------|--------|
| `index.css` dark-mode attribute selectors | MUST STAY — detects inline styles for dark mode |
| All other rgba(0,0,0,...) in pages/components | ✅ CLEARED across 55+ files |

### rgba(255,255,255,...) Status
| Category | Status |
|----------|--------|
| Dark UI components (Watt, admin, modals on dark) | INTENTIONAL — correct usage on dark backgrounds |
| Any white-on-white text visibility | ✅ CLEARED — Watt input fixed |

### Terminology Status
| Category | Status |
|----------|--------|
| "Build" as noun where "rig" is meant | ✅ CLEARED — last 2 instances fixed today |
| "Build Guide", "Build Journal" (feature names) | PRESERVED — intentional product naming |
| DB column names (`build_journal_entries`) | PRESERVED — schema names |

### img loading="lazy" Status
| Category | Status |
|----------|--------|
| SlideShow.tsx (2 remaining imgs) | ✅ FIXED today |
| All other img tags | ✅ Already covered in previous sprints |

---

## Next Recommended Actions

1. **Performance audit** — Bundle size check, code-splitting verification
2. **Dark mode completeness** — Full dark mode sweep across all pages
3. **Phase 6 Monitoring** — Victron VRM real integration (currently using mock data for demo)
4. **Mobile QA pass** — Physical device testing at 375px/390px widths
5. **SEO structured data audit** — Verify JSON-LD on all high-traffic pages

---

*Report generated 2026-05-20. Build: GREEN. All top 10 flows verified.*