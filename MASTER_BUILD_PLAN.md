# DIY Off-Grid Advisor — Master Build Plan
## Self-Learning Product & Brand Database + Community Integration
### Version 2.0 | Comprehensive Roadmap

---

## 1. PLATFORM AUDIT SUMMARY

### What Already Exists (Massive Advantage)
| System | Status | Tables / Files |
|---|---|---|
| Product database | ✅ Live | `products`, `brands`, `product_pricing`, `product_regions` |
| Community Q&A | ✅ Live | `community_questions`, `community_answers`, `community_posts` |
| Community builds | ✅ Live | `community_builds`, `build_photos`, `build_journal_entries` |
| Experience reports | ✅ Live | `experience_reports` |
| User products (ownership) | ✅ Live | `user_products` |
| Adaptive learning (skill + life stage) | ✅ Live | `user_skill_profiles` |
| Component wizard | ✅ Live | 10-step wizard |
| Monitoring/SOC history | ✅ Live | `monitoring_connections`, `monitoring_readings`, `soc_history` |
| Installers | ✅ Live | `community_installers`, `installer_reviews` |
| Spec review pipeline | ✅ Live | `spec_versions`, `spec_approvals`, `spec_confidence_scores` |
| Trip/campsite network | ✅ Live | `trips`, `campsites`, `campsite_reports` |
| Fact-checking pipeline | ✅ Live | `fact_checks`, `fact_check_claims` |

### Critical Gaps Identified
| Gap | Impact | Priority |
|---|---|---|
| Learn content NOT wired to product DB | Users can't click from a tutorial to "my components" | P0 |
| WhatsNewStrip uses mock data | No real-time content updates visible | P0 |
| Product pages don't have learn content backlinks | Dead-end product cards | P1 |
| Brands table not surfaced in learn | No brand-dedicated learning paths | P1 |
| community_builds not wired to learn | User builds are isolated silos | P1 |
| user_products not used in learn recommendations | Personalization uses wizard data only | P1 |
| No fault code / error code DB | Most searched off-grid content | P1 |
| Troubleshooting not connected to community_answers | Duplicate effort | P1 |
| Section feedback (`section_feedback`) not driving content improvements | Data collected, not acted on | P2 |
| `spec_confidence_scores` not shown to users | Hidden quality signal | P2 |
| Monitoring readings not feeding "your system" insights | Gold mine unused | P2 |

---

## 2. THE CORE PHILOSOPHY: SELF-LEARNING LOOPS

The platform should operate 4 self-reinforcing learning loops:

```
USER READS CONTENT
       ↓
   They rate it (section_feedback)
   They ask questions (community_questions)  
   They report product issues (experience_reports)
       ↓
AI SYNTHESISES SIGNALS
   → Upgrades content depth/accuracy
   → Surfaces new FAQ items
   → Flags outdated product specs
   → Updates brand confidence scores
       ↓
CONTENT IMPROVES
   → Better recommendations
   → More relevant to each user's build
   → Brand-specific accuracy increases
       ↓
MORE USERS TRUST IT → MORE SIGNALS
```

---

## 3. FULL PHASE & SPRINT PLAN

---

### PHASE 1: WIRE THE DATABASE INTO LEARN
**Goal:** Every piece of learning content knows about your products, and every product page links to learning content.  
**Timeline:** 2–3 sprints  
**Value:** Transforms static content into a personalised learning system

#### Sprint 1A: Product-Aware Learn Dashboard
Connect `user_products` and `products` tables directly into the learn recommendation engine.

**Build:**
- `product-learn-linker` Edge Function — given a `user_id` or product list, returns relevant learn sections, guides, and FAQs  
- Upgrade `ComponentShelf.tsx` — replace mock data with live `user_products` query; each card shows real guide count from content DB
- Upgrade `NextRecommended.tsx` — use `user_products` ownership to boost specific guide recommendations (e.g. "You have a Victron SmartSolar → here are 4 Victron-specific guides")
- Add `product_id` foreign key column to `learn_notes` and `section_feedback` tables so annotations attach to specific products
- New DB table: `product_learn_links` — maps product_id → section_ids, guide_ids, troubleshooting_ids (manually seeded, AI-maintained)

**Self-Learning mechanism:**
- When `section_feedback` is negative for a product-linked section, flag it for content review
- When `experience_reports` mention a product, automatically surface that report in the linked learn section

