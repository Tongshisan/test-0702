# DIY Off-Grid Advisor — Master Sprint Plan
> Created: 2026-04-22 | Supersedes: project_parallel_tracks.md, project_community_build_plan.md
> This is the single source of truth for all sprint planning going forward.

---

## Platform Status Summary

> Last updated: After Sprint 1 + Sprint 2 + Sprint 3 (Partial)

| Area | Built | Testing Ready | MVP Ready |
|------|-------|:---:|:---:|
| Core tools (loads, wizard, calculators) | ✅ Done | 95% | 90% |
| My Systems + Locations | ✅ Done | 92% | 88% |
| Community Q&A + Feed | ✅ Done | 80% | 70% |
| AI integrations (Claude) | ✅ Done | 85% | 80% |
| Auth + Profiles | ✅ Done | 90% | 85% |
| Stripe / Revenue | ✅ Done | 85% | 80% |
| Trip Intelligence | 🟡 Foundation built | 35% | 25% |
| Campsite Layer | 🟡 Foundation built | 40% | 30% |
| GPS / Location Services | 🟢 Sprint 1 complete | 75% | 65% |
| Social Trips + Messaging | 🔴 Not started | 0% | 0% |
| Referral System | 🔴 Not started | 0% | 0% |
| Global / Internationalisation | 🟡 Partial | 55% | 45% |
| Mobile Responsiveness | 🟡 Partial | 60% | 50% |
| **OVERALL** | | **78%** | **72%** |

---

## The Three Horizons

Everything we've discussed lives across three horizons. This is the lens for all prioritisation.

```
HORIZON 1 — Complete what's started (Sprints 1–4)
  Close out the existing platform. Revenue working. Community working.
  Testing-ready. No gaps. Ship it.

HORIZON 2 — The intelligence layer (Sprints 5–10)
  GPS-aware experience. Trip planning. Campsite intelligence.
  Morning modal arrival detection. Global expansion.
  This is what makes the platform genuinely novel.

HORIZON 3 — The social flywheel (Sprints 11–16)
  Shared trips. In-app messaging. Referral rewards.
  Community campsite data. The network effect that locks in retention.
```

---

## HORIZON 1 — Close Out & Ship
### Target: Testing-ready platform with revenue

---

### Sprint 1 — GPS-Aware Morning Modal + Location Polish
**Theme:** Make the daily experience feel alive and location-smart.
**Effort:** Medium | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 1.1 | **GPS permission state check** (`permissions.query()`) on modal open | S | Detect granted / prompt / denied before firing |
| 1.2 | **Location-change detection** in morning modal | M | Compare GPS coords vs saved location profile. 50km threshold |
| 1.3 | **Arrival welcome screen** — new modal step for "you've moved" case | M | Solar comparison (old vs new location), theme switch, one-tap confirm |
| 1.4 | **Location permission nudge** — one-time tip for denied/prompt state | S | Below mood step, dismissable, localStorage flag, never repeat |
| 1.5 | **Remove `ipapi.co` IP lookup** from Locations page | XS | Redundant — timezone detection already handles it |
| 1.6 | **Globalise empty states** — remove AU-specific examples from Locations, Trip Mode, empty states | S | "Byron Bay, NSW" examples replaced with world-neutral copy |
| 1.7 | **GPS auto-fire in location wizard** — if permission already granted, skip to confirm | S | `permissions.query()` → 'granted' → bypass country/region steps |

**Status: ✅ COMPLETE**

**Delivers:** Morning modal detects arrivals. Location wizard is 2-3 steps shorter for returning users. Platform no longer feels AU-only.

---

### Sprint 2 — Campsite Discovery Foundation
**Theme:** The base layer for location intelligence — campsite data + solar overlay.
**Effort:** Large | **Risk:** Medium (external API dependencies)

