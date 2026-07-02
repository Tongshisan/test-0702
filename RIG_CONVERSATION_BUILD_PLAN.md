# Rig Conversation System — Comprehensive Build Plan

## Overview

The rig conversation is the foundational onboarding experience that captures everything needed to create a useful, accurate rig profile in under 3 minutes. It is the single most important flow in the entire platform — every other feature (dashboard, Watt, component wizard, trip planner, community, learn) depends on the data it captures.

**Goal:** Create a rig profile that is immediately useful, then make it progressively more accurate over time.

---

## Core Philosophy

1. **If we can't use it to give value in the first 5 minutes, it doesn't belong in the first run**
2. **Pre-fill = suggest, not assume** — inherited values always get a confirm step
3. **The rig is the heart of the platform** — dashboard, Watt, tools, community, learn all depend on it
4. **Health score is the motivation engine** — show users exactly what each piece of data unlocks
5. **Knowledge level is persistent per person, not per rig**

---

## Phase 1: The Rig Conversation Wizard

### Component: `RigConversationWizard`

A full-screen, step-by-step wizard that replaces `NewSystemModal` for first-time users and runs alongside it for subsequent rigs.

#### Step 1: Welcome + "Why Your Rig Matters"

**Purpose:** Set context and motivation.

**Content:**
> *"Your rig is the heart of everything here."*
>
> *"Your dashboard, Watt's advice, component recommendations, trip planning, and community matching all use your rig data. The more accurate it is, the more useful everything becomes."*
>
> *"Let's get it set up — takes about 3 minutes."*

**UI:**
- Large illustration (rig type agnostic)
- 3 bullet points showing what the rig unlocks
- "Start" button (primary CTA)
- "Skip for now" (secondary, dismisses to dashboard with 0% health score)

**Data captured:** None (framing only)

---

#### Step 2: Rig Type

**Question:** *"What type of rig are you building or already have?"*

**Options:**
- Van (campervan, sprinter, transit)
- 4WD / Ute (canopy, tray, rooftop tent)
- Caravan / RV (towable, motorhome)
- Boat / Marine
- Cabin / Tiny Home
- Shed / Workshop
- Other (free text)

**UI:**
- Large icon cards, 2-column grid
- Each card shows: icon, label, brief description
- Hover/selected state with type color

**Data captured:** `system_type`

**Smart defaults triggered:** Load profile template, voltage suggestion, component defaults

---

#### Step 3: Rig Name

**Question:** *"What are you calling it?"*

**UI:**
- Text input with character limit (30 chars)
- Suggested names based on rig type (e.g., "Blue Beast", "The Wanderer", "Weekend Warrior")
- Auto-generated fallback: "My [Type]" if skipped
- Shows: "This name appears everywhere — your dashboard, Watt's responses, community posts"

**Data captured:** `name` (nickname)

---

#### Step 4: Location

**Question:** *"Where are you based?"*

**Smart detection flow:**
1. Silently request browser geolocation permission
2. If granted → reverse geocode to country + state/region
3. Show: *"Looks like you're in [NSW, Australia] — is that right?"*
   - Yes → pre-fill, move on
   - No / close → show manual search field
4. If denied or fails → show manual search immediately

**Manual search:**
- Text input with autocomplete against region database
- Shows country flag, state/region name
- "Can't find it? Type your nearest city"

**UI:**
- Map pin illustration
- Detected location card (if available)
- Search field with fuzzy matching
- "Why we need this" tooltip: sun hours, climate, regional pricing, theme

**Data captured:** `location_country`, `location_sub_region` (state/province), `location_name` (city/area)

**Triggers:** Theme palette suggestion on completion

---

#### Step 5: Build Status

**Question:** *"Is this a new build you're planning, something you already have, or a second-hand rig?"*

**Options:**
- **New build / planning** → "Let's design this together"
- **Already have it (built by me or professionally)** → "Tell us what you've got"
- **Second-hand / not sure what's in it** → "Let's figure out what's in it"

**UI:**
- 3 large cards with icons
- Each shows a brief description of what happens next
- This is a **routing signal** — same data capture, different framing

