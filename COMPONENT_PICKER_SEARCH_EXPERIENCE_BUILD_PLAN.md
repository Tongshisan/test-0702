# Component Picker & Search Experience — Build Plan v2

## Overview
Upgrade the New Rig wizard components page and general product search to a world-class, intent-aware component selection experience that handles all three user personas: (A) help me size, (B) I know what I have, (C) I have gear but don't know what it is.

---

## Phase 0: Critical Fixes (Immediate — No New Features)

### 0.1 Inline Search: OR → AND
**Problem:** Typing "3000w renogy" returns anything matching EITHER word (Renogy panels, random 3000W items). User expects only products matching ALL tokens.
**Fix:** Change the inline search on `WizardWiringStep` so ALL tokens must match across brand + model_name fields. A result must contain every search term.
**Files:** `src/components/feature/wizard/WizardWiringStep.tsx`

### 0.2 Modal Category Tab Order
**Problem:** Modal shows: All types → Battery → Solar → Charging → Inverting → All-in-one → Monitoring. My Rig components page shows Inverting before Battery.
**Fix:** Reorder `UnifiedPickerModal` category tabs to exactly match the My Rig components page (`src/pages/components/page.tsx`) sequence.
**Files:** `src/components/feature/UnifiedPickerModal.tsx`, `src/pages/components/page.tsx`

### 0.3 Modal Search Typing Lag
**Problem:** Even with 350ms debounce, search field is sluggish and barely accepts keystrokes.
**Root cause analysis:**
- Likely full re-render of 60+ product cards on every keystroke because parent state changes and cards aren't memoized
- May also lack proper `AbortController` cancellation of in-flight edge function requests
- Synchronous `filterProductsByQuery` might be blocking the main thread on a large dataset
**Fix:**
- Wrap `ProductCard` in `React.memo` with stable props
- Separate input display state (immediate) from search query state (debounced)
- Wire `AbortController` into `supabase.functions.invoke` calls
- If needed, virtualize the results grid or cap initial render count
**Files:** `src/components/feature/UnifiedPickerModal.tsx`, `src/components/feature/picker/ProductCard.tsx`, `src/lib/productSearchFilter.ts`

---

## Phase 1: Search Intelligence (Week 1–2)

### 1.1 Natural Language Component Search
**Covers all three user personas:**
- **Persona A (size my system):** "I need to run my 2000W induction cooktop for 30 min a day" → AI parses load profile → returns compatible inverters + battery bank recommendation with explanation
- **Persona B (I know what I have):** "Renogy 3000W 12V pure sine" → maps to exact product search
- **Persona C (mystery gear):** "There's a black box with a screen showing 13.8 and red/black cables" → AI interprets as likely charge controller or battery charger

**Implementation:**
- Add a toggle on the `UnifiedPickerModal` search bar: "Classic" (default) vs "Ask AI"
- "Ask AI" mode sends the raw query to a new or upgraded edge function that:
  1. Parses intent using Claude / GPT-4
  2. Maps to product category + spec constraints (wattage, voltage, chemistry)
  3. Runs the filtered Supabase query
  4. Returns products with a 1-line "Why this works" explanation
- Leverages existing `smart-search` and `explain-wizard-results` edge functions where possible
- Sizing-mode queries that need battery bank math route through `ask-my-system` or `explain-wizard-results`
**Files:** `src/components/feature/UnifiedPickerModal.tsx`, `supabase/functions/smart-search/index.ts` (or new `nl-component-search`)

### 1.2 Relevance Scoring (System-Aware)
**Problem:** Flat result list. "Renogy 3000W" may show a random 3000W item from another brand before the actual Renogy unit.
**Fix:** Replace flat results with ranked scoring:
1. **Exact brand match** (+50 pts)
2. **Exact model substring match** (+40 pts)
3. **Voltage compatibility** (+30 pts if matches system voltage)
4. **Brand ecosystem synergy** (+20 pts if brand matches already-selected items — Renogy battery boosts other Renogy gear)
5. **Chemistry synergy** (+15 pts if battery chemistry matches charger/MPPT compatibility)
6. **Already selected in this rig** (+10 pts if same model in another position — helps when adding multiples)

Incompatible items (wrong voltage) are downranked to bottom but still visible with a red badge, not hard-filtered out. This lets users see "what they can't have" while surfacing optimal pairings first.
**Files:** `src/lib/productSearchFilter.ts`, `src/components/feature/UnifiedPickerModal.tsx`