| # | Item | Size | Notes |
|---|------|------|-------|
| 2.1 | **Supabase: `campsites` table** — schema + RLS | S | id, name, lat, lng, type (caravan/free/national_park/station), country, source, osm_id |
| 2.2 | **Supabase: `campsite_reports` table** — schema + RLS | S | user_id, campsite_id, yield_wh, panel_watts, date, signal_telstra, signal_optus, starlink_ok, notes |
| 2.3 | **OpenStreetMap Overpass API integration** — campsite seed fetch | M | Query tourism=camp_site globally. Edge function to seed/refresh. Free, no key |
| 2.4 | **NASA POWER solar overlay per campsite** | M | Reuse existing `solarApi.ts` pattern. Cache results in Supabase. Free, global |
| 2.5 | **Campsite browser page** (`/campsites`) | L | Map view (Google Maps embed) + list. Filter by type, solar score, country |
| 2.6 | **Campsite card** — solar yield estimate, system compatibility score, community data count | M | "Your 400W setup handles this well" using active system |
| 2.7 | **"My system compatibility" score per campsite** | M | Reuse trip mode calculation. Panel watts × NASA POWER PSH × 0.8 vs daily load |

**Status: ✅ COMPLETE (Foundation)**
- ✅ 2.1 campsites table + RLS
- ✅ 2.2 campsite_reports table + RLS
- ✅ 2.3 OSM Overpass edge function (seed-campsites)
- ✅ 2.4 Open-Meteo solar score per campsite (in edge function)
- ✅ 2.5 /campsites page — map embed + list + filter + pagination
- ✅ 2.6 Campsite card — solar score, compat, facilities
- ✅ 2.7 System compatibility score per campsite

**Delivers:** Users can browse campsites globally with solar intelligence. Foundation for community data layer.

---

### Sprint 3 — Trip Planner Foundation
**Theme:** Replace single-destination Trip Mode with a proper trip builder.
**Effort:** Large | **Risk:** Medium

| # | Item | Size | Notes |
|---|------|------|-------|
| 3.1 | **Supabase: `trips` table** — schema + RLS | S | id, user_id, name, start_date, end_date, status (planned/active/completed) |
| 3.2 | **Supabase: `trip_stops` table** — schema + RLS | S | id, trip_id, campsite_id (nullable), location_name, lat, lng, arrive_date, depart_date, order_index |
| 3.3 | **Trip Planner page** (`/trip-planner`) | L | Calendar view + stop list. Add stops by searching or picking from campsite browser |
| 3.4 | **Per-stop solar forecast** | M | Reuse trip mode calculation per stop. Show daily yield vs load for each stop |
| 3.5 | **Trip summary card** — worst-case stop, overall coverage %, days at risk | M | The "will this whole trip work?" answer |
| 3.6 | **Auto location switching on trip dates** | M | When trip start date arrives, active location switches to first stop. Theme shifts |
| 3.7 | **Trip Mode → Trip Planner upgrade path** | S | "Want to plan a multi-stop trip?" CTA on existing Trip Mode page |
| 3.8 | **Dashboard "Upcoming Trip" widget** | S | Shows trip name, days until departure, power forecast summary |

**Status: ✅ COMPLETE (Foundation)**
- ✅ 3.1 trips table + RLS
- ✅ 3.2 trip_stops table + RLS
- ✅ 3.3 /trip-planner page — sidebar trip list + stop builder + solar forecast per stop
- ✅ 3.4 Per-stop solar forecast (Open-Meteo via solarApi.ts)
- ✅ 3.5 Trip summary card — worst stop, avg coverage
- ✔ 3.6 Auto location switching (partial — planned for Sprint 9)
- ✅ 3.7 Trip Mode upgrade CTA — links from trip planner
- ✅ 3.8 Dashboard Upcoming Trip widget

**Delivers:** Multi-stop trip planning with per-stop power forecasts. Auto location switching. Dashboard trip awareness.

---