**Data captured:** `build_status` (planning | built | second_hand)

**Impact on subsequent questions:**
- Voltage question branches based on this
- Post-wizard default path changes
- Language in Watt and dashboard adapts

---

#### Step 6: Knowledge Level

**Question:** *"How comfortable are you with off-grid electrical?"*

**Options:**
1. **Just getting started** — "I'm learning as I go"
2. **I know the basics** — "I understand batteries, solar, and charge controllers"
3. **Pretty experienced** — "I can read specs and size a system myself"

**UI:**
- 3 vertical cards with icons
- Each shows 2-3 examples of what that level means
- "Not sure? Pick 'Just getting started' — you can always change it later"

**Data captured:** `knowledge_level` → saved to `profiles.knowledge_level` (persistent per user)

**System-wide impact:**
| Area | Beginner | Intermediate | Advanced |
|---|---|---|---|
| Learn content | Shows "Basics first" path, glossary expanded | Standard path, glossary on hover | Deep dive by default, skips basics |
| Component Wizard | Simplified steps, explains why | Standard flow | Advanced options visible, faster nav |
| Watt responses | Explains terms, uses analogies | Technical but accessible | Direct, spec-focused |
| Tooltips | Always visible, detailed | On hover, concise | Minimal or hidden |
| Dashboard | Shows "what to do next" prominently | Shows progress, less coaching | Data density, raw numbers |
| Loads page | Suggests common items with explanations | Standard item list | Power-user features, bulk edit |

**Progressive evolution:**
- After 3 learn modules completed → prompt: "You're picking this up fast — want more advanced content?"
- Watt detects technical questions → quietly bump level
- User can manually adjust in profile anytime

---

#### Step 7: Power Intent

**Question:** *"What are you planning to power?"*

**Options:**
- **DC only** — "Lights, fridge, phone charging, 12V devices only"
- **DC + some AC** — "Occasional laptop, small appliances via inverter"
- **Full off-grid** — "Fridge, cooking, heating, full household AC loads"
- **Not sure yet** — "We'll help you figure this out"

**UI:**
- 4 cards with icons and brief load examples
- "Not sure" gets a gentle follow-up: "No worries — we'll start with DC-only and you can expand later"

**Data captured:** `power_mode` (dc-only | ac-dc | full-off-grid | unsure)

**Impact:**
- Determines default load profile (DC-only loads vs full combo)
- Triggers inverter recommendation in component wizard
- Sets system complexity score

**For subsequent rigs:**
- Pre-fill from active rig's power intent
- Ask: *"Your [Van Name] is DC + AC — same for this one?"*
- Yes → copy, No → ask again

---

#### Step 8: Voltage

**Question branches by build status:**

**If "New build / planning":**
> *"What voltage are you planning to run?"*
> - 12V / 24V / Help me decide
> - "Help me decide" → recommendation based on rig type + power intent
>   - Van/4WD/ute/marine + DC only → suggest 12V
>   - Cabin/shed + full off-grid → suggest 24V
>   - "12V gives you the widest component choice. 24V is more efficient for larger builds."

**If "Already have it" or "Second-hand":**
> *"What voltage is your current system?"*
> - 12V / 24V / Not sure yet
>
> If "Not sure yet":
> *"Here's how to check:"*
> - "Look at your battery label — it'll say 12V or 24V"
> - "Count the batteries: one = usually 12V, two wired together = might be 24V"
> - "Check your inverter — voltage is printed on it"
> - "Take a photo and we'll help you figure it out" (links to express build intake)
>
> **We do NOT guess.** Flag as `voltage_unknown` and surface a nudge later.

**UI:**
- 2-3 large buttons
- "Help me decide" or "Not sure" expands into guidance panel
- For existing rigs: collapsible "How to check" accordion

**Data captured:** `voltage` (12 | 24 | unknown)

---

#### Step 9: Brand Preferences (Optional)

**Question:** *"Any brands you're already thinking about or have installed?"*