### 1.3 Quick Specs Expand (No Prices)
**Problem:** Users must open the detail modal to compare basics like surge rating or weight.
**Fix:** Hover or keyboard-focus a product card to expand an inline spec strip showing:
- Continuous / surge wattage
- Efficiency rating (%)
- Weight & dimensions (if data available)
- 1-line compatibility verdict ("Compatible with your 12V LiFePO4 system")
- **Prices explicitly excluded**

The expand uses CSS grid animation (not a modal) so users can rapidly scan multiple items without click-in/click-out fatigue.
**Files:** `src/components/feature/picker/ProductCard.tsx`

---

## Phase 2: Compatibility & Guidance (Week 2–3)

### 2.1 Real-Time Compatibility Badges
**Problem:** Users discover incompatibility AFTER clicking into a product or after adding it.
**Fix:** Subtle color-coded badges on each result card, computed from existing validation logic:
- 🔴 "48V unit — your system is 12V" (voltage mismatch)
- 🟠 "VOC 145V — exceeds your 100V charge controller limit" (solar over-voltage)
- 🟠 "Requires lithium BMS comms — your battery is lead-acid" (chemistry mismatch)
- 🟢 "Direct fit with your Renogy battery" (brand ecosystem match)

Uses existing `src/lib/voltageFilter.ts` and wizard wiring validation logic. No new physics calculations needed.
**Files:** `src/components/feature/picker/ProductCard.tsx`, `src/lib/voltageFilter.ts`

### 2.2 Smart Empty States with Alternatives
**Problem:** "No results" is a dead end that kills momentum.
**Fix:** When search returns zero results, show a contextual suggestion powered by static rule templates + the `explain-upgrade-stage` edge function:

> *"No 5000W 12V inverters found. Consider: running two 3000W units in parallel, or upgrading to a 24V system for better high-wattage inverter options."*

> *"No MPPT charge controllers match '100A 12V'. A 60A MPPT with 800W of panels would cover most 12V van builds."*

Templates are category-aware. Suggestions include a "Show me" link that re-runs the search with the alternative query.
**Files:** `src/components/feature/UnifiedPickerModal.tsx`, `supabase/functions/explain-upgrade-stage/index.ts`

### 2.3 Keyboard-Only Navigation
**Problem:** Power users and workshop builders with greasy hands are forced to use a mouse.
**Fix:** Full keyboard control inside `UnifiedPickerModal`:
- `/` — focus search input
- `↑↓` — navigate product grid (wraps at edges)
- `Enter` — select / add component
- `Esc` — close modal
- `Tab` — cycle category filter tabs
- `←→` — move between filter tabs when search is not focused

Add a subtle hint bar at the bottom of the modal: *"↑↓ navigate · Enter select · / search · Esc close"*
**Files:** `src/components/feature/UnifiedPickerModal.tsx`, `src/hooks/useWizardKeyboard.ts` (extend existing hook)

### 2.4 Voice Search
**Placement:** Microphone icon inside the `UnifiedPickerModal` search bar, next to the barcode scanner icon.

**Flow:**
1. User taps mic icon
2. Browser `SpeechRecognition` API captures voice input
3. Transcribed text populates the search field
4. Normal search flow continues from the transcribed query
5. Show "Listening..." pulse indicator while capturing
6. If transcription fails, show "Didn't catch that — try again" with manual fallback

**Why voice matters:** Users in workshops with greasy hands, gloves, or poor lighting can speak instead of type. Natural for the "I know what I have" persona.
**Files:** `src/components/feature/UnifiedPickerModal.tsx`, `src/components/feature/VoiceInputButton.tsx` (extend existing)

---

## Phase 3: Product Identification (Week 3–4)

### 3.1 Barcode Scanner Integration
**Placement:**
- Primary: Camera/barcode icon inside the `UnifiedPickerModal` search bar, right-aligned next to the text input
- Secondary: "Scan barcode" button inside the `ManualComponentEntry` form for when users are doing manual entry

**Flow:**
1. User taps barcode icon
2. Camera opens (browser `getUserMedia` or native scanner overlay)
3. Scans UPC / EAN barcode
4. Look up code against `products` table (`barcode` or `ean` column)
5. If found → pre-fill all fields, show product card, user taps "Add to build"
6. If not found → show "Product not in database" with options: "Request this product" or "Enter manually"

