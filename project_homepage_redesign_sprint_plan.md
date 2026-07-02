# Homepage BI Beast Mode — Sprint Plan

**Status:** Planning Complete | **Target Start:** Sprint H1 (May 2026)  
**Goal:** Transform `/` from a stacked-card dashboard into an interconnected command center — the Bloomberg terminal of off-grid power.  
**Design Philosophy:** Every pixel answers "what do I need to know right now?" before the user asks.

---

## Strategic Decisions (Locked)

### 1. Watt IS the Search Interface
- **SmartSearch** stays as an A/B experiment (see Phase 5) but Watt is the primary ask-anything interface
- Floating action bar leads with **Ask Watt**, not "Search"
- Watt handles: build questions, navigation, content discovery, system analysis
- SmartSearch handles: structured content retrieval (learn pages, guides, glossary) with instant local results
- Measure for 30 days, then sunset the weaker performer

### 2. Floating Actions: Watt + Load Scheduler + Quick Add
- Primary: **Ask Watt** — AI assistant (always visible)
- Secondary: **Load Scheduler** — opens `/loads` pre-filled with current rig
- Tertiary: **Log Check-In** — one-tap SOC entry
- Quaternary: **Plan Trip** — shortcut to trip planner
- No generic "search" button — Watt subsumes that role

### 3. Layout: Bento Grid, Not Vertical Stack
- 12-column CSS Grid with variable-height widgets
- Information density: high (BI dashboard feel, not blog feel)
- Reduced chrome: no outer borders on widgets, subtle background differentiation only
- Staggered entrance animations on load

---

## Current State Audit

### What's Working (Preserve)
| Component | Quality | Notes |
|---|---|---|
| `useRigBriefing` | A+ | Single source of truth, real Supabase data |
| `MorningBriefingInline` | A | AI-generated daily summary, good copy |
| `SolarForecastWidget` | A | Hourly bars + 7-day strip, MPPT clipping detection |
| `SocTrajectoryChart` | B+ | Forward-looking SOC prediction |
| `SocRing` | B | Clean SVG ring, but too small at 88px |
| `QuickTools` | B- | 5-icon grid, functional but generic |
| `RigSelector` | B | Dropdown works, needs visual weight |
| `AnomalyStrip` | A | Critical/warning alerts with learn links |
| `StatTile` | B+ | Clean micro-card, needs trend indicators |
| `TripCard` | B | Shows upcoming trips with urgency coloring |
| `CompanionHome` | B+ | Well-structured, wrong layout pattern |

### What's Broken or Missing
| Issue | Impact | Sprint |
|---|---|---|
| Vertical stack layout (space-y-4) | Feels like a blog, not a dashboard | H1 |
| No KPI ribbon at top | No at-a-glance summary | H1 |
| No energy flow diagram | Users can't intuit system state | H2 |
| No unified charging strategy widget | Alternator/shore invisible | H2 |
| No weather widget | Weather data buried in solar forecast | H2 |
| No community for logged-in users | Community completely hidden | H4 |
| No NextBestAction hero card | NBA buried in small strip | H3 |
| No rig identity card | Rig feels like data, not a character | H1 |
| No predicted SOC trajectory mini | Forward intelligence missing | H3 |
| No "discover" section below dashboard | Logged-in users miss new features | H4 |
| No quick action dock | Common actions buried in menus | H4 |
| SmartSearch not on homepage | Best search UX is invisible | H5 |
| No multi-rig summary view | Multi-rig owners see one at a time | H3 |
| No offline state indication | Users don't know data is stale | H3 |
| No urgency mode (SOC < 30%) | Low battery is just another number | H3 |
| No trend indicators (+/- vs yesterday) | Raw numbers lack context | H3 |

---

## Phase H1: Layout Foundation + KPI Ribbon (Week 1)

**Goal:** Establish the bento grid architecture and the at-a-glance summary strip.

### H1.1 — BentoGrid Layout System
**New File:** `src/pages/home/components/BentoGrid.tsx`  
**Modify:** `src/pages/home/components/CompanionHome.tsx` (replace container)

**Design Spec:**
- Container: `max-w-[1440px] mx-auto px-6 py-6`
- Grid: `grid grid-cols-12 gap-4`
- Widget size classes:
  - `widget-sm`: `col-span-12 lg:col-span-3` (stat tiles, lists, mini cards)
  - `widget-md`: `col-span-12 lg:col-span-4` or `col-span-12 lg:col-span-6` (charts, medium cards)
  - `widget-lg`: `col-span-12 lg:col-span-8` or `col-span-12 lg:col-span-9` (big charts, wide diagrams)
  - `widget-full`: `col-span-12` (ribbon, tables, full-width CTAs)
- Widget base style: `rounded-2xl` with no outer border, subtle background differentiation
- Widget header: `text-[10px] uppercase tracking-wider font-bold text-white/40` — tiny, unobtrusive
- Widget padding: `p-4`
- Hover: `translateY(-2px)` with subtle shadow increase
- Entrance: staggered fade-in, 50ms per widget

**Effort:** 1 day  
**Blocked by:** None

---

### H1.2 — KpiRibbon Component
**New File:** `src/pages/home/components/KpiRibbon.tsx`

**Design Spec:**
- Height: `52px`
- Background: `rgba(255,255,255,0.03)` with `border-bottom: 1px solid rgba(255,255,255,0.06)`
- Horizontal scroll on mobile, flex row on desktop
- 8 KPIs, each: tiny label + bold number + micro trend
- Click any KPI → smooth-scrolls to its detailed widget below (anchor links)