#### Sprint 1B: Brand-Dedicated Learning Paths  
Give every brand in the `brands` table its own learning context.

**Build:**
- New page: `/learn/brands/[brand-slug]` — brand learning hub showing:
  - All products in DB for that brand
  - Relevant guides, FAQs, and troubleshooting issues
  - Community experience reports for that brand (from `experience_reports`)
  - Spec confidence score (from `spec_confidence_scores`)
  - App configuration guides (VictronConnect, Renogy DC Home, REDARC TVMS)
- `brands` table enrichment: add columns `app_name`, `app_ios_url`, `app_android_url`, `fault_code_prefix`, `support_url`, `learn_priority` (for sorting)
- Brand page links in Buyer's Guide, Compare page, and ComponentShelf

**Brands to build first (highest search volume):**
1. Victron Energy → `/learn/brands/victron`
2. Renogy → `/learn/brands/renogy`  
3. REDARC → `/learn/brands/redarc`
4. Battle Born → `/learn/brands/battle-born`
5. Blue Sea Systems → `/learn/brands/blue-sea`

#### Sprint 1C: Live "What's New" Strip  
Replace mock data in `WhatsNewStrip.tsx` with real content changelog.

**Build:**
- Wire `feature_changelog` table (already exists) to `WhatsNewStrip`
- Add new DB table: `content_changelog` — tracks when learn sections, guides, FAQs are added/updated
- Auto-populate `content_changelog` via database triggers when `products`, `brands` records are updated
- `WhatsNewStrip` fetches real entries, shows "New Guide: Victron SmartSolar 100/30 Setup" etc.

---

### PHASE 2: FAULT CODE DATABASE & DIAGNOSTIC WIZARD
**Goal:** Capture the highest-intent search traffic ("Victron Error 26", "Renogy E08") and close it with an AI-assisted fix flow  
**Timeline:** 2 sprints  
**Value:** The #1 unanswered need — no competitor does this well

#### Sprint 2A: Fault Code Reference Database
**New DB table: `fault_codes`**
```sql
fault_codes:
  id uuid
  product_id uuid → products.id  (nullable — some codes are brand-wide)
  brand text
  code text  (e.g. "Error 26", "E08", "F-03")
  severity "info" | "warning" | "critical" | "fatal"
  title text
  description text
  common_causes text[]
  fix_steps text[]
  affected_products text[]
  ai_enhanced boolean
  confidence_score numeric
  source_url text
  created_at, updated_at
```

**Build:**
- Seed with Victron MPPT errors (1–67), Victron MultiPlus faults, Renogy E-codes, REDARC fault lights, Outback fault codes
- New page: `/fault-codes` — searchable reference with brand filter, severity filter
- Embed fault code lookup in troubleshooting page sidebar
- `fault-code-lookup` Edge Function — accepts code string, returns structured fix + related products + community reports
- Auto-link from `experience_reports` — when a report mentions an error code, link to the fault_codes entry

**Self-Learning mechanism:**
- When community members confirm a fix worked → boost `confidence_score`
- When `experience_reports` describe new symptoms → AI extracts possible new fault codes
- Weekly AI pass: compare new community posts vs fault_codes table, flag potential new entries

#### Sprint 2B: Interactive Diagnostic Wizard
**Build:**
- New page: `/diagnose` — symptom-first diagnostic flow
- `DiagnosticWizard` component: 
  - Step 1: Pick symptom category (Not Charging / Low Power / Fault Code / Alarm / BMS Trip / etc.)
  - Step 2: Pick your component type from `user_products` OR select manually
  - Step 3: AI-guided questions — narrow to likely cause
  - Step 4: Structured fix steps + links to relevant troubleshooting sections + fault codes
  - Step 5: "Did this fix it?" → feeds back into `fault_codes.confidence_score` and `experience_reports`
- `diagnostic-wizard` Edge Function — takes symptom + component + answers, returns Claude AI diagnosis with confidence scores
- Wire "Ask My System" into diagnostic flow — users with monitoring connected get system state automatically injected

**Integration points:**
- Troubleshooting page: each issue has "Run Diagnostic" button → opens wizard pre-seeded with that issue
- ComponentShelf on learn: each owned product has "Diagnose an Issue" button
- Monitoring dashboard: anomaly detected → "Run Diagnostic" CTA

---