**UI:**
- Free text input with fuzzy matching
- As user types, show inline suggestions from brands database
- Selected brands appear as dismissable pills
- Max 5 brands
- "Skip this step" — genuinely optional

**Example flow:**
```
Type a brand name...
[victron    ×] [renogy    ×]

Suggestions: "Redarc", "BMPRO", "Enerdrive", "Projecta"
```

**Data captured:** `brand_interests` → saved to `profiles.brand_interests` (JSONB array)

**For subsequent rigs:**
- Pre-fill from profile's `brand_interests`
- Ask: *"Same brands as your other rig, or different?"*
- Same → keep, Different → clear and re-enter

---

### Completion Screen

**Header:** *"Your [Rig Name] is in the system!"*

**Summary card:**
- Rig type icon + name
- Location
- Voltage
- Power intent
- Knowledge level
- Brands (if any)
- **Health score: ~40%** with explanation: *"Add your battery and solar details to get to 100%"*

**Three routing paths:**

| Path | Label | Description | Default for |
|---|---|---|---|
| 1 | **Review your loads** | "We've pre-loaded typical [van] loads — edit anything that doesn't match" | New build + beginner |
| 2 | **Add your equipment** | "Log your battery, solar, inverter, and other gear" | Existing rig / experienced |
| 3 | **See your dashboard** | "Get the full picture of what's set up and what's missing" | Second-hand / unsure |

**Smart default routing:**
- New build + beginner → default to "Review your loads"
- New build + experienced → default to "Add your equipment"
- Existing rig → default to "Add your equipment"
- Second-hand / unsure → default to "See your dashboard"

**Theme suggestion (if applicable):**
> *"You're based in [Western Australia] — want to switch to the Pilbara Red theme? It's designed for your region."*
> - [Switch theme] [Keep current]

**Active rig selection (if 2nd+ rig):**
> *"Which rig should be your active one?"*
> - [○] Keep "[Old Rig]" active
> - [●] Switch to "[New Rig]"
> - "You can switch anytime from the top nav"

---

## Phase 2: Smart Load Pre-population

### Component: `SmartLoadSeeder`

**Trigger:** Wizard completion

**Logic:**
1. Look up `TYPE_DEFAULT_LOADS` for the rig type
2. Filter by power intent:
   - DC only → only `isDc: true` items
   - DC + AC / full off-grid → all items
3. Create load profile entries in `system_loads` table
4. Show banner on loads page: *"These are typical [van] loads based on what the community uses. Edit anything that doesn't match your setup."*

**Data source:** `src/lib/smartDefaults.ts` — already exists, needs power-intent filtering added

**UI on loads page:**
- Pre-populated list with "community default" badge
- Each item editable inline
- "Remove all and start fresh" option
- "Add more loads" button

---

## Phase 3: Active Rig Management

### Data Model

**New field on `profiles`:**
```sql
ALTER TABLE profiles ADD COLUMN active_system_id TEXT DEFAULT NULL;
```

**Rules:**
- If user has 1 rig → it's automatically active, `active_system_id` = that rig's ID
- If user has 2+ rigs → `active_system_id` is set at creation time (or can be changed)
- All rig-context features read from `active_system_id`

### Component: `ActiveRigSelector`

**Location:** Top nav bar (compact dropdown)

**UI:**
```
[🚐 Blue Beast ▼]
  ├─ 🚐 Blue Beast (active)
  ├─ 🏠 The Cabin
  ├─ ─────────────
  └─ + Add new rig
```

**Behaviour:**
- Click to switch active rig
- Switching reloads dashboard context
- Watt immediately knows the new rig
- All calculators use new rig's data

### Component: `RigContextBar`

**Location:** Below top nav on relevant pages

**Shows:**
- Active rig name + type icon
- Quick stats: voltage, location, health score
- "Switch rig" link

---

## Phase 4: Health Score System

### Scoring Breakdown