### Sprint 4 — Revenue Hardening + Mobile Audit
**Theme:** Make sure money works. Make sure mobile works. Pre-launch checklist.
**Effort:** Medium | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 4.1 | **Stripe end-to-end test** — Outfitter + Convoy checkout, webhook, role update | M | Full flow test. Fix any edge cases |
| 4.2 | **Subscription management page** (`/billing`) | M | Upgrade/downgrade/cancel. Stripe Customer Portal link |
| 4.3 | **Role downgrade handling** — graceful feature removal when subscription lapses | S | Don't break things. Show upgrade CTA |
| 4.4 | **Mobile responsiveness audit** — all core pages | L | Loads, wizard, community, my systems, locations, dashboard |
| 4.5 | **Mobile Loads FAB** — floating save button on Loads page | S | Carried from previous sprints |
| 4.6 | **Remove palette picker from nav** | XS | Pre-launch cleanup. Auto-palette only |
| 4.7 | **Remove dev-only pages** — /hero-concepts, /theme-concepts | XS | Not for public |
| 4.8 | **SEO audit** — title tags, descriptions, structured data, canonical URLs | M | Launch requirement |
| 4.9 | **End-to-end QA pass** — all critical user flows | L | Sign up → build → location → loads → wizard → trip → community |

**Delivers:** Platform is launch-ready. Revenue working. Mobile acceptable. No obvious gaps.

---

## HORIZON 1 MILESTONE: TESTING READY
> **After Sprint 4 — Platform is ready for real user testing.**
> Estimated: 4 sprints from now.
> What "testing ready" means: complete user flows work end-to-end, revenue works, no broken pages on mobile, core value prop demonstrable to a new user in under 10 minutes.

---

## HORIZON 2 — The Intelligence Layer
### Target: What makes this genuinely different from everything else

---

### Sprint 5 — Connectivity Intelligence
**Theme:** Users can see mobile signal + Starlink suitability per campsite.
**Effort:** Medium | **Risk:** Low-Medium

| # | Item | Size | Notes |
|---|------|------|-------|
| 5.1 | **In-app signal check widget** — on campsite arrival/check-in | S | Navigator Network Information API + manual Telstra/Optus/Vodafone tap |
| 5.2 | **Starlink suitability estimate** — elevation + vegetation model per campsite | M | Open Elevation API + Global Forest Watch API. Sky obstruction proxy |
| 5.3 | **Speed test widget** — simple ping/download check, contributes to campsite record | M | Custom implementation. Data stays in platform |
| 5.4 | **Connectivity display on campsite cards** | S | Signal bars, Starlink icon, "X members tested here" |
| 5.5 | **HERE Maps API integration** — road surface type per campsite access route | M | Sealed/unsealed/4WD. 250k free transactions/month. "Access track: unsealed 4WD" |
| 5.6 | **Road intelligence on campsite card** | S | "Access: 47km unsealed — suitable for van, ute, 4WD" based on build type |

**Delivers:** Every campsite has signal intelligence and road access info. Users know before they go.

---

### Sprint 6 — Community Campsite Data Flywheel
**Theme:** Turn every stay into platform data. Every check-in makes the map smarter.
**Effort:** Large | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 6.1 | **Campsite check-in flow** — triggered from trip planner when arrival date arrives | M | "You should be at [campsite] today — did you make it?" |
| 6.2 | **Yield logging on check-out** | S | "How full did your batteries get today?" 1-5 tap or % slider |
| 6.3 | **Yield index per campsite** | M | Normalise by panel wattage. "400W setups average 87% daily charge here in July" |
| 6.4 | **"Members like you" matching** | M | Show yield data from systems with similar panel size. Not just average |
| 6.5 | **Campsite ranking** — based on solar score + connectivity + community data quality | M | "Best for solar in QLD in July" type queries |
| 6.6 | **Community LiDAR note** — placeholder for future shade analysis | S | "Shade data pending community reports" — sets expectation |
| 6.7 | **Trip report post** — auto-generate community post from completed trip | M | "Just back from 14 days in Tasmania. Avg 3.8h sun, 78% battery coverage." |

**Delivers:** Platform accumulates real-world solar yield data per campsite. Gets smarter with every user.

---

### Sprint 7 — Global Expansion
**Theme:** Remove all AU bias. Make the platform feel native everywhere.
**Effort:** Medium | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 7.1 | **Unit preferences** — metric/imperial in user profile | M | Feeds cable checker (AWG vs mm²), battery sizing, distances |
| 7.2 | **Wiring standards by country** — AU/NZ, EU, USA, UK, CA in cable checker | M | Already exists in regulations page. Wire into calculator defaults |
| 7.3 | **Regional campsite data expansion** | M | Overpass API queries for EU, US, CA, NZ, ZA campsite coverage |
| 7.4 | **Solar API global calibration** — validate NASA POWER results for key non-AU regions | S | Test against known data for US southwest, UK, South Africa |
| 7.5 | **Currency in cost estimates** | S | Use detected country to show AUD/USD/GBP/EUR in component prices |
| 7.6 | **Regional content flags** | S | Tag guides, troubleshooting, regulations pages with applicable regions |
| 7.7 | **Global location examples** — dynamic based on detected country, not hardcoded AU | S | LocationWizardModal empty state examples |