**Data status:** `barcode` and `ean` columns now added to `products` table. Need to populate via admin product import or spec review workflow.
**Files:** `src/components/feature/BarcodeScanner.tsx` (extend existing), `src/components/feature/UnifiedPickerModal.tsx`, `src/components/feature/wizard/ManualComponentEntry.tsx`

### 3.2 Photo Recognition — NEW Dedicated Edge Function
**Decision:** Create a NEW `identify-product-photo` edge function. Do NOT upgrade `ocr-receipt`.
**Why a new function:**
- `ocr-receipt` is optimized for expense/receipt extraction (text-heavy, structured amounts, dates)
- Product identification needs visual form factor recognition, partial text matching, and category inference
- Different prompt engineering, different return schema
- Keeps receipt OCR untouched for its existing use case
- Can be reused in support tickets and rig building contexts without side effects

**Photo assessment (Pic 3 — Renogy Rover):** The image is clear enough. Straight-on angle, good lighting, "RENOGY" branding visible, "ROVER 40A MPPT Charge Controller" text readable, screen and button layout in frame. Vision model should identify this confidently.

**Token efficiency strategy:**
- Resize/compress images to max 512px on the longest edge before sending to the edge function
- A 512x512 image costs ~255 tokens with Claude Vision
- Total per-request cost: ~$0.002 (image + prompt + response)
- Triggered only on explicit user action (tap "Identify from photo"), not automatic
- Result cached in IndexedDB so same photo isn't re-analyzed

**Flow:**
1. User taps camera icon in modal or "Photo" option in manual entry
2. Camera opens or file picker
3. Image is resized to 512px max dimension, compressed to JPEG 80% quality
4. Sent to `identify-product-photo` edge function
5. Vision model identifies: brand, model family, category, likely specs, confidence score
6. If confidence > 0.8 → auto-populate fields, show "Is this your product?" confirmation
7. If confidence 0.5–0.8 → show top 3 guesses, user picks
8. If confidence < 0.5 → "We couldn't identify this. Try a clearer photo or enter manually."

**Files:** `supabase/functions/identify-product-photo/index.ts` (new), `src/components/feature/CameraCapture.tsx` (extend existing)

---

## Phase 4: Contextual Sizing & Community (Week 4–5)

### 4.1 Physical Sizing Preview ("Does This Fit?") — Goal-Aware
**Problem:** Users buy inverters, batteries, and solar panels that physically don't fit their designated compartments.
**Fix:** On products with dimension data, show a subtle badge ONLY when the user's wizard goal indicates they are planning or building (not for fully built rigs):
- "Fits standard Sirocco inverter compartment" (if dimensions match known compartment templates)
- "800mm long — check your overhead cabinet depth" (if longer than typical van cabinet)
- "Compact — fits most battery boxes" (if within standard battery box envelope)

**Goal-aware logic:**
- Read `wizard_intent` / `goal` from the current rig/build context
- If goal = "planning a build" or "upgrading existing" → show sizing badges
- If goal = "documenting what I already have" or "audit existing rig" → hide sizing badges (user already has it fitted)
- Users can also enter their own compartment dimensions once, and the system remembers them per rig

**Data status:** `dimensions_mm` (text, e.g. "500 x 300 x 150") and `weight_kg` already exist on `products`. Parse `dimensions_mm` into L×W×H for comparison. No schema changes needed.
**Files:** `src/components/feature/picker/SizeChip.tsx` (extend existing), `src/lib/productSearchFilter.ts`

### 4.2 Community Proof on Product Cards
**Status:** APPROVED — but NO fabricated numbers.
**Implementation:**
- Build the UI component with placeholder structure on each `ProductCard`
- If `community_build_count = 0` or `component_selection_count = 0`, show a blank / grayed-out / collapsed state (not hidden, just ready for data)
- When volume reaches threshold (>10 builds), data auto-populates from `component_selections` and `community_rigs` aggregation queries
- Examples of future states:
  - "Used in 142 van builds"
  - "#1 pick for 12V systems"
  - "Chosen by 89% of builders with 200Ah+ battery banks"
**Files:** `src/components/feature/picker/ProductCard.tsx`

---

## Rejected Items (Documented for Reference)

| Item | Reason |
|------|--------|
| Search history | Rigs aren't added frequently enough to justify the UI clutter |
| Prices in quick specs | Explicitly excluded per user request |
| Fabricated community numbers | UI is skeleton-ready but shows blank until real volume exists |
| Upgrade `ocr-receipt` for photos | Receipt OCR stays untouched; new `identify-product-photo` function handles product recognition |
| Sizing badges for already-built rigs | Only shown when wizard goal = planning/building, hidden for audit/documenting goals |