| Data Point | Points | Cumulative | Why It Matters |
|---|---|---|---|
| Rig type + name | 10% | 10% | Identity for all features |
| Location | 10% | 20% | Solar estimates, climate, pricing |
| Voltage confirmed | 10% | 30% | Every calculation depends on this |
| Power intent | 10% | 40% | Load profile, inverter need |
| Battery specs (Ah, chemistry) | 15% | 55% | Health score, autonomy calc |
| Solar panels (watts, qty) | 15% | 70% | Generation estimate |
| Loads entered | 15% | 85% | Energy balance, trip viability |
| Charge controller | 10% | 95% | Efficiency, compatibility |
| Panel tilt / shade | 5% | 100% | Precise solar estimates |

**After wizard:** score = 40% (type, name, location, voltage, power intent)

### Component: `HealthScoreCard`

**Location:** Dashboard, rig detail page

**UI:**
- Circular progress ring with percentage
- Color coding:
  - 0-30%: amber ("Getting started")
  - 31-60%: yellow ("Building out")
  - 61-85%: green ("Looking good")
  - 86-100%: emerald ("Fully loaded")
- Expandable breakdown showing each data point and its status
- "What's missing?" list with one-click actions

### Component: `ProgressiveCaptureNudges`

**Location:** Dashboard, inline in tools

**Example nudge:**
```
┌─────────────────────────────────────────────┐
│  💡 Quick win                               │
│  Add your battery specs → health score      │
│  jumps from 40% to 55%                      │
│  [Add now] [Later]                          │
└─────────────────────────────────────────────┘
```

**Rules:**
- One nudge at a time, dismissable
- Never block the user from using a tool
- Each nudge explains the value of the data
- Takes under 30 seconds to provide
- After dismissal, next nudge appears on next visit

---

## Phase 5: Theme Suggestion System

### Logic

1. After wizard completion, check if suggested palette for region differs from current
2. If yes, show single non-blocking prompt
3. Two buttons: "Switch theme" / "Keep current"
4. If switched → apply immediately, save to `profiles.theme_palette`

### Component: `ThemeSuggestionModal`

**UI:**
```
┌─────────────────────────────────────────────┐
│  🎨 Theme suggestion                          │
│                                             │
│  You're based in Western Australia            │
│                                             │
│  [Pilbara Red preview swatch]               │
│                                             │
│  Want to switch to the Pilbara Red theme?   │
│  It's designed for your region.               │
│                                             │
│  [Switch theme]      [Keep current]         │
│                                             │
│  You can always change it in your profile   │
└─────────────────────────────────────────────┘
```

---

## Phase 6: Subsequent Rig Flow

### Inheritance Logic

When user clicks "Add new rig" and already has 1+ rigs:

| Field | Source | Behaviour |
|---|---|---|
| Knowledge level | `profiles.knowledge_level` | Pre-filled, hidden (no question) |
| Location | Active rig's location | Pre-filled, ask: "Same area?" |
| Power intent | Active rig's `power_mode` | Pre-filled, ask: "Same for this one?" |
| Voltage | None | Always ask (no assumption) |
| Brands | `profiles.brand_interests` | Pre-filled, ask: "Same brands?" |
| Rig type | None | Always ask |
| Rig name | None | Always ask |

**UI difference:**
- Steps that are pre-filled show a compact "confirm" card instead of the full question
- "Same as [Van Name]?" with Yes/No toggle
- If No → expand to full question

---

## Phase 7: Integration Points

### With Dashboard
- Health score is primary metric
- "What's missing" drives nudges
- Active rig context changes all widgets

### With Watt
- First interaction after wizard: *"Watt now knows about your [van] in [NSW]. Ask me anything."*
- All responses use active rig's data as context
- Voltage unknown → Watt asks gently before answering

### With Component Wizard
- Pre-fills from rig data: voltage, power intent, location (sun hours)
- Brand interests rank component recommendations
- Knowledge level controls explanation depth

### With Learn
- Knowledge level filters content difficulty
- Rig type surfaces relevant guides first
- Beginners see "Basics first" path

### With Trip Planner
- Location drives default destination suggestions
- Power intent + loads drive viability calculations
- Active rig is the default for all trip planning

### With Community
- Rig type + location match users to "builders like you"
- Active rig shown on community posts
- Health score contributes to "build completeness" badge