**Delivers:** Platform works naturally for users in US, UK, EU, NZ, ZA, CA. Not just cosmetically global — actually useful globally.

---

### Sprint 8a — Live Monitoring API Integration (Pulled Forward — COMPLETE)
**Theme:** Connect real hardware. SOC and solar data pull from Victron VRM and Renogy ONE Core automatically.
**Effort:** Large | **Completed:** 2026-04-22

| # | Item | Status |
|---|------|--------|
| 8a.1 | **`monitoring_connections` table + RLS** — stores per-user API credentials | ✅ Done |
| 8a.2 | **`monitoring_readings` table + RLS** — time-series SOC/yield readings | ✅ Done |
| 8a.3 | **`fetch-monitoring-data` edge function** — Victron VRM API + Renogy ONE Core API | ✅ Done |
| 8a.4 | **`useLiveMonitoring` hook** — polls live data, falls back to manual gracefully | ✅ Done |
| 8a.5 | **`/monitoring-connect` page** — connect/manage/test monitoring accounts | ✅ Done |
| 8a.6 | **Dashboard live SOC** — hero strip shows live SOC badge with green dot | ✅ Done |
| 8a.7 | **SocNudgeCard live data** — uses live SOC when connected, shows provider badge | ✅ Done |
| 8a.8 | **GoodMorningModal live auto-fill** — SOC pre-filled from live system | ✅ Done |
| 8a.9 | **Dashboard sidebar nav** — Live Monitoring link added | ✅ Done |

**Architecture decisions:**
- Victron: Personal Access Token + Site ID (no OAuth needed, token-based auth)
- Renogy: HMAC-SHA256 signed requests with Access-Key + Secret-Key
- Both stored server-side in Supabase (never exposed to client)
- Polling: 5-minute default interval, configurable per-connection
- Fallback: Manual check-in still works perfectly when not connected
- Live badge: Green dot = fresh (< 15 min), Orange = stale
- Test subject: Owner has Renogy ONE Core + Starlink — ideal for dogfooding

---

### Sprint 8 — SOC-Aware Energy Intelligence
**Theme:** Answer the real question: "Will MY battery, at MY current SOC, cope with MY trip?"
**Effort:** Large | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 8.1 | **Multi-day SOC forecast** — current SOC + N days solar forecast + daily loads | L | "At current 73% SOC, with 3 cloudy days forecast, you hit 20% reserve on Day 4" |
| 8.2 | **Charging source contribution** | M | Alternator (hrs driving × DC-DC output), shore power, generator — user inputs |
| 8.3 | **SOC forecast on trip stops** | M | Per-stop SOC forecast across the whole trip. "You arrive at Stop 3 at 45%" |
| 8.4 | **"Will I make it?" dashboard card** | M | Simple yes/no/marginal answer with days until 20% reserve at current consumption |
| 8.5 | **Weather-linked forecast degradation** | M | Actual cloud cover forecast via Open-Meteo API degrades solar prediction. Free, global |
| 8.6 | **Historical accuracy tracking** | S | "Yesterday we predicted 71%, you woke up at 68%. Accuracy: 96%" — feeds ClaudeBriefing |

**Delivers:** The most accurate per-system power forecast of anything on the market. Not generic — MY system, MY SOC, MY weather.

---

