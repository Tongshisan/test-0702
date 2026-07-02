# Terminology & Messaging Unification Build Plan
## DIY Off-Grid Advisor — Surface: /home, /about, /features

**Date:** 2026-05-13
**Scope:** Guest homepage, About page, Features page, Community Hub, How-It-Works page, Navigation
**Objective:** Replace all user-facing "builders" (as a noun for people) with "members" / "community members" while preserving "Builder" as the subscription tier name. Fix outdated pre-launch language on How-It-Works. Add social proof and trust signals to the guest homepage.

---

## Platform Identity Summary

DIY Off-Grid Advisor is the most comprehensive off-grid solar planning platform for van lifers, RVers, boat owners, cabin dwellers, and remote property owners. It covers the full lifecycle: Learn, Plan, Build, Monitor, Live, Connect, Support — with 40+ live tools, an AI advisor (Watt) that knows your actual rig, and a community of members whose builds are visible as context for every question and answer.

**The key distinction:** "Builder" = subscription stage (like a driver's license class). "Member" = person in the community. "Build" = verb (the activity). The platform is a **member community** of people at various **build stages**.

---

## Current State Audit

### Surfaces Scanned
| Surface | Files | "Builders" as People | Severity |
|---|---|---|---|
| /home (guest) | 16 components | ~35 instances | **P0** |
| /community-hub | 6 components | ~20 instances | **P0** |
| /features | page + registry | ~8 instances + variable names | **P1** |
| /about | page | 1 instance (role title = keep) | **P2** |
| /how-it-works | page | Outdated pre-launch copy | **P1** |
| Nav | navData.ts | 1 route label (already fixed) | **P2** |

### What's Already Correct
- About page stats use "Members" correctly
- navData.ts "Nearby Members" label is correct
- TierBadge.tsx uses "Builder" correctly as a stage
- Feature descriptions that say "build-aware" (adjective) are fine
- The 7-pillar journey copy is mostly clean

### Critical Issues Found
1. **"10,000+ builders"** appears in at least 6 different homepage components — the #1 message a visitor reads
2. **ValueProposition.tsx (7 pillars)** has ~12 "builders" references in a single component
3. **How-It-Works page** still says "The full app is in development" and "Get Notified at Launch" — platform is live
4. **Feature registry** has `totalBuilders` variable, STAGE_META says "For active builders"
5. **Community Hub** component names and SEO use "Builder" for people
6. **Social proof is thin** — no member quotes on guest homepage despite claiming 10k+

---

## Sprint Plan

### Sprint T1: Homepage Terminology Sweep (P0)
**Goal:** Eliminate "builders" as a noun for people across all guest homepage components.
**Estimated:** 2-3 hours
**Files:**

| File | Changes |
|---|---|
| `WhyItWorks.tsx` | "Built for real builders" -> "Built for real people" or "Built for members"; "10,000+ builders" -> "10,000+ members" |
| `ValueProposition.tsx` | 12 instances: "Builder Hangouts" -> "Member Hangouts"; "Builder Matchmaking" -> "Member Matchmaking"; "matched with builders" -> "matched with members"; "reviews from builders" -> "reviews from members"; "community intel from builders" -> "community intel from members"; image alt text |
| `DiscoverSection.tsx` | "connect with 10,000+ off-grid builders" -> "connect with 10,000+ off-grid members" |
| `CommunityShowcase.tsx` | "builders who've been exactly where you are" -> "members"; "builders with similar setups" -> "members"; stat text already says "members" — good |
| `CommunityPulseLoggedIn.tsx` | "connect with builders like you" -> "connect with members like you" |
| `DecisionTree.tsx` | "I want to connect with other builders" -> "...other members" |
| `GuestJourney.tsx` | "Here's how 3 builders in Queensland did it" -> "...3 members"; SocialProofStrip: "Builders from 8+ countries" -> "Members from 8+ countries" |
| `HowHelpWorks.tsx` | "Answers from builders" -> "Answers from members"; "experienced builders review" -> "experienced members review" |
| `JourneyTimeline.tsx` | "Find campsites from builders who've been there" -> "...from members"; User quotes already use names only — fine |
| `SignupForm.tsx` | "Community Q&A — real builders, real answers" -> "real members, real answers" |
| `ThreePillars.tsx` | "Written by builders who made the mistakes" -> "Written by members"; "Get help from experienced builders" -> "...experienced members" |
| `WattHeroContent.tsx` | "Get answers from builders who can see your exact setup" -> "...from members" |
| `WelcomeOverlay.tsx` | "connect with 10,000+ off-grid builders" -> "...members" |

### Sprint T2: Community Hub Terminology Sweep (P0)
**Goal:** Clean community-facing components and page copy.
**Estimated:** 1-2 hours
**Files:**

| File | Changes |
|---|---|
| `community-hub/page.tsx` | SEO title/keywords: "Off-Grid Solar Builders" -> "Off-Grid Solar Members"; "Builder Spotlight" -> "Member Spotlight"; "Builder Matchmaking" -> "Member Matchmaking"; "2,400+ builders" -> "2,400+ members"; "Builder Events" -> "Member Events" |
| `BuilderSpotlight.tsx` | Component rename -> `MemberSpotlight.tsx`; all `builder` variables -> `member` |
| `BuilderMatchCard.tsx` | Component rename -> `MemberMatchCard.tsx`; all `builder` variables -> `member` |
| `CommunityPulseHeader.tsx` | "onlineBuilders" -> "onlineMembers"; "builder online" -> "member online" |
| `AiCuratedFeed.tsx` | "Builders and builds" -> "Members and builds"; "Posts from builders" -> "Posts from members" |
| `CreatePostComposer.tsx` | "2,400+ builders" -> "2,400+ members"; "right builders" -> "right members" |
| `CommunityQATab.tsx` | "real DIY builders" -> "real DIY members"; "Upgrade to Builder" -> keep (tier name is correct) |
| `EventsTab.tsx` | "Builder Events" -> "Member Events"; "learn from builders" -> "learn from members" |
| `LiveRoomShell.tsx` | "open chats with builders" -> "open chats with members" |
| `MicroCommunities.tsx` | "Victoria-based builders" -> "Victoria-based members"; "Queensland boat and 4WD builders" -> "...members" |

### Sprint T3: Features Page + Registry Cleanup (P1)
**Goal:** Fix variable names, stage descriptions, and usage count labels.
**Estimated:** 1 hour
**Files:**

| File | Changes |
|---|---|
| `features/page.tsx` | `totalBuilders` -> `totalMembers`; stat label already says "members" |
| `lib/featureRegistry.ts` | `usageCount` comment: "builders" -> "members"; STAGE_META `builder.description`: "For active builders" -> "For active members"; CATEGORY_META `community.description`: "Connect with builders" -> "Connect with members" |
| `lib/loadIntelligence.ts` | `getBuildersLikeYouLoadSuggestions` -> `getMembersLikeYouLoadSuggestions` |
| `components/feature/BuildersLikeYou.tsx` | Rename -> `MembersLikeYou.tsx`; all `builders` -> `members` |
| `components/feature/BuildersLikeYouLoads.tsx` | Rename -> `MembersLikeYouLoads.tsx`; all `builders` -> `members` |

### Sprint T4: How-It-Works Page Refresh (P1)
**Goal:** Update outdated pre-launch copy to reflect live platform.
**Estimated:** 1 hour
**File:** `how-it-works/page.tsx`

Changes:
- Remove "The full app is in development" language
- Replace "Get Notified at Launch" with "Start Building Now — Free"
- Replace "Get Early Access — Free" with "Create Free Account"
- Replace "Sign up for early access" with "Join the community"
- Remove "Coming Soon" badges from features that are now live (auto wiring diagrams, PDF reports, save multiple builds, share with installer)
- Update free tools CTA from "While You Wait" to "Free Tools"
- Update subtitle from "The full guided off-grid system designer... No engineering degree required" to active voice

### Sprint T5: Social Proof + Trust Signals (P1)
**Goal:** Add member quotes, trust badges, and real social proof to the guest homepage.
**Estimated:** 2 hours
**Files:**

| File | Changes |
|---|---|
| `WhyItWorks.tsx` | Add 3 real member quotes below the feature grid |
| `GuestJourney.tsx` | Add a "Member Stories" panel with 2-3 rotating testimonials |
| `CommunityShowcase.tsx` | Add a "Member of the Month" badge to the featured build |
| New: `MemberTestimonials.tsx` | New component: 3-column testimonial cards with member photo, name, rig type, quote, star rating |

### Sprint T6: Route Slug + Redirect (P2)
**Goal:** Align URL with terminology.
**Estimated:** 30 min
**Files:**

| File | Changes |
|---|---|
| `router/config.tsx` | Add `/nearby-members` route (keep `/nearby-builders` as redirect) |
| `navData.ts` | Already correct |

### Sprint T7: Gray Area Cleanup (P3)
**Goal:** Handle borderline cases.
**Estimated:** 30 min
**Files:**

| File | Changes |
|---|---|
| `HowItWorks.tsx` (home component) | "intermediate builders" in skill context -> "intermediate members" for consistency |
| `ThreePillars.tsx` | "Written by builders who made the mistakes" -> "Written by members" (even though they literally built things, the platform identity is "members") |

---

## Acceptance Criteria

- [ ] Zero instances of "builders" as a noun for people on /home guest surface
- [ ] Zero instances of "builders" as a noun for people on /community-hub
- [ ] `totalMembers` variable used in features page
- [ ] STAGE_META and CATEGORY_META use "members"
- [ ] How-It-Works page has no "coming soon" / "early access" / "in development" language
- [ ] All component renames (`BuildersLikeYou` -> `MembersLikeYou`, etc.) reflected in imports
- [ ] Build passes with zero errors
- [ ] `/nearby-members` route works, `/nearby-builders` redirects

---

## Post-Sprint Recommendations

1. **Update curated defaults** in `data.ts` to reference new brand-specific appliance IDs
2. **Seed `appliance_specs` database table** from the frontend presets
3. **Add RLS policy** for `appliance_specs` public read
4. **Member quotes** should eventually pull from real community posts, not mock data

---

## Risk: Medium
The component renames (`BuilderSpotlight`, `BuilderMatchCard`, `BuildersLikeYou`, `BuildersLikeYouLoads`) require careful import updates across multiple files. Missing one import will break the build.

## Mitigation
1. Use a systematic grep-after-edit to verify all imports
2. Run build check after each sprint, not just at the end
3. Do component renames in isolation (one sprint) before content edits