---

## Phase 8: Data Model Changes

### `profiles` table (already exists, needs additions)

```sql
-- Already exists:
-- knowledge_level (text)
-- theme_palette (text)
-- brand_interests (jsonb)

-- Add:
ALTER TABLE profiles ADD COLUMN active_system_id TEXT DEFAULT NULL;
ALTER TABLE profiles ADD COLUMN wizard_completed_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;
ALTER TABLE profiles ADD COLUMN rig_count INTEGER DEFAULT 0;
```

### `saved_systems` table (already exists)

```sql
-- Already has most fields. Ensure these are populated:
-- build_status (planning | built | second_hand)
-- primary_use (dc-only | ac-dc | full-off-grid | unsure)
-- knowledge_level (beginner | intermediate | advanced)
-- location_hint (text — city/area name)
```

### New table: `system_loads` (may already exist)

Stores pre-populated and user-edited loads per system.

```sql
CREATE TABLE IF NOT EXISTS system_loads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id TEXT NOT NULL REFERENCES saved_systems(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  name TEXT NOT NULL,
  watts INTEGER NOT NULL,
  hours_per_day NUMERIC NOT NULL,
  qty INTEGER DEFAULT 1,
  category TEXT,
  is_dc BOOLEAN DEFAULT true,
  is_default BOOLEAN DEFAULT false, -- true if from community defaults
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
```

---

## Phase 9: Edge Functions

### `location-smart-defaults` (already exists)

Enhance to:
- Accept rig type + power intent
- Return filtered load defaults
- Return voltage recommendation

### New: `rig-health-score`

Input: system_id
Output: { score, breakdown, missing_items, next_best_action }

Calculates health score based on completeness of rig data.

### New: `wizard-completion-handler`

Input: all wizard answers
Output: { system_id, health_score, preloaded_loads_count, theme_suggestion }

Orchestrates:
1. Create system record
2. Pre-populate loads
3. Set active system (if first rig)
4. Update profile knowledge_level
5. Return health score and next steps

---

## Phase 10: Analytics & Tracking

### Events to Track

| Event | When | Data |
|---|---|---|
| `wizard_started` | User begins rig conversation | source (signup, nav, nudge) |
| `wizard_step_viewed` | Each step shown | step_id, step_number |
| `wizard_step_completed` | Step submitted | step_id, answer_value |
| `wizard_step_skipped` | Step skipped | step_id |
| `wizard_completed` | All steps done | total_time_ms, rig_type, source |
| `wizard_abandoned` | Closed before completion | last_step, time_spent_ms |
| `load_preloaded` | Community defaults loaded | rig_type, power_mode, item_count |
| `load_edited` | User modifies a preloaded load | action (edit, delete, add) |
| `health_score_changed` | Score increases | old_score, new_score, trigger |
| `theme_switched` | Theme changed via suggestion | old_theme, new_theme, source |
| `active_rig_changed` | User switches active rig | old_rig_id, new_rig_id |
| `progressive_nudge_shown` | Nudge displayed | nudge_type, missing_data |
| `progressive_nudge_clicked` | User acts on nudge | nudge_type, action |
| `progressive_nudge_dismissed` | User dismisses nudge | nudge_type |

---

## Build Order & Priorities

### Sprint 1: Core Wizard
1. `RigConversationWizard` component (all 9 steps)
2. Location detection with confirm/override
3. Knowledge level capture + profile persistence
4. Voltage branching by build status
5. Brand fuzzy input component
6. Completion screen with 3 routing paths

### Sprint 2: Smart Defaults & Active Rig
1. Power-intent-aware load pre-population
2. `SmartLoadSeeder` integration
3. `active_system_id` field + migration
4. `ActiveRigSelector` in top nav
5. `RigContextBar` component

### Sprint 3: Health Score & Progressive Capture
1. `HealthScoreCard` component
2. Health score calculation logic
3. `ProgressiveCaptureNudges` system
4. Dashboard integration
5. "What's missing" breakdown

