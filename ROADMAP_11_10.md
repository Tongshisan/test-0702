# DIY Off-Grid Advisor — Roadmap to 11/10

## The 11/10 Vision

A platform so deeply integrated with your build that it feels like a co-pilot, not a calculator. Every tool knows your rig. Every recommendation is predictive. Every piece of content is personalised. The platform doesn't just help you build — it learns your build, anticipates your needs, and connects you with the right people, knowledge, and tools at exactly the right moment.

---

## Phase 1: Foundation (Weeks 1-4) — "The Platform Knows Your Build"

### 1.1 Component Database & Auto-Fill
**Goal:** Type "Victron MPPT 100/50" → all specs auto-fill. Every tool pre-populates from your rig.

**Deliverables:**
- [ ] Create `components_db` table: brand, model, category, specs (watts, volts, amps, efficiency, dimensions, weight, price range, warranty)
- [ ] Build component search API with fuzzy matching ("mppt 100 50" → Victron MPPT 100/50)
- [ ] Auto-fill existing components from database when user selects model
- [ ] Pre-fill ALL tools with rig data: voltage, battery Ah, panel watts, inverter size
- [ ] Tool result history: save last 5 calculations per tool, show comparison

**Impact:** 10x faster tool usage. Eliminates re-entry friction.

### 1.2 Task Persistence & Project Hub Hardening
**Goal:** Project hub tasks survive refresh, sync across devices, and become the single source of truth for build progress.

**Deliverables:**
- [ ] Create `build_tasks` table: task_id, user_id, system_id, label, done, priority, category, link, created_at, completed_at
- [ ] Sync task overrides to Supabase (currently local state only)
- [ ] Add task history: who completed what, when
- [ ] Add task notes: user can add notes to any task
- [ ] Add task dependencies: "Complete cable sizing before wiring"
- [ ] Add task templates per rig type (van tasks ≠ cabin tasks)

**Impact:** Project hub becomes a real project management tool.

### 1.3 Photo Gallery Per Rig
**Goal:** Every rig has a visual timeline — photos, receipts, diagrams, progress shots.

**Deliverables:**
- [ ] Supabase Storage bucket: `rig-photos/{user_id}/{system_id}/`
- [ ] Photo upload component: drag-and-drop, multiple files, compression
- [ ] Photo gallery view: masonry grid, lightbox, captions, tags
- [ ] Photo categories: "Before", "During", "After", "Diagram", "Receipt", "Problem"
- [ ] Photo → journal auto-link: upload photo → optional journal entry
- [ ] Photo timeline: chronological view of build progress

**Impact:** Builders document everything. Huge for resale, insurance, troubleshooting.

---

## Phase 2: Intelligence (Weeks 5-8) — "The Platform Anticipates Your Needs"

### 2.1 Predictive Alerts & Smart Notifications
**Goal:** The platform warns you BEFORE problems happen.

**Deliverables:**
- [ ] Battery drain prediction: "At current usage, you'll hit 50% SOC by 6:47pm"
- [ ] Solar forecast integration: 7-day weather API → daily solar yield estimate
- [ ] Low solar alert: "Cloudy week ahead — consider reducing loads or finding shore power"
- [ ] Component ageing alerts: "Your AGM battery is 18 months old — capacity may be down 20%"
- [ ] Seasonal reminders: "Winter coming — check panel tilt angle"
- [ ] Trip readiness check: "Your build can support 4 days off-grid at 80% solar coverage"

**Impact:** Transforms platform from reactive to proactive.

### 2.2 Dynamic Decision Engine
**Goal:** Replace static 4 decisions with AI-generated, rig-specific recommendations.

**Deliverables:**
- [ ] Decision engine: reads rig data → generates personalised decisions
- [ ] "Should I upgrade to 24V?" → analyses your loads, cable runs, inverter size
- [ ] "LiFePO4 vs AGM?" → considers your budget, usage pattern, climate
- [ ] "Series vs parallel panels?" → uses your MPPT specs and shading data
- [ ] "Do I need a DC-DC?" → analyses your driving pattern and alternator size
- [ ] Each decision has: confidence score, pros/cons, cost estimate, link to relevant tool

**Impact:** Replaces generic advice with personalised engineering recommendations.

### 2.3 Watt 2.0 — Predictive & Proactive
**Goal:** Watt doesn't just answer questions — it surfaces insights.