**KPIs (left to right):**
1. **SOC** — `84%` with mini 24h sparkline (green/orange/red)
2. **Solar Today** — `2.4 kWh / 3.1 kWh target` with thin yield bar
3. **Load** — `1.8 kWh today` vs yesterday `+12%` (trend arrow)
4. **Autonomy** — `2.3 days` at current draw
5. **Health Score** — `87%` with trend arrow
6. **Next Trip** — `Kakadu` in `4 days` with viability dot (green=good, orange=marginal, red=risky)
7. **Active Alerts** — `2` (red badge if >0, green check if 0)
8. **Community** — `3 new replies` to your posts

**Data Sources:**
- SOC: `latestSoc` from `useRigBriefing`
- Solar: `solarToday.totalWh` vs typical daily target (computed from panelW + location PSH)
- Load: `dailyLoadWh` from briefing, trend from `soc_history` or `usage_events`
- Autonomy: `autonomyDays` from briefing
- Health: `useHealthScoreHistory` → latest score
- Next Trip: `upcomingTrips[0]` from briefing
- Alerts: `monitoringAnomalies` length + `maintenanceReminders` count
- Community: `useForumReplies` or `useCommunityNotifications` (new hook needed)

**New Hook:** `useHomeCommunityPulse` — queries `community_notifications` for reply counts  
**Effort:** 1.5 days  
**Blocked by:** None

---

### H1.3 — RigIdentityCard (Top-Left Anchor)
**New File:** `src/pages/home/components/RigIdentityCard.tsx`

**Design Spec:**
- Size: `widget-sm` (3 cols on desktop, full on mobile)
- Content:
  - Rig photo (from `useRigAvatar` or type-specific icon) at top
  - Rig name: large, bold
  - Type badge: "Van · 12V · 200Ah LiFePO4" — compact metadata pill
  - Status dot: green "Healthy", orange "Needs attention", red "Action required"
  - Health score ring (small, 40px) beside status
  - Quick actions row: "Check in", "View full rig", "Share build"
- Multi-rig: show as carousel dots or tabs, not dropdown
- Hover: expand to show last check-in time, days since creation

**Data:** `rig` from `useRigBriefing` + `useRigAvatar` + `useHealthScoreHistory`

**Effort:** 1 day  
**Blocked by:** H1.1 (needs grid container)

---

### H1.4 — Refactor CompanionHome into BentoGrid
**Modify:** `src/pages/home/components/CompanionHome.tsx`

**Changes:**
- Replace `max-w-4xl mx-auto px-4 md:px-6 py-6 space-y-4` with `BentoGrid`
- Position existing widgets into grid slots:
  - `MorningBriefingInline` → `widget-full` (top, spans all 12 cols)
  - Power Status (SOC ring + stat tiles) → `widget-lg` (8 cols)
  - `RigIdentityCard` → `widget-sm` (4 cols, beside power status)
  - Solar Forecast → `widget-lg` (8 cols)
  - SOC Trajectory → `widget-md` (4 cols, beside solar or below)
  - Anomaly Strip → `widget-full` (when alerts exist)
  - Upcoming Trips → `widget-md` (4 cols)
  - Maintenance → `widget-md` (4 cols)
  - Today's Focus → `widget-md` (4 cols)
  - Quick Tools → `widget-full` (bottom strip)
  - Trip Planner CTA → `widget-full` (when no trips)

**Effort:** 0.5 day  
**Blocked by:** H1.1, H1.3

---

**Phase H1 Exit Criteria:**
- [ ] Bento grid renders correctly at all breakpoints
- [ ] KPI ribbon shows 8 metrics with real data
- [ ] RigIdentityCard displays rig photo, name, status, health ring
- [ ] All existing widgets reflowed into grid without data loss
- [ ] Clicking KPI scrolls to relevant widget
- [ ] Staggered entrance animation works
- [ ] Mobile: grid collapses to single column, KPI ribbon becomes horizontal scroll

---

## Phase H2: The Centerpiece + Core Widgets (Week 2)

**Goal:** Build the visual system state diagram and unify charging info.

### H2.1 — EnergyFlowDiagram
**New File:** `src/pages/home/components/EnergyFlowDiagram.tsx`

**Design Spec:**
- Size: `widget-lg` (8-9 cols on desktop)
- Visual: Simple left-to-right energy flow
  - **Solar Panels** → **MPPT** → **Battery** → **Inverter** → **AC Loads**
  - Parallel: **Battery** → **DC Loads**
  - Alternate input: **Alternator/Shore** → **Battery** (when active)
- Each node: rounded rectangle with icon + live number
  - Solar node: `340W in` with sun icon
  - MPPT node: status badge (charging / idle / fault)
  - Battery node: `84% SOC, 12.8V, +12A charging`
  - Inverter node: on/off with load watts
  - Loads: total draw `−180W out`
- Animated flow lines: subtle particle animation along arrows (CSS or SVG)
- Color coding:
  - Green flow: surplus (charging, solar > loads)
  - Orange flow: balanced (solar ≈ loads)
  - Red flow: draining (loads > all sources)
- Legend: tiny color key at bottom right

**States:**
- No monitoring: "Last known" state with timestamp + "Connect monitoring" CTA
- No solar: Dim solar node, "Add panels to see solar data"
- No battery: "Set up your battery" placeholder with link to `/rigs`
- Night time: Solar node dimmed, alternator/shore highlighted if active

**Data Sources:**
- Live: `useLiveMonitoring` (Victron VRM, Renogy ONE)
- Fallback: `monitoring_readings` latest row
- Fallback 2: `soc_history` latest check-in
- Static: `rig.existingComponents` for component presence

**New Hook:** `useEnergyFlowState` — normalizes live + manual + static data into a unified flow state object

**Effort:** 2 days (SVG animation is the heavy lift)  
**Blocked by:** H1.1

---