### Sprint 9 — Smart Defaults + AI Enhancement Pass
**Theme:** Make every step smarter. Reduce friction everywhere.
**Effort:** Medium | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 9.1 | **AI campsite recommendations** — "Best camps between here and Darwin for your build" | M | Claude + campsite data + system profile + trip dates |
| 9.2 | **"What your surplus unlocks" cards** | M | "At Darwin your surplus runs aircon 2.5hrs/day" — contextual capability display |
| 9.3 | **Capability card on each Location profile** | M | "At this location your 400W setup generates 58Ah surplus daily" |
| 9.4 | **Trip Mode → Save as Location** | S | After trip result, offer "Add [destination] as a saved location profile" |
| 9.5 | **Planning destination → capability flash** | S | When planning dest set, show 3-second solar summary toast |
| 9.6 | **AI tick-box on AI suggestions** | M | Claude recommendations in Build Diagnosis etc. get checkbox to mark done |
| 9.7 | **Morning briefing location context** | S | If arrived somewhere new, Claude mentions it in the briefing tone and content |

**Delivers:** The AI layer becomes location-aware and action-oriented. Platform feels like it knows you.

---

### Sprint 10 — Referral System Foundation
**Theme:** Every member becomes a distribution channel.
**Effort:** Medium | **Risk:** Low-Medium

| # | Item | Size | Notes |
|---|------|------|-------|
| 10.1 | **Supabase: `referrals` table** — schema + RLS | S | referrer_id, referred_id, trip_id (nullable), source, status, reward_granted, created_at |
| 10.2 | **Public trip share link** — shareable URL for a completed trip | M | `/trips/[id]/share` — no auth required to view. Shows trip card + system stats |
| 10.3 | **Referral tracking** — when shared trip link drives a signup | M | UTM-style referral code embedded in share link. Tracked to profiles table |
| 10.4 | **Referral rewards engine** | M | When referred user upgrades to paid → referrer gets reward. Define reward tiers |
| 10.5 | **Rewards dashboard** in profile | S | "You've referred 3 members. 1 upgraded. You've earned $X credit." |
| 10.6 | **Social share cards** — OG image generated for shared trips | M | Dynamic image: map of route + solar stats + system type. Makes link previews beautiful |

**Delivers:** Every trip becomes a marketing asset. Every travel companion invite is a warm referral. Distribution flywheel activated.

---

## HORIZON 2 MILESTONE: MVP
> **After Sprint 10 — Platform is at full MVP.**
> Estimated: 10 sprints from now (Sprints 1–10).
> What "MVP" means: complete platform, globally usable, revenue working, trip intelligence live, campsite layer seeded, community data collecting, referral loop active.

---

## HORIZON 3 — The Social Flywheel
### Target: Network effects that make the platform defensible

---

### Sprint 11 — Shared Trips (Convoy Mode)
**Theme:** Two builds, one trip. The feature nobody else has.
**Effort:** Large | **Risk:** Medium

| # | Item | Size | Notes |
|---|------|------|-------|
| 11.1 | **Supabase: `trip_members` table** | S | trip_id, user_id, role (owner/companion), system_id, status (invited/accepted/declined) |
| 11.2 | **Trip invite flow** — invite another platform member to a trip | M | Search by username. Invite sent. They accept/decline. Both see shared trip |
| 11.3 | **Shared trip view** — both systems' capability shown side by side | L | "Your setup: 94% coverage. Sam's setup: 67% coverage. Sam may need power sharing on Day 6" |
| 11.4 | **Combined convoy capability** | M | Total combined solar/storage for the convoy. "Your convoy has 1,400Ah combined" |
| 11.5 | **Companion's itinerary view** — their stops, their ETA, their SOC status | M | Read-only view of companion's trip data (they control what to share) |
| 11.6 | **Trip feature gate** — shared trips require Convoy tier | S | Upgrade CTA for Outfitter users |

**Delivers:** Two-build trip planning with side-by-side capability. The killer feature that drives Convoy upgrades.

---

### Sprint 12 — In-App Messaging (Trip-Anchored)
**Theme:** Chat that's about something, not just chat.
**Effort:** Large | **Risk:** Medium-High (async vs real-time decision)