**Deliverables:**
- [ ] Watt daily briefing: "Good morning — your battery is at 82%, solar forecast is 6.2kWh today"
- [ ] Watt anomaly detection: "Your inverter draw is 40% higher than usual — check for new loads"
- [ ] Watt suggestions: "Based on your build, you might want to check cable sizing for your new inverter"
- [ ] Watt memory: remembers past conversations, references previous advice
- [ ] Watt multi-turn: "What about 24V?" → understands context from previous message
- [ ] Watt action buttons: "Run cable check", "Open build journal", "Find installer near me"

**Impact:** Watt becomes a true co-pilot, not just a chatbot.

---

## Phase 3: Travel & Location (Weeks 9-12) — "The Platform Knows Where You're Going"

### 3.1 Interactive Map with Campsite Database
**Goal:** Full-featured trip planning with map, campsites, and solar-aware routing.

**Deliverables:**
- [ ] Google Maps embed with custom markers
- [ ] Campsite database expansion: 500+ AU campsites, 200+ NZ, 300+ UK, 400+ US
- [ ] Campsite data: GPS, solar score, sun hours, shade rating, legal status, amenities, user reviews
- [ ] Map layers: solar coverage, free campsites, paid campsites, national parks
- [ ] Route drawing: click to add stops, auto-calculate driving distance/time
- [ ] Per-stop solar forecast: "Day 3 at Karijini — 7.8h sun, 94% coverage"
- [ ] Trip export: PDF itinerary, GPX file for GPS devices
- [ ] Trip sharing: share route with friends, embed in community post

**Impact:** Closes the biggest gap vs WikiCamps and CamperMate.

### 3.2 Location-Aware Intelligence
**Goal:** The platform adapts to where you are and where you're going.

**Deliverables:**
- [ ] Geolocation: "You're near Exmouth — solar conditions are excellent (8.5h sun)"
- [ ] Nearby campsites: "3 free campsites within 50km with >80% solar score"
- [ ] Regional alerts: "Fire ban in effect — no campfires, generator restrictions apply"
- [ ] Seasonal location tips: "Winter in Tasmania — consider extra panel tilt"
- [ ] Location-based community: "5 builders with similar rigs are in this region"

**Impact:** Platform becomes location-aware, not just build-aware.

### 3.3 Trip Mode 2.0
**Goal:** "Will my system cope?" becomes a full simulation.

**Deliverables:**
- [ ] Multi-day simulation: model SOC day-by-day for entire trip
- [ ] Weather integration: real 7-day forecast per stop
- [ ] Load scenario builder: "What if I run the fridge 24/7 and charge laptops?"
- [ ] Risk assessment: "High risk — 2 days with <50% solar coverage, consider backup plan"
- [ ] Alternative suggestions: "Add a 200W portable panel for this trip"
- [ ] Post-trip analysis: compare predicted vs actual SOC, learn for next time

**Impact:** Trip planning becomes engineering-grade simulation.

---

## Phase 4: Community & Social (Weeks 13-16) — "The Platform Connects Builders"

### 4.1 Real-Time Builder Network
**Goal:** Builders can find, message, and meet each other.

**Deliverables:**
- [ ] Builder profiles: public rig showcase, skills, location, availability
- [ ] Direct messaging: encrypted chat between builders
- [ ] "Help nearby": "3 builders within 100km who know LiFePO4 wiring"
- [ ] Build log threads: chronological updates with photos, like Instagram for builds
- [ ] Comment threads on builds: ask questions, get advice
- [ ] Notification system: replies, mentions, new followers, nearby builders
- [ ] Builder verification: "Verified installer" or "Certified electrician" badges

**Impact:** Transforms community from forum to network.

### 4.2 Build Log as Social Content
**Goal:** Every build is a story that others can follow.

**Deliverables:**
- [ ] Build log timeline: chronological posts with photos, milestones, decisions
- [ ] Milestone celebrations: "Battery bank installed!" → confetti + achievement
- [ ] Build comparison: side-by-side two builds with specs
- [ ] Build fork: "Start from Sarah's 24V Sprinter build, customise for my needs"
- [ ] Build inspiration: "Builders like you also added..." suggestions
- [ ] Build resale value estimator: based on components, age, health score

**Impact:** Builds become shareable, forkable, valuable content.

### 4.3 Events & Meetups
**Goal:** Real-world connection, not just online.