### H2.2 — ChargingStrategyWidget (Unified)
**New File:** `src/pages/home/components/ChargingStrategyWidget.tsx`

**Design Spec:**
- Size: `widget-md` (4-6 cols)
- Title: "Today's Charging Plan"
- Content:
  - **Solar**: `2.4 kWh expected` (from forecast) with sun icon + mini bar
  - **Alternator**: `~0.8 kWh` estimated (if DC-DC present + drive planned)
  - **Shore**: `Available at campsite` (if inverter-charger present + campsite in trip)
  - **Total expected**: `3.2 kWh` (sum of above)
  - **Daily load**: `1.8 kWh` (from briefing)
  - **Net**: `+1.4 kWh surplus` (green) or `−0.6 kWh shortfall` (orange)
  - **Recommendation**: "You're in surplus — good to run the induction cooktop tonight" or "Shortfall expected — conserve or find shore power"

**Drive detection logic:**
- If user has DC-DC charger AND upcoming trip starts today → estimate alternator charge
- Simple heuristic: `hours_driving * alternator_amps * voltage * 0.7` (70% efficiency)
- Show as "estimated" with dashed border style

**Data:** `useRigBriefing` + `useLiveMonitoring` + `upcomingTrips`

**Effort:** 1 day  
**Blocked by:** None (uses existing hooks)

---

### H2.3 — WeatherWidget (Standalone)
**New File:** `src/pages/home/components/WeatherWidget.tsx`

**Design Spec:**
- Size: `widget-sm` (3-4 cols)
- Content:
  - Current temp (large), condition icon, wind speed
  - Hourly forecast strip: next 6 hours as tiny temp + icon row
  - Solar impact indicator: "Clouds building at 2pm — expect 40% drop in output"
  - Source: Open-Meteo API (already used in `useRigBriefing`)

**Interconnection:**
- Click → expands to show "How this affects your system"
  - "Wind 25km/h — good for ventilation, neutral for solar"
  - "Storm warning — consider securing portable panels"
  - "UV index high — panels at peak efficiency"

**Data:** Open-Meteo (already fetching in `useRigBriefing` — extract to shared)

**Effort:** 0.75 day  
**Blocked by:** None

---

### H2.4 — NextBestActionCard (Hero Size)
**New File:** `src/pages/home/components/NextBestActionCard.tsx`

**Design Spec:**
- Size: `widget-md` (4-6 cols, tall)
- This is NOT the strip — it's a prominent card
- Content:
  - Bold headline: "Your battery will reach 50% by 8pm at current loads"
  - Context paragraph: 1-2 sentences explaining why
  - Action button: primary CTA based on action type
    - "Reduce loads" → `/loads`
    - "Plan charging" → `/trip-planner`
    - "Check MPPT cable" → `/troubleshooting`
    - "Trip looks good" → `/trip-planner` (celebratory)
  - Secondary link: "Ask Watt about this" → opens Watt with pre-filled question
  - Urgency border: red for critical, orange for warning, green for positive

**Powered by:** `useNextBestAction` (already exists)

**Data:** `useNextBestAction` + `useRigBriefing`

**Effort:** 0.75 day  
**Blocked by:** None

---

**Phase H2 Exit Criteria:**
- [ ] EnergyFlowDiagram renders with animated flow lines
- [ ] Diagram shows correct state for: charging, balanced, draining, night
- [ ] ChargingStrategyWidget shows all 3 charge sources with net calculation
- [ ] WeatherWidget shows current + hourly + solar impact
- [ ] NextBestActionCard shows hero-sized action with pre-filled Watt link
- [ ] All widgets use real data with graceful fallbacks
- [ ] Multi-rig: energy flow adapts to selected rig

---

## Phase H3: Intelligence Layer (Week 3)

**Goal:** Add predictive intelligence, trend indicators, and edge case handling.

### H3.1 — PredictedSocTrajectory (Mini Widget)
**New File:** `src/pages/home/components/PredictedSocTrajectory.tsx`

**Design Spec:**
- Size: `widget-md` (4-6 cols)
- Small sparkline chart showing predicted SOC over next 24 hours
- Horizontal axis: time (now → +24h)
- Vertical axis: SOC % (0-100)
- Danger line at 50% (dashed orange)
- Critical line at 20% (dashed red)
- Prediction based on:
  - Current SOC
  - Solar forecast (next 24h)
  - Typical daily load (from load profile)
  - No solar at night → steady drain
- Label below: "At current rates, you'll hit 50% at 9:42pm"
- If prediction stays above 70% all day: green "All good" badge

**Algorithm:**
```
for each hour in next 24:
  solarWh = forecast[hour].expectedWh
  loadWh = dailyLoadWh / 24
  netWh = solarWh - loadWh
  socDelta = netWh / batteryWh * 100
  predictedSoc += socDelta
  clamp(predictedSoc, 0, 100)
```

**Data:** `useRigBriefing` (solar forecast + load data)

**Effort:** 1.5 days  
**Blocked by:** H2 (needs solar forecast data)

---

### H3.2 — Trend Indicators on All Stats
**Modify:** `src/pages/home/components/StatTile.tsx`

**Design Spec:**
- Add `trend` prop to StatTile: `{ value: number, direction: 'up' | 'down' | 'flat', label: string }`
- Display as micro row below value:
  - Up arrow + green: `+15% vs yesterday`
  - Down arrow + orange: `−8% vs your 7-day avg`
  - Flat dash + gray: `stable for 14 days`
- For SOC: trend from last 7 check-ins
- For solar: trend from yesterday's yield
- For load: trend from 7-day average
- For health: `stable` / `improving` / `declining` based on history slope