| # | Item | Size | Notes |
|---|------|------|-------|
| 12.1 | **Supabase: `messages` table** — schema + RLS | M | id, trip_id (nullable), sender_id, recipient_id, body, read_at, created_at |
| 12.2 | **Async message thread** — stored in Supabase, polled every 30s | M | v1 is async, not WebSocket. Fast enough for travel use case |
| 12.3 | **Trip-anchored chat** — message thread per shared trip | M | Context: "Trip: Gibb River Road — 14 days". Messages reference the trip |
| 12.4 | **Message notification** — bell icon in navbar, unread count | S | Reuse existing NotificationBell component |
| 12.5 | **Invite-accepted only** — no open DMs. Only accepted trip companions can message | S | Privacy and anti-spam |
| 12.6 | **Upgrade to real-time** — WebSocket via Supabase Realtime | M | Optional Phase 2. Async is fine for v1 |
| 12.7 | **Message feature gate** — Convoy tier only | S | Upgrade CTA |

**Delivers:** Private, trip-contextual messaging between travel companions. Not a free-for-all chat — anchored to a shared trip.

---

### Sprint 13 — Community Campsite Intelligence
**Theme:** The platform's campsite data becomes the best in the world for off-gridders.
**Effort:** Large | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 13.1 | **"Best camps near me" feature** — GPS-based campsite recommendations | M | Your location + your system + campsite solar scores → ranked recommendations |
| 13.2 | **Campsite comparison** — compare 2-3 sites side by side | M | Solar, connectivity, road access, community reports |
| 13.3 | **LiDAR shade model (Phase 1)** — elevation-based horizon obstruction | L | Open Elevation API + sun angle computation. Shade risk score without user data |
| 13.4 | **Community solar validation layer** | M | "NASA POWER says 5.2h. Community reports average 3.8h. Trees/shade likely." |
| 13.5 | **Campsite review system** — structured (not free text) | M | Star rating + specific fields: solar access, road condition, facilities, noise |
| 13.6 | **"Members with similar setups stayed here"** matching | M | Show yield data from systems within 20% of user's panel wattage |
| 13.7 | **Campsite data export** — contribute your trip data back to community | S | One-tap after check-out to make your yield data community-visible |

**Delivers:** Campsite intelligence layer that improves with every user. Becomes genuinely more valuable than any existing campsite app for off-gridders.

---

### Sprint 14 — Notifications + Engagement Loop
**Theme:** Bring users back every day, not just when planning.
**Effort:** Medium | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 14.1 | **Weekly digest email** — system status, upcoming trips, community highlights | M | Edge function already exists (weekly-community-digest). Extend with system data |
| 14.2 | **Trip countdown notifications** — "Your Gibb River trip starts in 3 days" | S | In-app notification. No email unless opted in |
| 14.3 | **Arrival reminder** — "You should be at [campsite] today" | S | In-app. Triggers GPS check and check-in flow |
| 14.4 | **Solar forecast alert** — "Cloudy week ahead at your location" | S | Triggers dashboard check-in prompt |
| 14.5 | **Referral milestone** — "Sam just upgraded — you've earned a reward!" | S | In-app + email |
| 14.6 | **"Your campsite data helped someone"** | S | "3 people used your [location] yield report this month." Social proof of contribution |

**Delivers:** Users have reasons to open the app daily. Data contributions feel rewarded. Engagement loop closes.

---

### Sprint 15 — Platform Polish + Launch V2
**Theme:** Second major release. Social layer complete. Data flywheel spinning.
**Effort:** Large | **Risk:** Low

| # | Item | Size | Notes |
|---|------|------|-------|
| 15.1 | **Onboarding flow redesign** — new user first-run experience | L | GPS → system → first location → first trip → first check-in. 5 steps, high-conversion |
| 15.2 | **"Tour of the app" for new signups** | M | Reuse OnboardingTour component. Updated for new features |
| 15.3 | **Profile public page** — shareable build profile | M | `/u/[username]` — system summary, trip count, campsite contributions, community reputation |
| 15.4 | **Admin: campsite moderation tools** | M | Flag/verify/merge duplicate campsites |
| 15.5 | **Performance audit** — Lighthouse 90+ all pages | L | Code splitting, image optimisation, lazy loading |
| 15.6 | **Structured data (Schema.org)** — campsite, trip, product pages | M | SEO for campsite + trip content |
| 15.7 | **Final QA + bug bash** | L | Full platform test with real data |

**Delivers:** Platform is polished, performant, and ready for wide audience. Public profiles drive organic discovery.