### PHASE 3: AI TOPIC CONTENT ENGINE
**Goal:** Replace static Electrical Basics + Deep Dive with Claude-generated content that adapts to skill level, life stage, AND your actual components  
**Timeline:** 3 sprints  
**Value:** The "moat" — no competitor can replicate this because it requires the full adaptive + component data stack

#### Sprint 3A: AI Content Generation per Topic
**Build:**
- `generate-topic-content` Edge Function — takes:
  ```
  {
    topicId: string,
    skillLevel: "beginner" | "intermediate" | "advanced" | "expert",
    lifeStage: "planning" | "building" | "living" | "troubleshooting",
    userComponents: Product[],  // from user_products
    buildType: "van" | "cabin" | "boat" | "4wd",
    depth: "simplified" | "standard" | "technical"
  }
  ```
  Returns: 3-tier content atom (scaffolded / standard / applied) with component-specific examples

- Each topic section in Electrical Basics + Deep Dive becomes a "content slot"
- Content slot tries: 1) user's cached version (if same params) 2) similar cached version 3) generate fresh
- **Cache table: `generated_content_cache`** — stores generated content by topic+params hash, TTL 30 days

- "Skip What You Know" — users mark sections as mastered → collapsed with "I know this" indicator
- Expert Reference Mode — for `skillLevel: expert` → no prose, just tables, formulas, and standards citations

**Self-Learning mechanism:**
- Section feedback on AI-generated content → retraining signal for prompt tuning
- "Was this the right depth?" feedback → adjusts `user_skill_profiles.default_depth`
- High-negative sections → flag for human review + prompt improvement

#### Sprint 3B: Build-Context Content Injection
Every section gets personalised examples using the user's ACTUAL components.

**Build:**
- `build-context-injector` Edge Function — takes content + user's system snapshot → returns content with real component names, real specs, real calculations
- Example transformation:
  - Generic: *"Your MPPT should be sized for your panel array"*
  - Personalised: *"Your Victron SmartSolar 100/30 supports up to 400W on your 12V system. Your 2× Renogy 200W array is 400W — you're right at the limit. Consider the 150/45 if you add a third panel."*
- Requires `user_products` + `products` data + `saved_setups` data

#### Sprint 3C: Unified Topic Architecture  
Migrate away from "Basics vs Deep Dive" to unified `/learn/topics/[slug]` pages.

**Build:**
- New route: `/learn/topics/[topic-slug]`
- Topics: `cable-sizing`, `battery-chemistry`, `mppt-controllers`, `inverter-sizing`, `solar-panels`, `wiring-standards`, `battery-monitoring`, `dc-dc-charging`, `fusing-protection`, `system-voltage`
- Each topic page: skill-adaptive header + 3-tier content + component shelf + related products + community Q&A for that topic + fault codes for related components
- `/electrical-basics` and `/electrical-deep-dive` redirect to relevant topic pages
- Topic pages are indexed — each one becomes a high-SEO target page

---

### PHASE 4: COMMUNITY INTEGRATION INTO LEARN
**Goal:** Surface the wealth of community knowledge (builds, Q&A, experience reports) directly inside learning content  
**Timeline:** 2 sprints  
**Value:** Turns community from a separate section into a living knowledge layer throughout the platform

#### Sprint 4A: Community Answers in Learn Sections
**Build:**
- `community-learn-overlay` — each learn section can display top-voted community answers for that topic
- `community_questions` table gets a new column: `topic_slug` — tags questions to learn topics
- When users ask in the Ask AI overlay, question is also posted to `community_questions` with the topic tag
- Section sidebar: "3 builders asked this — see their questions + answers"
- New DB table: `community_topic_links` — maps `community_questions.id` → topic_slug (AI-tagged)

#### Sprint 4B: Build Showcase in Learn  
Surface `community_builds` at relevant points in the learning journey.

**Build:**
- "Builds Like Yours" panel — uses `community_builds.system_snapshot` to find builds with similar components/voltage/type
- Shown in: `/learn` dashboard, topic pages, troubleshooting, guides
- `build-matcher` Edge Function — compares user's current system to `community_builds` JSONB snapshots, returns similarity score
- "Learn from this build" CTA on each community build — links to relevant learn modules
- Build component list extracted from `system_snapshot` → cross-referenced with `products` → generates "buy list" for builds that inspire others

#### Sprint 4C: Experience Reports as Living Content
Surface `experience_reports` directly in product sections of the Buyer's Guide and product pages.