**New Hook:** `useTrendData(systemId, metric)` — queries `soc_history`, `solar_performance_logs`, `usage_events` for trend comparison

**Effort:** 1 day  
**Blocked by:** None

---

### H3.3 — Multi-Rig Summary Strip
**New File:** `src/pages/home/components/MultiRigSummary.tsx`

**Design Spec:**
- Size: `widget-full` (12 cols, only when `allRigs.length > 1`)
- Horizontal strip showing all rigs as mini cards
- Each mini card:
  - Type icon + rig name (truncated)
  - SOC% with color dot
  - Status: "Healthy" / "Needs attention" / "On trip"
  - Click → switches active rig
- Active rig gets highlighted border
- "+ Add rig" button at end

**Data:** `allRigs` from `useRigBriefing` + `useLiveRigStats` for each rig

**Effort:** 0.75 day  
**Blocked by:** H1.1

---

### H3.4 — Offline State + Data Freshness Indicator
**Modify:** `src/pages/home/components/KpiRibbon.tsx` + all widgets

**Design Spec:**
- When `isMonitoringConnected === false` AND last reading > 30 min old:
  - KPI ribbon shows "Last updated 2h ago" with amber dot
  - All live widgets get subtle "stale" treatment: reduced opacity on numbers, timestamp in header
  - Hover on stale widget → tooltip: "Connect monitoring for live data"
- When `isMonitoringConnected === true`:
  - Green pulse dot on KPI ribbon
  - Widget headers show "Live · 14:32"

**Effort:** 0.5 day  
**Blocked by:** H1.2

---

### H3.5 — Urgency Mode (SOC < 30%)
**Modify:** `src/pages/home/components/CompanionHome.tsx` + `KpiRibbon`

**Design Spec:**
- When `latestSoc < 30`:
  - KPI ribbon background shifts to `rgba(239,68,68,0.06)`
  - SOC KPI flashes gently (not aggressively)
  - Dashboard adds `UrgencyBanner` at top:
    - "Battery at 24% — action recommended"
    - Actions: "Load Shedding" → `/loads`, "Find Shore Power" → `/campsites`, "Ask Watt" → pre-filled
  - EnergyFlowDiagram turns red-tinted
  - NextBestAction forces load-shedding recommendation
  - All non-essential widgets (community, trips) collapse to make room

**Effort:** 0.75 day  
**Blocked by:** H1.2, H2.1

---

**Phase H3 Exit Criteria:**
- [ ] Predicted SOC trajectory shows 24h forecast with danger/critical lines
- [ ] Stat tiles show trend indicators (vs yesterday, vs 7-day avg)
- [ ] Multi-rig summary visible when user has 2+ rigs
- [ ] Offline state shows "Last updated X ago" with amber treatment
- [ ] Urgency mode triggers at SOC < 30% with red KPI ribbon
- [ ] Urgency mode suggests load shedding, shore power, or Watt help

---

## Phase H4: Connection Layer (Week 4)

**Goal:** Reconnect logged-in users to community, discovery, and quick actions.

### H4.1 — CommunityPulseLoggedIn
**New File:** `src/pages/home/components/CommunityPulseLoggedIn.tsx`

**Design Spec:**
- Size: `widget-sm` (3-4 cols)
- Content:
  - "3 replies to your question about MPPT sizing" (link to question)
  - "Dave M. shared a build similar to yours — check it out" (link to build)
  - "Weekly digest: 12 new builds from AU builders" (link to community feed)
  - "Your streak: 5 days of check-ins" (link to profile)
  - Each item is a compact row with icon + text + arrow

**Data:**
- Replies: `community_notifications` where type = 'reply'
- Similar builds: `BuildersLikeYou` component logic
- Weekly digest: `community_stats` edge function
- Streak: `user_streaks` table

**New Hook:** `useHomeCommunityUpdates` — single query combining notifications + streak + digest

**Effort:** 1 day  
**Blocked by:** None

---

### H4.2 — Discover Section (Below Dashboard)
**New File:** `src/pages/home/components/DiscoverSection.tsx`

**Design Spec:**
- Positioned below the bento grid (not part of grid — full width section)
- Title: "Discover" with "Personalized for you" subtitle
- Horizontal scroll cards:
  - "New: AI Trip Builder" — if user hasn't tried it
  - "New: Wire Guide" — if user hasn't visited `/wire-guide`
  - "You haven't added loads yet" — if `loadsCount === 0`
  - "Connect monitoring for live data" — if no monitoring connected
  - "Try the Load Shedding Advisor" — if user has high-load days
  - "Community highlight: [featured build]"
- Each card: icon + title + one-line description + action button
- Cards filtered by `useUserStage` + feature flags
- Max 4 cards, most relevant first

**Data:** `useUserStage` + `useFeatureAccess` + `useRecentTools`

**Effort:** 1 day  
**Blocked by:** None

---

### H4.3 — Quick Action Dock (Floating)
**New File:** `src/pages/home/components/QuickActionDock.tsx`

**Design Spec:**
- Position: bottom of screen, above footer on desktop; fixed bottom bar on mobile
- 4 actions in a rounded pill container:
  1. **Ask Watt** — robot icon, primary color, largest
  2. **Load Scheduler** — plug icon, opens `/loads`
  3. **Log Check-In** — battery icon, opens check-in modal
  4. **Plan Trip** — map icon, opens `/trip-planner`
- Desktop: flex row, centered, `gap-2`, `rounded-2xl`, `px-4 py-3`
- Mobile: fixed `bottom-0 left-0 right-0`, `px-4 py-3`, `safe-area-inset-bottom`
- Hover on desktop: subtle lift + glow
- Active state: pressed scale
- Keyboard shortcut: `Cmd+K` opens Watt (already wired), `Cmd+L` opens loads, `Cmd+C` check-in