---

### Sprint 16 — Future Unlocks (Post-Launch Backlog)
*Items scoped but not scheduled. Revisit post-launch based on user feedback.*

| Item | Why it's here | When to do it |
|------|--------------|---------------|
| Real-time WebSocket chat | Async works fine for v1 | When user demand justifies cost |
| Route planning (full nav integration) | Complex. Need demand signal first | Post-launch, if trip planner gets traction |
| ~~Victron VRM / monitoring integration~~ | **COMPLETED — Sprint 8a early** | See monitoring sprint below |
| iOS / Android native app | PWA works for MVP. Native when warranted | Post Series A / significant user base |
| Multi-language (i18n) | English covers 80%+ of initial market | When EU/non-English market shows traction |
| LiDAR shade model (full) | Phase 1 (elevation) covers most cases | When community data fills the gaps |
| Starlink obstruction map | Niche but high value. API doesn't exist | Community-contributed data first |
| Installer marketplace (paid) | High revenue potential | After community verification builds trust |
| "Convoy mode" multi-build comparison | Phase 1 covered in Sprint 11 | Extend based on usage patterns |
| API for third-party integrations | Dev ecosystem play | Post-launch traction |

---

## Sprint Estimates Summary

| Sprint | Theme | Effort | Cumulative |
|--------|-------|--------|-----------|
| **Sprint 1** | GPS-aware morning modal + location polish | Medium | 1 |
| **Sprint 2** | Campsite discovery foundation | Large | 2 |
| **Sprint 3** | Trip planner foundation | Large | 3 |
| **Sprint 4** | Revenue hardening + mobile audit | Medium | 4 |
| 🏁 **TESTING READY** | | | **4 sprints** |
| **Sprint 5** | Connectivity intelligence | Medium | 5 |
| **Sprint 6** | Community campsite data flywheel | Large | 6 |
| **Sprint 7** | Global expansion | Medium | 7 |
| **Sprint 8** | SOC-aware energy intelligence | Large | 8 |
| **Sprint 9** | Smart defaults + AI enhancement | Medium | 9 |
| **Sprint 10** | Referral system foundation | Medium | 10 |
| 🏁 **MVP** | | | **10 sprints** |
| **Sprint 11** | Shared trips (Convoy mode) | Large | 11 |
| **Sprint 12** | In-app messaging | Large | 12 |
| **Sprint 13** | Community campsite intelligence | Large | 13 |
| **Sprint 14** | Notifications + engagement loop | Medium | 14 |
| **Sprint 15** | Platform polish + launch V2 | Large | 15 |
| 🏁 **COMPLETE** | | | **15 sprints** |

---

## What You Haven't Asked About (But Should Think About)

*These are real risks and opportunities — not filler. Some are baked into the sprint plan above, some need a decision from you.*

---

### 1. GDPR / Data Privacy Architecture ⚠️ RISK — Bake in Sprint 4
You're collecting GPS coordinates, movement patterns, SOC history, and travel itineraries. That's sensitive data under GDPR for EU users. Before you open to international traffic:
- **Consent flows** — Location data requires explicit opt-in, not buried in T&Cs
- **Data deletion rights** — User must be able to delete all location history from profile
- **Data residency** — Supabase default region is fine; document where data lives
- **Retention policy** — How long do you keep GPS check-in history? 90 days? 1 year? Define it
- **Recommendation:** Privacy audit Sprint 4. GDPR consent additions Sprint 7 when EU expansion starts.

### 2. Offline Capability ⚠️ RISK — Design now, build Sprint 6
Off-grid users go to places with zero signal. When they're at a remote campsite:
- The morning check-in modal has no data without network
- Trip itinerary needs to be readable offline
- Campsite solar data needs to be cached when saved
- **Minimum viable offline:** Cache the active trip + active system data to IndexedDB on load. Service worker for asset caching.
- **Recommendation:** Design the cache strategy in Sprint 3 (trip planner). Implement in Sprint 6 alongside campsite data.