**Deliverables:**
- [ ] Event creation: host a build day, workshop, or campout
- [ ] RSVP system with capacity limits
- [ ] Location-based event discovery
- [ ] Event types: build days, skill shares, group buys, camping trips
- [ ] Event check-in: QR code, attendance tracking
- [ ] Post-event gallery: shared photos, notes, contacts made
- [ ] Recurring events: monthly virtual meetups, quarterly build days

**Impact:** Community becomes real-world, not just digital.

---

## Phase 5: Monetisation & Sustainability (Weeks 17-20) — "The Platform Pays for Itself"

### 5.1 Expert Marketplace
**Goal:** Connect builders with verified experts for paid consultations.

**Deliverables:**
- [ ] Expert profiles: credentials, specialisations, reviews, hourly rate
- [ ] Booking system: calendar integration, time slots, video call links
- [ ] Payment integration: Stripe for session payments
- [ ] Session types: 15min quick check, 1hr design review, 3hr remote troubleshooting
- [ ] Post-session deliverable: written report, wiring diagram, parts list
- [ ] Expert tiers: Apprentice (free), Journeyman ($50/hr), Master ($150/hr)
- [ ] Platform fee: 15% on all transactions

**Impact:** Revenue stream + quality assurance for builders.

### 5.2 Affiliate & Partner Programme
**Goal:** Curated product recommendations with transparent affiliate links.

**Deliverables:**
- [ ] Product database: components with specs, prices, retailer links
- [ ] "Buy this" buttons on tool results: "You need 6mm² cable → Buy at Jaycar"
- [ ] Price comparison: show prices from 3 retailers
- [ ] Group buy feature: "10 builders want Victron 100/50 → bulk discount 15%"
- [ ] Partner badges: "Official Victron Partner", "REDARC Certified Retailer"
- [ ] Transparent disclosure: "We earn a small commission — at no extra cost to you"
- [ ] Builder discount codes: exclusive codes for platform members

**Impact:** Revenue stream that genuinely helps users find the right parts.

### 5.3 Premium Tiers
**Goal:** Free for basics, paid for power users.

**Deliverables:**
- [ ] **Free:** 1 rig, basic tools, community access, learn basics
- [ ] **Builder ($9/mo):** Unlimited rigs, all tools, project hub, photo gallery, priority support
- [ ] **Nomad ($19/mo):** Everything + trip planning, live monitoring, expert discounts, offline mode
- [ ] **Pro ($49/mo):** Everything + API access, white-label reports, installer tools, client management
- [ ] **Lifetime:** $299 one-time — early supporter pricing

**Impact:** Sustainable business model without ads or dark patterns.

---

## Phase 6: Advanced Features (Weeks 21-24) — "The Platform is Indispensable"

### 6.1 Live Monitoring Integration
**Goal:** Real-time data from your actual system, not just manual entry.

**Deliverables:**
- [ ] Victron VRM API integration: pull live SOC, solar yield, battery current
- [ ] Renogy BT integration: Bluetooth data from Renogy devices
- [ ] Generic MQTT: support any device that publishes to MQTT
- [ ] Custom dashboard widgets: drag-and-drop SOC, solar, battery, inverter panels
- [ ] Alert thresholds: "Notify me when SOC < 30%" or "Solar yield < 50% of expected"
- [ ] Historical charts: 30-day SOC, solar yield, load patterns
- [ ] Export data: CSV for analysis, PDF for insurance claims

**Impact:** Platform becomes the monitoring centre, not just the planning centre.

### 6.2 Offline Mode
**Goal:** Works in the bush with no signal.

**Deliverables:**
- [ ] Service Worker for offline caching
- [ ] Offline tool access: all calculators work without internet
- [ ] Offline journal: write entries, sync when back online
- [ ] Offline maps: cached campsite data for downloaded regions
- [ ] Offline learn: downloaded modules for plane/bus reading
- [ ] Sync queue: pending changes sync automatically when connection returns

**Impact:** Critical for off-grid users who spend weeks without signal.

### 6.3 Mobile App (PWA → Native)
**Goal:** Native-feel mobile experience for field use.