### Sprint 4: Theme & Polish
1. `ThemeSuggestionModal`
2. Region-to-palette mapping
3. Subsequent rig inheritance flow
4. Analytics events
5. Edge function: `rig-health-score`
6. Edge function: `wizard-completion-handler`

### Sprint 5: Integration & Watt
1. Watt context greeting after wizard
2. Component wizard pre-fill from rig
3. Learn content filtering by knowledge level
4. Trip planner default to active rig
5. Community "builders like you" matching

---

## Success Metrics

| Metric | Target | Measurement |
|---|---|---|
| Wizard completion rate | >75% | `wizard_completed / wizard_started` |
| Avg. time to complete | <3 minutes | `wizard_completed.total_time_ms` |
| Load pre-population edit rate | >60% | `load_edited / load_preloaded` |
| Health score reaching 60%+ | >50% within 7 days | `health_score >= 60` within 7 days of wizard |
| Progressive nudge click-through | >30% | `nudge_clicked / nudge_shown` |
| Active rig switch rate (multi-rig) | >20% use the switcher | `active_rig_changed` events |
| Theme suggestion acceptance | >40% | `theme_switched / theme_suggested` |

---

## Risk Mitigation

| Risk | Mitigation |
|---|---|
| Users abandon wizard mid-flow | Allow resume from any step; save progress to localStorage |
| Location detection fails gracefully | Always have manual fallback; never block on GPS |
| Voltage unknown for existing rigs | Flag clearly; don't guess; nudge with photo help |
| Multiple rigs confuse users | Clear active rig indicator; explicit switcher |
| Health score feels punitive | Frame positively: "40% — here's what each addition unlocks" |
| Brand input is frustrating | Fuzzy matching + suggestions; genuinely optional |
| Theme suggestion is annoying | One-time only; dismissible; never shown again if declined |

---

## Files to Create / Modify

### New Files
- `src/components/feature/RigConversationWizard.tsx` — main wizard
- `src/components/feature/RigConversationStep.tsx` — reusable step wrapper
- `src/components/feature/BrandFuzzyInput.tsx` — brand text input with fuzzy matching
- `src/components/feature/LocationDetectField.tsx` — GPS + manual location input
- `src/components/feature/HealthScoreCard.tsx` — health score display
- `src/components/feature/ProgressiveNudge.tsx` — single nudge card
- `src/components/feature/ActiveRigSelector.tsx` — top nav dropdown
- `src/components/feature/RigContextBar.tsx` — context bar below nav
- `src/components/feature/ThemeSuggestionModal.tsx` — theme prompt
- `src/components/feature/WizardCompletionScreen.tsx` — completion screen
- `src/hooks/useRigHealthScore.ts` — health score calculation
- `src/hooks/useActiveRig.ts` — active rig management
- `src/hooks/useWizardProgress.ts` — save/resume wizard progress
- `src/lib/wizardData.ts` — wizard question definitions, defaults
- `src/lib/brandDatabase.ts` — fuzzy-matching brand list
- `supabase/functions/rig-health-score/index.ts` — health score edge function
- `supabase/functions/wizard-completion-handler/index.ts` — completion orchestration

### Modified Files
- `src/pages/my-systems/components/NewSystemModal.tsx` — replace for first run, augment for subsequent
- `src/pages/my-systems/page.tsx` — integrate wizard trigger
- `src/pages/dashboard/page.tsx` — health score, nudges, active rig context
- `src/pages/home/components/Navbar.tsx` — add active rig selector
- `src/lib/smartDefaults.ts` — add power-intent filtering
- `src/lib/systemData.ts` — add build_status, primary_use fields
- `src/contexts/AuthContext.tsx` — expose knowledge_level
- `src/hooks/useLocationDetection.ts` — enhance for wizard use

---

## Summary

This build plan covers the complete rig conversation system from first-run wizard through progressive data capture, active rig management, health scoring, and full platform integration. The wizard is the foundation — everything else builds on the data it captures.

**The north star:** A user should have a useful, personalized rig profile in under 3 minutes, and a 100% complete profile within their first week of usage — driven by clear value at every step.