**Build:**
- Buyer's Guide product cards show live experience report count + avg rating (already partially wired via `useExperienceStats`)
- Topic pages show "What builders say about [component type]" — pulls from `experience_reports` filtered by product category
- Experience reports feed into `spec_confidence_scores` — high volume negative reports reduce confidence, trigger review
- Weekly Edge Function: `experience-signal-processor` — scans new reports, auto-tags with product_id, topic_slug, fault_code; updates confidence scores

---

### PHASE 5: SMART MONITORING INTEGRATION  
**Goal:** "Your System is Talking — Are You Listening?" — use live monitoring data to surface proactive learning  
**Timeline:** 2 sprints  
**Value:** Transforms the platform from reference tool to active system guardian

#### Sprint 5A: Monitoring-Triggered Learning
**Build:**
- `monitoring-anomaly-detector` Edge Function — analyzes `monitoring_readings` for patterns:
  - Battery not reaching 100% SOC → surface "LiFePO4 Absorption Charging" guide
  - SOC dropping unusually fast → surface "Parasitic Draw" troubleshooting guide  
  - Voltage spikes → surface "MPPT Configuration" guide
  - Low solar yield vs expected → surface "Shading & Derating" topic
- Notifications appear in learn dashboard: "Your system data shows [X] — learn why and fix it"
- Links directly to relevant learn section + diagnostic wizard pre-filled with symptom

#### Sprint 5B: Component Health Checker
**Build:**
- New tool: `/health-check` — user uploads monitoring export (CSV or connects live)
- `component-health-analyzer` Edge Function — takes reading data, uses Claude to:
  - Score battery health (0–100)
  - Identify charging inefficiencies
  - Flag abnormal draw patterns
  - Compare to baseline for battery chemistry/age
- Output: Health Report card with personalised improvement tips linking to learn sections

---

### PHASE 6: GAMIFICATION & MASTERY SYSTEM
**Goal:** Keep users returning, completing content, and contributing quality content  
**Timeline:** 2 sprints  
**Value:** Drives retention and UGC quality