**Integration with Watt:**
- "Ask Watt" button uses `useWatt().openWatt()`
- If Watt is already open, button pulses gently

**Effort:** 0.75 day  
**Blocked by:** None

---

### H4.4 — Notification Feed Mini-Widget
**New File:** `src/pages/home/components/NotificationFeedMini.tsx`

**Design Spec:**
- Size: `widget-sm` (3-4 cols)
- Shows last 3 notifications:
  - Community replies
  - Trip reminders
  - Maintenance due
  - SOC alerts (if monitoring connected)
  - New feature announcements
- Each: icon + one-line text + time ago
- "View all" → `/notifications`
- Empty state: "All caught up" with checkmark icon

**Data:** `useUnifiedNotifications` (already exists) or `useCommunityNotifications`

**Effort:** 0.5 day  
**Blocked by:** None

---

**Phase H4 Exit Criteria:**
- [ ] CommunityPulseLoggedIn shows replies, similar builds, digest, streak
- [ ] DiscoverSection appears below grid with 4 personalized cards
- [ ] QuickActionDock renders with 4 actions (Watt, Loads, Check-in, Trips)
- [ ] NotificationFeedMini shows last 3 notifications with timestamps
- [ ] All components work on mobile (dock becomes fixed bottom bar)
- [ ] Keyboard shortcuts work for dock actions

---

## Phase H5: Search Strategy — Watt vs SmartSearch Experiment (Week 5)

**Goal:** Run a structured comparison between Watt as universal search vs SmartSearch as content search. Measure for 30 days. Sunset the weaker performer.

### H5.1 — Watt Search Mode (Enhancement)
**Modify:** `src/components/feature/WattPanel.tsx` (or `WattShell.tsx` / `WattComposerV2.tsx` — whichever is current)

**Enhancement:**
- Add a "search" intent detection to Watt's input parser
- When user asks a lookup-style question ("what's MPPT?", "how do I size a battery?", "guide to wiring"), Watt:
  1. First queries `smart-search` edge function for instant local results
  2. If local results found → presents them as cards WITH AI summary
  3. If no local results → falls back to full Claude reasoning
- This makes Watt a superset of SmartSearch — it can do everything SmartSearch does PLUS reasoning

**Implementation:**
- New helper: `wattSearchRouter(query)` — detects if query is lookup vs reasoning
  - Lookup keywords: "what is", "how to", "guide", "explain", "vs", "compare", "size", "calculate"
  - Reasoning keywords: "should I", "will my", "recommend", "why", "what if"
  - Ambiguous: route through both, present local results first, then AI expansion

**Effort:** 1 day  
**Blocked by:** None

---

### H5.2 — SmartSearch A/B Test Integration
**Modify:** `src/pages/home/components/SmartSearch.tsx` + `src/pages/home/page.tsx`