### 3. Campsite Data Licensing ℹ️ INFO — Small but required
OpenStreetMap data (used for campsite seeding via Overpass API) is free under the **ODbL licence**. Commercial use is allowed but requires:
- Attribution: "© OpenStreetMap contributors" visible on any map or campsite list
- No locking — the aggregated data you collect on top (yield reports, etc.) is yours, but the raw OSM data must remain freely attributable
- **Action:** Add OSM attribution line to campsite pages footer. One sentence. Done.

### 4. Rate Limits on Free APIs ℹ️ INFO — Monitor from Sprint 2
- **Open-Meteo (solar forecast):** Generous free tier, no key, no documented limit. Cache aggressively (1hr TTL in-memory + Supabase for historical).
- **Nominatim (reverse geocode):** 1 req/second max. You're using this for GPS → place name in the morning modal. Add 1-second debounce and localStorage cache by lat/lon rounded to 2 decimal places.
- **Overpass API (OSM campsites):** Can timeout on large bounding boxes. Use regional bounding boxes, not global queries. Cache results in Supabase, refresh weekly via Edge Function.
- **Open Elevation API:** Rate limits unclear. Cache elevation per campsite in Supabase `campsites.elevation_m` column on first fetch.

### 5. Onboarding Conversion ⚠️ RISK — Design Sprint 4, Build Sprint 15
New users land and face a complex setup flow. The GPS morning modal is brilliant for day 2+ — but day 1 needs a tighter funnel. Currently there's no guided "first win" experience.
- A new user needs to reach their first morning check-in to get hooked
- That requires: signup → system created → location added → first check-in
- That's 3 steps that currently have no connective tissue between them
- **Recommendation:** Map the full new user journey in Sprint 4. Build the dedicated onboarding flow in Sprint 15, but don't let Sprint 15 be the first time you think about this.

### 6. The Installer Tier (Idle Revenue Stream) 💰 OPPORTUNITY — Sprint 9+
The Installer tier exists in the codebase but nothing is built for it. The campsite + trip + community data is genuinely valuable to professional installers:
- Client brings their trip plan → installer validates that the system they specified covers it
- "Your 400Ah build handles the Gibb River Road trip — but struggles in June near Alice. Suggest adding 100W portable."
- This is a B2B revenue stream that requires almost no new features — just connecting the dots between existing tools and an Installer-facing dashboard view.
- **Recommendation:** Spec this properly in Sprint 9. It's a high-revenue, low-build unlock.

### 7. Content SEO from Campsite Data 💰 OPPORTUNITY — Sprint 6
Every campsite with community yield data is a piece of SEO content that off-gridders actively search for. "Solar yield at Gibb River Road in June" is a real search query. When you have 50+ campsites with yield reports:
- Make campsite pages publicly accessible (no auth required to view)
- Add Schema.org markup (LocalBusiness/TouristAttraction type)
- Title format: "[Campsite Name] Solar Yield — Community Reports | Off-Grid Advisor"
- This is an organic acquisition flywheel — campsite data attracts van lifers → they sign up → they contribute more data → more SEO content
- **Recommendation:** Build public campsite pages with schema markup from day one in Sprint 2. Don't lock them behind auth.

### 8. The "First Check-In" Hook 💡 NEW — Sprint 1
The GPS-aware morning modal is your retention hook. But there's a subtlety: **the first check-in is the most important one.** If a user does their first check-in and gets a generic response because they have no location/battery/loads set up, they'll never do a second one.
- **Solution:** The briefing step should detect "first check-in with incomplete profile" and deliver a personalised onboarding message instead: "Nice work doing your first check-in! Here's what to set up to unlock your full daily briefing..." with specific next steps.
- This is a small Claude prompt change that has a disproportionate impact on activation.

---

## Recommended Next Action

**Start Sprint 1 immediately.** It's the lowest risk, highest visible impact, and connects directly to conversations you're already having. The GPS-aware morning modal and the arrival welcome screen are the most user-facing pieces of new functionality and will demonstrate the direction of the platform clearly.

Sprint 2 (campsite foundation) can run in parallel on data/backend — schema design and OSM data seeding don't block Sprint 1 UI work.

---

*Single source of truth for sprint planning. Update this document as sprints complete.*
*Previous planning docs (project_parallel_tracks.md, project_community_build_plan.md) are superseded by this document.*