#### Sprint 6A: Build Readiness Score
**Build:**
- `build-readiness-calculator` Edge Function — combines:
  - Completed learn sections (coverage of relevant topics)
  - `user_skill_profiles` assessment score
  - Setup completeness (setups, loads, components sized)
  - Regulation compliance check (for user's region)
- Output: Build Readiness Score (0–100) with breakdown + "To improve: read X, complete Y"
- Shown on `/learn` dashboard hero area
- Unlocks "Build Ready" badge when score ≥ 80

#### Sprint 6B: Completion Certificates & Streaks
**Build:**
- Module completion certificates (PDF-printable) for completing all sections in a topic area
- Learning streaks: `user_skill_profiles` already has click tracking — add `last_active_date`, `streak_days`
- Community Points (`community_points` table already exists!) — wire to:
  - Completing learn sections (+2 pts)
  - Answering a community question (+10 pts)
  - Experience report submitted (+5 pts)
  - Report verified accurate (+15 pts)
  - Build shared (+20 pts)
- Leaderboard in community section

---

### PHASE 7: INSTALLER & PROFESSIONAL TOOLS
**Goal:** Make the platform indispensable for professional installers  
**Timeline:** 1–2 sprints  
**Value:** B2B revenue potential + content authority

**Build:**
- Installer-specific learn path (uses `community_installers` table)
- Professional reference mode: wiring standards tables, regulation citations, compliance checklists
- Client-facing materials: generate a "system summary" PDF for clients
- Installer dashboard: manage multiple client builds, share relevant learn sections with clients
- CE/certification tracking: which AS/NZS sections apply to client's build type + region

---

## 4. SELF-LEARNING DATABASE ARCHITECTURE

### The 4 Self-Update Mechanisms

#### Mechanism 1: Community Signal → Content Confidence
```
experience_reports (new) 
  → experience-signal-processor (weekly Edge Function)
    → updates spec_confidence_scores.score
    → flags products with score < 0.6 for spec review
    → creates entries in spec_pending_corrections
    → sends notification to admin
```

#### Mechanism 2: Section Feedback → Content Review Queue
```
section_feedback (negative)
  → content-feedback-processor (daily Edge Function)
    → if 3+ negative in 30 days for same section
    → creates entry in learn_requests (already exists)
    → tags with topic_slug, product_ids
    → admin dashboard shows review queue
```

#### Mechanism 3: Community Q&A → FAQ Expansion
```
community_questions (answered, high upvotes)
  → faq-distiller (weekly Edge Function)
    → Claude summarises Q&A thread
    → creates draft FAQ entry
    → queues for admin review + publish
    → once published, appears in FAQ page + relevant topic pages
```

#### Mechanism 4: Fault Code Confirmation Loop
```
diagnostic_wizard completion (did_fix_it: true/false)
  → fault-code-updater (real-time Edge Function)
    → updates fault_codes.confidence_score
    → tracks fix_success_rate per fault code
    → surfaces "This fix worked for X out of Y builders" in troubleshooting
```

---

## 5. NEW DATABASE TABLES NEEDED

| Table | Purpose | Phase |
|---|---|---|
| `product_learn_links` | Maps product_id → learn content | Phase 1 |
| `content_changelog` | Tracks content additions/updates for WhatsNew | Phase 1 |
| `fault_codes` | Searchable error code database | Phase 2 |
| `diagnostic_sessions` | Tracks wizard sessions + outcomes | Phase 2 |
| `generated_content_cache` | Caches AI-generated topic content | Phase 3 |
| `topic_sections` | Unified topic architecture | Phase 3 |
| `community_topic_links` | Tags community Q&A to learn topics | Phase 4 |
| `health_check_reports` | Stores component health analysis | Phase 5 |
| `build_readiness_scores` | Cached readiness scores per user | Phase 6 |

**Columns to ADD to existing tables:**
- `brands`: `app_name`, `app_ios_url`, `app_android_url`, `fault_code_prefix`, `support_url`, `learn_priority`
- `products`: `fault_code_prefix`, `app_name`, `setup_guide_url`, `learn_section_ids` (array)
- `user_skill_profiles`: `last_active_date`, `streak_days`, `build_readiness_score`, `completed_certifications`
- `community_questions`: `topic_slug`, `product_ids` (array), `ai_tagged_at`
- `section_feedback`: `product_id` (FK), `topic_slug`

---

## 6. NEW EDGE FUNCTIONS NEEDED

| Function | Phase | Priority |
|---|---|---|
| `product-learn-linker` | 1A | P0 |
| `experience-signal-processor` | 1C | P0 |
| `fault-code-lookup` | 2A | P0 |
| `diagnostic-wizard` | 2B | P1 |
| `generate-topic-content` | 3A | P1 |
| `build-context-injector` | 3B | P1 |
| `build-matcher` | 4B | P1 |
| `monitoring-anomaly-detector` | 5A | P2 |
| `component-health-analyzer` | 5B | P2 |
| `build-readiness-calculator` | 6A | P2 |
| `faq-distiller` | 4A | P2 |
| `content-feedback-processor` | 1B | P3 |

---

## 7. COMPETITIVE DIFFERENTIATION SUMMARY

| Feature | FarOutRide | DIYHero | Victron Pro | **Us** |
|---|---|---|---|---|
| Adaptive skill assessment | ✗ | ✗ | ✗ | **✅ Live** |
| Product database (searchable) | ✗ | ✗ | Limited | **✅ Live** |
| Component wizard (personalised sizing) | ✗ | ✗ | ✗ | **✅ Live** |
| Community builds + Q&A | Limited | ✗ | ✗ | **✅ Live** |
| Brand-specific learning paths | ✗ | ✗ | ✅ (Victron only) | **Phase 1** |
| Fault code database | ✗ | ✗ | ✅ (Victron only) | **Phase 2** |
| AI diagnostic wizard | ✗ | ✗ | ✗ | **Phase 2** |
| AI-generated adaptive content | ✗ | ✗ | ✗ | **Phase 3** |
| Community → Content feedback loop | ✗ | ✗ | ✗ | **Phase 4** |
| Monitoring-triggered learning | ✗ | ✗ | ✗ | **Phase 5** |
| Build Readiness Score | ✗ | ✗ | ✗ | **Phase 6** |

---

## 8. RECOMMENDED STARTING POINT

**Start with Phase 1A + 2A in parallel:**

Phase 1A (1–2 days) unblocks everything else — once `user_products` feeds learn recommendations, every future feature has a "personalised for your build" layer.

Phase 2A (2–3 days) captures the highest-intent search traffic NOW — people Googling "Victron Error 26" find us, not a forum post from 2018.

These two sprints together create a completely unique platform that no competitor has, built on data infrastructure you already own.

---

*Last updated: 2025*
*Document maintained alongside project development — update status column as sprints complete.*