**Experiment Design:**
- **Control (50%):** Homepage shows floating "Ask Watt" button only. No SmartSearch.
- **Treatment (50%):** Homepage shows SmartSearch bar at top of dashboard (compact mode) + floating Watt button.
- Track for 30 days:
  - Search engagement rate (searches per session)
  - Search satisfaction (click-through rate on results)
  - Watt usage (questions asked via Watt button)
  - Conversion: search → tool usage (did they open a calculator after searching?)
  - Search abandonment (typed but didn't submit)
- Decision rule: If Treatment doesn't show +20% engagement over Control, sunset SmartSearch and make Watt the sole search interface.

**Implementation:**
- Add `useSearchExperiment()` hook that assigns bucket via `localStorage` (sticky per user)
- Control: render `QuickActionDock` with Watt only
- Treatment: render `SmartSearch compact` at top of bento grid + `QuickActionDock`
- Analytics: track `search_experiment_bucket`, `search_used`, `watt_used`, `search_result_clicked`

**Effort:** 0.75 day  
**Blocked by:** H4.3

---

### H5.3 — Command Palette Enhancement (Cmd+K)
**Modify:** `src/components/feature/CommandPalette.tsx`

**Enhancement:**
- Command palette already exists — extend it to:
  - Search rig data ("my battery", "last check-in", "trip to Kakadu")
  - Search community ("Dave's build", "MPPT question")
  - Search learn content ("voltage drop", "LiFePO4 charging")
  - Quick actions ("log check-in", "open loads", "plan trip")
  - Rig switching ("switch to The Troopy")
- When user types, show:
  - Section 1: Quick Actions (matching commands)
  - Section 2: Your Rig (matching rig data)
  - Section 3: Content (matching learn/community)
  - Section 4: Ask Watt ("Ask Watt about [query]")
- This makes Cmd+K the power-user shortcut that subsumes both search paradigms

**Effort:** 1 day  
**Blocked by:** None

---

**Phase H5 Exit Criteria:**
- [ ] Watt can route lookup queries through SmartSearch edge function
- [ ] 50/50 A/B test running with analytics tracking
- [ ] Command palette searches rig data, content, and community
- [ ] Daily analytics dashboard shows search engagement by bucket
- [ ] Decision criteria documented (sunset if <20% improvement)

---

## Phase H6: Visual Polish + Edge Cases (Week 6)

**Goal:** Standardize colors, handle edge cases, add micro-interactions.

### H6.1 — Visual Chrome Reduction
**Modify:** All widget components in `src/pages/home/components/`

**Changes:**
- Remove `borderColor: "rgba(255,255,255,0.08)"` from all widget outer containers
- Use background color differentiation instead:
  - `background: "rgba(255,255,255,0.03)"` for standard widgets
  - `background: "rgba(255,255,255,0.05)"` for highlighted widgets (NBA, alerts)
  - `background: "rgba(255,255,255,0.02)"` for passive widgets (weather, community)
- Standardize widget headers:
  - `text-[10px] uppercase tracking-wider font-bold`
  - Color: `text-white/40` for standard, `text-white/60` for highlighted
- Standardize spacing:
  - Gap between widgets: `gap-4` (16px)
  - Padding inside widgets: `p-4` (16px)
  - Section gap (ribbon to grid): `mb-4`
- Reserve borders ONLY for:
  - Alerts (red/orange border)
  - Interactive elements on hover
  - Urgency mode

**Effort:** 0.75 day  
**Blocked by:** All prior phases

---

### H6.2 — No-Solar User Adaptation
**Modify:** `src/pages/home/components/CompanionHome.tsx`

**Changes:**
- When `panelWatts === 0`:
  - SolarForecastWidget → show compact "Add Solar" placeholder (not full chart)
  - EnergyFlowDiagram → solar node dimmed, alternator/shore emphasized
  - ChargingStrategyWidget → focus on alternator + shore, hide solar row
  - WeatherWidget → keep but remove "solar impact" line, show "general camping weather"
  - PredictedSocTrajectory → show drain-only prediction (no solar recovery)
  - DiscoverSection → prioritize "Add solar panels" card

**Effort:** 0.5 day  
**Blocked by:** H2, H3

---

### H6.3 — No-Battery User Adaptation
**Modify:** `src/pages/home/components/CompanionHome.tsx`

**Changes:**
- When `batteryAh === 0`:
  - SOC ring → "Set up battery" CTA with battery icon
  - StatTile for battery → "No battery configured" with link to `/rigs`
  - EnergyFlowDiagram → battery node is "Add battery" placeholder
  - Autonomy stat → hidden
  - SOC Trajectory → hidden
  - ChargingStrategy → show charge sources but no net (can't store)
  - DiscoverSection → prioritize "Configure your battery" card

**Effort:** 0.5 day  
**Blocked by:** H2, H3

---

### H6.4 — Animation & Micro-Interactions
**Modify:** `src/pages/home/components/BentoGrid.tsx` + all widgets

**Add:**
- **Staggered entrance:** `motion.div` or CSS animation with `animation-delay` based on widget index
  - Duration: 400ms, ease: `cubic-bezier(0.22, 1, 0.36, 1)` (Porsche ease)
  - Transform: `translateY(12px) → translateY(0)` + `opacity: 0 → 1`
  - Stagger: 50ms per widget
- **Number counting:** Stat tiles count up from 0 on first view (use `useCountUp` hook — already exists)
- **Live pulse:** "Live" indicator uses slow 3s pulse (not fast 1s blink)
- **Data refresh flash:** When new data arrives, changed values get brief background highlight (200ms)
  - Use a `usePrevious` hook to detect value changes
  - Apply `animation: flashHighlight 200ms ease-out`
- **Hover lift:** Widgets lift 2px on hover with `transition: transform 150ms ease, box-shadow 150ms ease`

**Effort:** 1 day  
**Blocked by:** All prior phases

---

### H6.5 — Guest-to-Logged-In Continuity
**Modify:** `src/pages/home/page.tsx`

**Changes:**
- When guest signs up and gets redirected to `/`:
  - Show a one-time "Welcome to your dashboard" overlay (dismissible)
  - Overlay shows: "This is your command center. Here's what's connected to everything."
  - 3 highlighted spots: "Your rig lives here", "Watt answers anything", "Community is one tap away"
  - Dismiss → sets `localStorage["offgrid_dashboard_intro_seen"] = "1"`
- Below the dashboard grid (for all logged-in users), render a slim "Discover" strip:
  - "Explore: Learn · Community · Tools · Trips" — horizontal link strip
  - This bridges the marketing promise to the technical reality

**Effort:** 0.75 day  
**Blocked by:** H4.2

---

**Phase H6 Exit Criteria:**
- [ ] All widgets use consistent background differentiation, no outer borders
- [ ] No-solar users see adapted dashboard (alternator/shore focused)
- [ ] No-battery users see setup CTAs instead of empty stats
- [ ] Staggered entrance animation works across all widgets
- [ ] Number counting on stat tiles
- [ ] Data refresh flash on changed values
- [ ] Guest-to-logged-in overlay shows once, then discover strip persists

---

## Phase H7: Performance + Mobile Optimization (Week 7)

**Goal:** Ensure the BI dashboard is smooth at 60fps on mid-tier mobile devices.

### H7.1 — Lazy Load Below-Fold Widgets
**Modify:** `src/pages/home/components/CompanionHome.tsx`

**Changes:**
- Use `IntersectionObserver` to lazy-load widgets below the first viewport
- Wrap bottom widgets in `LazyWidget` wrapper:
  ```tsx
  <LazyWidget>
    <DiscoverSection />
  </LazyWidget>
  ```
- Preload: KPI ribbon + top row (RigIdentity + PowerStatus + NBA) = immediate
- Lazy: SOC Trajectory, Trips, Maintenance, Discover, Community, Dock

**Effort:** 0.5 day  
**Blocked by:** All prior phases

---

### H7.2 — Mobile Bottom Sheet for Widgets
**New File:** `src/components/feature/WidgetBottomSheet.tsx`

**Design Spec:**
- On mobile (< 768px), tapping a widget opens a bottom sheet with full detail
- KPI ribbon → tap SOC → bottom sheet with full SOC history chart
- Power status → tap any stat → bottom sheet with trend graph
- Solar forecast → already large, keep as-is
- Weather → tap → expanded hourly + 7-day detail
- This prevents the dashboard from becoming an infinite vertical scroll on mobile

**Effort:** 1 day  
**Blocked by:** All prior phases

---

### H7.3 — Bundle Audit
**Task:** Run bundle analysis on homepage chunk

**Check:**
- `CompanionHome` chunk size < 150KB gzipped
- Lazy loading of heavy chart libraries (if any new ones added)
- No duplicate imports of `useRigBriefing` (singleton pattern)
- `recharts` or `chart.js` not bundled unless necessary (use existing SVG charts)

**Effort:** 0.25 day  
**Blocked by:** All prior phases

---

**Phase H7 Exit Criteria:**
- [ ] Below-fold widgets lazy-load on scroll
- [ ] Mobile widgets open bottom sheets for detail
- [ ] Homepage chunk < 150KB gzipped
- [ ] 60fps scroll on mid-tier Android device
- [ ] No layout shift on widget load (reserve space with skeleton)

---

## Component Inventory (New Files)

| File | Phase | Description |
|---|---|---|
| `BentoGrid.tsx` | H1.1 | 12-column grid container with widget size classes |
| `KpiRibbon.tsx` | H1.2 | 8-metric horizontal summary strip |
| `RigIdentityCard.tsx` | H1.3 | Rig photo, name, status, health ring |
| `EnergyFlowDiagram.tsx` | H2.1 | Visual system energy flow with animated arrows |
| `ChargingStrategyWidget.tsx` | H2.2 | Unified solar + alternator + shore charge plan |
| `WeatherWidget.tsx` | H2.3 | Standalone weather + solar impact |
| `NextBestActionCard.tsx` | H2.4 | Hero-sized action card (not strip) |
| `PredictedSocTrajectory.tsx` | H3.1 | 24h SOC prediction sparkline |
| `MultiRigSummary.tsx` | H3.3 | Horizontal strip of all rigs |
| `UrgencyBanner.tsx` | H3.5 | Low battery alert banner |
| `CommunityPulseLoggedIn.tsx` | H4.1 | Community updates for logged-in users |
| `DiscoverSection.tsx` | H4.2 | Personalized feature discovery cards |
| `QuickActionDock.tsx` | H4.3 | Floating action bar (Watt, Loads, Check-in, Trips) |
| `NotificationFeedMini.tsx` | H4.4 | Last 3 notifications widget |
| `WidgetBottomSheet.tsx` | H7.2 | Mobile detail bottom sheet |
| `LazyWidget.tsx` | H7.1 | IntersectionObserver lazy wrapper |

## Hook Inventory (New Hooks)

| Hook | Phase | Description |
|---|---|---|
| `useEnergyFlowState` | H2.1 | Normalizes live + manual + static into flow state |
| `useTrendData` | H3.2 | Queries history tables for trend comparison |
| `useHomeCommunityPulse` | H1.2 | Community notification counts for KPI ribbon |
| `useHomeCommunityUpdates` | H4.1 | Replies + similar builds + digest + streak |
| `useSearchExperiment` | H5.2 | A/B bucket assignment for search experiment |
| `usePrevious` | H6.4 | Tracks previous value for change detection |

## Modified Files

| File | Phase | Changes |
|---|---|---|
| `CompanionHome.tsx` | H1.4, H3.5, H6.2, H6.3, H7.1 | Bento grid container, urgency mode, no-solar/no-battery adaptation, lazy loading |
| `StatTile.tsx` | H3.2 | Add trend prop with up/down/flat indicator |
| `MorningBriefingInline.tsx` | H2.4 | May shrink or move — NBA card takes hero spot |
| `SmartSearch.tsx` | H5.2 | A/B test integration, may sunset later |
| `page.tsx` | H6.5 | Guest-to-logged-in overlay, discover strip |
| `CommandPalette.tsx` | H5.3 | Add rig data, community, content search |
| `WattPanel.tsx` | H5.1 | Add search intent routing through smart-search edge function |
| `FloatingWattButton.tsx` | H4.3 | May be replaced by QuickActionDock or coexist |

---

## Search Strategy: Watt vs SmartSearch

### The Philosophy
Watt is your co-pilot. SmartSearch is your index. They serve different brain modes:
- **Watt mode:** "Should I add a second panel?" → reasoning, synthesis, opinion
- **SmartSearch mode:** "What's MPPT?" → lookup, definition, fast retrieval

### The Experiment (Phase H5)
| | Control (50%) | Treatment (50%) |
|---|---|---|
| **Search UI** | Floating "Ask Watt" button only | SmartSearch compact bar + Watt button |
| **Entry point** | Cmd+K → Command palette, or Watt button | Search bar at top of dashboard |
| **Query routing** | All queries go to Watt | Lookup queries → SmartSearch, reasoning → Watt |
| **Success metric** | Watt questions per session | Total searches per session |

**Decision Rule (Day 30):**
- If Treatment shows ≥20% more search engagement than Control → Keep SmartSearch, integrate into Watt
- If Treatment shows <20% improvement → Sunset SmartSearch, invest in Watt search routing
- If Control shows higher Watt engagement → SmartSearch cannibalizes Watt — kill SmartSearch immediately

**My Prediction:** Watt wins. SmartSearch is a beautiful component, but Watt's conversational interface is more natural for this audience. SmartSearch will be sunsetted by Day 30, but its edge function (`smart-search`) will live on as Watt's local lookup layer.

---

## Success Metrics

### Phase H1 (Week 1)
- Dashboard scroll depth: >80% of users scroll past first viewport
- KPI ribbon click-through: >15% click a KPI to jump to widget

### Phase H2 (Week 2)
- EnergyFlowDiagram understanding: qualitative test — can users state system state in 3 seconds?
- ChargingStrategy engagement: >30% of users with solar see the widget

### Phase H3 (Week 3)
- Trend indicator comprehension: >60% of users understand "+12% vs yesterday" means "more than usual"
- Urgency mode action rate: >40% of users in SOC < 30% click a suggested action

### Phase H4 (Week 4)
- Community widget click-through: >20% of logged-in users click a community item
- Discover card engagement: >25% click a discovery card
- QuickActionDock usage: >1 action per session on average

### Phase H5 (Week 5-9 — 30-day experiment)
- Search engagement rate: target 1.5 searches per session (from ~0.3)
- Watt usage: target 1 question per session (from ~0.1)
- A/B decision: clear winner by Day 30

### Phase H6 (Week 6)
- Visual consistency score: 0 hardcoded colors in new widgets (all tokens)
- No-solar user satisfaction: qualitative — do they feel dashboard is still useful?

### Phase H7 (Week 7)
- First Contentful Paint: <1.5s on 4G
- Time to Interactive: <3s on mid-tier mobile
- Lighthouse performance score: >85

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Bento grid breaks existing widget layouts | Medium | High | Gradual rollout — keep old layout as fallback via feature flag |
| EnergyFlowDiagram SVG animation is janky on mobile | High | Medium | Degrade to static diagram on mobile, animated only on desktop |
| Watt search routing adds latency | Medium | Medium | Cache SmartSearch results for 5 min, parallel fetch with Claude |
| A/B test inconclusive | Medium | Medium | Extend to 45 days, add qualitative user interviews |
| Multi-rig owners overwhelmed by info density | Medium | Medium | MultiRigSummary is collapsible, default to single-rig view |
| Performance regression on low-end devices | Medium | High | Lazy loading + skeleton placeholders + bundle budget |

---

## Execution Order (Recommended)

**Sprint H1 (Days 1-5):** Layout Foundation
1. Day 1: BentoGrid + KpiRibbon
2. Day 2: RigIdentityCard
3. Day 3: Refactor CompanionHome into grid
4. Day 4: Mobile responsiveness + polish
5. Day 5: QA + build check

**Sprint H2 (Days 6-10):** Core Widgets
1. Day 6: EnergyFlowDiagram (static layout)
2. Day 7: EnergyFlowDiagram (animation + states)
3. Day 8: ChargingStrategyWidget
4. Day 9: WeatherWidget + NextBestActionCard
5. Day 10: QA + build check

**Sprint H3 (Days 11-15):** Intelligence
1. Day 11: PredictedSocTrajectory
2. Day 12: Trend indicators on StatTile
3. Day 13: MultiRigSummary + Offline state
4. Day 14: Urgency mode
5. Day 15: QA + build check

**Sprint H4 (Days 16-20):** Connection Layer
1. Day 16: CommunityPulseLoggedIn
2. Day 17: DiscoverSection
3. Day 18: QuickActionDock
4. Day 19: NotificationFeedMini
5. Day 20: QA + build check

**Sprint H5 (Days 21-25):** Search Experiment
1. Day 21: Watt search routing
2. Day 22: SmartSearch A/B integration
3. Day 23: Command palette enhancement
4. Day 24: Analytics instrumentation
5. Day 25: QA + build check

**Sprint H6 (Days 26-30):** Polish + Edge Cases
1. Day 26: Visual chrome reduction
2. Day 27: No-solar / no-battery adaptation
3. Day 28: Animations + micro-interactions
4. Day 29: Guest-to-logged-in continuity
5. Day 30: QA + build check

**Sprint H7 (Days 31-35):** Performance
1. Day 31: Lazy loading
2. Day 32: Mobile bottom sheets
3. Day 33: Bundle audit
4. Day 34: Performance testing
5. Day 35: Final QA + build check

---

## Total Effort Estimate

| Phase | Days | Cumulative |
|---|---|---|
| H1: Layout Foundation | 5 | 5 |
| H2: Core Widgets | 5 | 10 |
| H3: Intelligence | 5 | 15 |
| H4: Connection Layer | 5 | 20 |
| H5: Search Experiment | 5 | 25 |
| H6: Visual Polish | 5 | 30 |
| H7: Performance | 5 | 35 |
| **Total** | **35 days** | **7 weeks** |

With 1 developer at ~80% capacity (accounting for meetings, reviews, context switching) = **~9 weeks calendar time**.

With 2 developers (one on widgets, one on layout/infrastructure) = **~5 weeks calendar time**.

---

## Dependencies on Other Sprints

| Dependency | Status | Impact if Delayed |
|---|---|---|
| `useRigBriefing` data quality | ✅ Stable | None — foundation is solid |
| `useLiveMonitoring` | ✅ Live | EnergyFlowDiagram uses fallback if delayed |
| `smart-search` edge function | ✅ Live | H5 blocked if not ready |
| `useNextBestAction` | ✅ Live | H2.4 blocked if not ready |
| `useHealthScoreHistory` | ✅ Live | H1.2 KPI blocked if not ready |
| Theme token system | ✅ Complete (Sprint Theme Unification) | H6.1 blocked if tokens incomplete |

All dependencies are green. This sprint can start immediately.

---

## Notes

1. **No build until you say go.** This is a planning document only.
2. **Feature flags recommended.** Wrap the entire new dashboard behind `dashboard_v2` flag so you can A/B against old layout.
3. **Kill KeyBenefits.** `src/pages/home/components/KeyBenefits.tsx` returns `null`. Delete it or make it the foundation strip for guests. Dead code is messy.
4. **SmartSearch is an experiment, not a commitment.** If Watt wins, SmartSearch.tsx gets deleted but its edge function becomes Watt's lookup layer. No wasted work.
5. **The floating dock replaces FloatingWattButton.** Or they coexist — dock for desktop, floating button for mobile. Decide in H4.

---

*Plan version 1.0 — 2026-05-13*