---

## Technical Debt to Address

1. **AbortController for edge functions** — `supabase.functions.invoke()` doesn't automatically cancel in-flight requests. Need to pass an `AbortController.signal` and handle `AbortError` gracefully.
2. **Unified filtering engine** — `WizardWiringStep` inline search and `UnifiedPickerModal` search should share the same filtering/ranking logic to prevent drift. Consider extracting to a shared hook.
3. **Product card memoization** — `ProductCard` currently likely re-renders on every parent state change. Wrap with `React.memo` and audit prop stability.
4. **Vision model token efficiency** — All product photos resized to 512px max edge and JPEG 80% before sending to `identify-product-photo`. Keeps per-request cost under ~$0.002.

---

## Data Dependencies & Status

| Feature | Data Need | Status | Action Required |
|---------|-----------|--------|-----------------|
| Physical sizing | `dimensions_mm` (text), `weight_kg` (numeric) on `products` | ✅ EXISTS | Parse `dimensions_mm` string into L×W×H |
| Barcode scan | `barcode` (text), `ean` (text) on `products` | ✅ ADDED | Populate via admin product import or spec review workflow |
| Community proof | Aggregated counts from `component_selections` × `community_rigs` | Low volume | UI built ready; populate when threshold crossed |
| System-aware ranking | Brand ecosystem map / `product_capabilities` relationships | Partial | Use existing `product_capabilities` table |
| Vision recognition | `identify-product-photo` edge function | Needs build | Create new function, resize images to 512px |
| Goal-aware sizing | `wizard_intent` / `goal` from rig/build context | Partial | Read from existing wizard state context |

---

## Files to Touch (Implementation Reference)

- `src/components/feature/wizard/WizardWiringStep.tsx` — AND search fix
- `src/components/feature/UnifiedPickerModal.tsx` — tab order, sluggishness, NL toggle, keyboard nav, empty states, voice search
- `src/components/feature/picker/ProductCard.tsx` — compatibility badges, quick specs expand, community skeleton, memoization
- `src/lib/productSearchFilter.ts` — relevance scoring, system-aware ranking
- `src/lib/voltageFilter.ts` — compatibility badge calculations
- `src/hooks/useWizardKeyboard.ts` — extend for modal keyboard shortcuts
- `supabase/functions/search-products/index.ts` — edge function query improvements
- `supabase/functions/smart-search/index.ts` — NL search routing (or new `nl-component-search`)
- `supabase/functions/explain-upgrade-stage/index.ts` — smart empty state content
- `supabase/functions/identify-product-photo/index.ts` — NEW: visual product identification
- `src/components/feature/BarcodeScanner.tsx` — extend for product lookup
- `src/components/feature/VoiceInputButton.tsx` — extend for modal search
- `src/components/feature/CameraCapture.tsx` — extend for product photo flow
- `src/pages/components/page.tsx` — reference tab order for alignment

---

## Execution Order

1. **Phase 0** — Critical fixes only (AND search, tab order, typing lag). No new UI.
2. **Phase 1** — Natural language toggle, relevance scoring, quick specs expand.
3. **Phase 2** — Compatibility badges, smart empty states, keyboard nav, voice search.
4. **Phase 3** — Barcode scanner, photo recognition (new edge function).
5. **Phase 4** — Physical sizing (goal-aware), community proof skeleton.

---

## Decisions Log

| Decision | Rationale |
|----------|-----------|
| New `identify-product-photo` function vs upgrading `ocr-receipt` | Different domains (product ID vs expense extraction), different prompts/schemas, keeps receipt OCR untouched, reusable in support + rig building |
| Voice search approved | Workshop context: greasy hands, gloves, poor lighting. Natural for "I know what I have" persona. Browser SpeechRecognition API, zero backend cost. |
| Photo resize to 512px before vision model | Keeps token count ~255 per image, total request ~$0.002. Explicit user action only, not automatic. |
| Sizing badges goal-aware | People with fully built rigs don't need fit warnings. Only show when wizard goal = planning/building/upgrading. |
| Community proof with blank states | No fabricated numbers. UI skeleton ready, auto-populates when real volume crosses threshold. |
| AND search (not OR) | "3000w renogy" must match BOTH terms. Each token hits brand OR model_name, but ALL tokens must be satisfied. |