**Deliverables:**
- [ ] PWA with home screen icon, push notifications
- [ ] Native app (Capacitor/React Native): camera access, Bluetooth, GPS
- [ ] Quick actions: "Log SOC", "Add journal photo", "Check cable size"
- [ ] Widgets: home screen SOC widget, solar forecast widget
- [ ] Voice input: "Hey Watt, log my battery at 72%"
- [ ] Barcode scanner: scan component barcodes to auto-add to rig

**Impact:** Platform becomes a field tool, not just a desk tool.

---

## Phase 7: Ecosystem (Weeks 25-28) — "The Platform is the Standard"

### 7.1 Installer Tools
**Goal:** Professional installers use the platform for client work.

**Deliverables:**
- [ ] Client management: create rigs for customers, share read-only links
- [ ] Quote builder: auto-generate quotes from rig specs + labour rates
- [ ] Installation checklist: step-by-step with sign-off per task
- [ ] Commissioning report: auto-generated PDF with test results, photos, specs
- [ ] Warranty tracker: component warranties linked to install date
- [ ] Service reminders: "Client's battery is 2 years old — schedule check"

**Impact:** B2B revenue stream, platform becomes industry standard.

### 7.2 Manufacturer Integration
**Goal:** Component manufacturers integrate with the platform.

**Deliverables:**
- [ ] Victron API: auto-import device settings, firmware versions
- [ ] REDARC API: product catalogue, compatibility checker
- [ ] Generic product API: any manufacturer can submit specs
- [ ] Compatibility matrix: "Will Victron MPPT 100/50 work with REDARC 1240?"
- [ ] Firmware alerts: "New firmware available for your MultiPlus II"
- [ ] Recall notifications: "Your battery model has a safety recall"

**Impact:** Platform becomes the central registry for off-grid components.

### 7.3 Open API & Integrations
**Goal:** Third-party developers build on the platform.

**Deliverables:**
- [ ] Public API: read rig data, write journal entries, query tools
- [ ] Zapier integration: "When SOC < 20%, send SMS"
- [ ] IFTTT integration: "When I arrive at campsite, log location"
- [ ] Home Assistant integration: sync rig data to HA dashboard
- [ ] Plugin system: third-party tools can register in the Tool Hub
- [ ] Webhook support: real-time notifications to external systems

**Impact:** Platform becomes infrastructure, not just an app.

---

## The Integration Scorecard (Where We Win)

| Integration | Current | 11/10 Target |
|-------------|---------|--------------|
| Rig → Tools | 6/10 (display only) | 10/10 (full pre-fill) |
| Rig → Learn | 9/10 (build context) | 10/10 (dynamic examples) |
| Rig → Travel | 7/10 (coverage calc) | 10/10 (trip simulation) |
| Rig → Support | 8/10 (fault codes) | 10/10 (predictive alerts) |
| Rig → Community | 7/10 (showcase) | 10/10 (build logs + network) |
| Location → All | 6/10 (solar data) | 10/10 (regional intelligence) |
| Skill → Content | 9/10 (depth tiers) | 10/10 (adaptive quizzes) |
| Watt → All | 8/10 (contextual) | 10/10 (proactive + predictive) |
| **Overall Integration** | **7.5/10** | **10/10** |

---

## Success Metrics

### Engagement
- DAU/MAU ratio > 30% (sticky platform)
- Average session duration > 8 minutes
- Tools used per session > 2
- Project hub tasks completed per week > 5

### Growth
- New rigs created per week > 100
- Community posts per week > 50
- Expert sessions booked per month > 20
- Premium conversion rate > 5%

### Quality
- Tool result accuracy > 95% (validated against real builds)
- Support ticket resolution time < 24 hours
- Community answer rate > 90% within 4 hours
- NPS score > 50

### Integration
- % of tools used with pre-filled rig data > 80%
- % of learn content viewed at correct depth > 70%
- % of trips planned with solar simulation > 60%
- % of support issues resolved by Watt first > 70%

---

## The 11/10 Moment

The 11/10 moment is when a builder opens the app and sees:

> **"Good morning, Mike. Your Sprinter is at 78% SOC. Solar forecast today is 6.2kWh — you'll be fully charged by 2pm. Your planned trip to Karijini has 94% solar coverage. One task waiting: your DC-DC charger cable is undersized — run the cable checker? Also, 3 builders with 24V Sprinters are camping near you this weekend. Want to connect?"**

That's not a calculator. That's a co-pilot.

---

*Document version: 1.0*
*Created: 2025*
*Next review: After Phase 1 completion*
