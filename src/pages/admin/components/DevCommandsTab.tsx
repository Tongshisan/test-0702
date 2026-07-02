import { useState, useCallback, useRef } from "react";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ──────────────────────────────────────────────────────────────────
export type DevPriority = "critical" | "high" | "medium" | "low";

export interface DevCommand {
  id: string;
  label: string;
  desc: string;
  category: string;
  priority: DevPriority;
  /** If set, this command targets a specific page route */
  targetRoute?: string;
  /** If set, this command targets a specific page label */
  targetPage?: string;
  /** The full structured prompt the AI needs to execute this command */
  prompt: string;
}

// ── Priority config ────────────────────────────────────────────────────────
const PRIORITY_CONFIG: Record<DevPriority, {
  label: string; icon: string; color: string; bg: string; border: string; dot: string;
}> = {
  critical: { label: "Critical", icon: "ri-alarm-warning-line",  color: "text-[var(--color-danger)]",   bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",    dot: "bg-[var(--color-danger)]" },
  high:     { label: "High",     icon: "ri-arrow-up-line",       color: "text-[#f97316]", bg: "bg-[#f97316]/10",  border: "border-[#f97316]/25",  dot: "bg-[#f97316]" },
  medium:   { label: "Medium",   icon: "ri-subtract-line",       color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",  dot: "bg-[var(--color-warning)]" },
  low:      { label: "Low",      icon: "ri-arrow-down-line",     color: "text-[var(--color-ink-faint)]",  bg: "bg-[var(--color-surface-alt)]",       border: "border-[var(--color-border)]",      dot: "bg-[var(--color-border)]" },
};

// ── Category config ────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<string, { icon: string; color: string }> = {
  "UX Audit":             { icon: "ri-eye-line",              color: "text-[var(--color-info)]" },
  "Flow Optimisation":    { icon: "ri-route-line",            color: "text-[var(--color-accent)]" },
  "Performance":          { icon: "ri-speed-line",            color: "text-[var(--color-success)]" },
  "Design Consistency":   { icon: "ri-palette-line",          color: "text-pink-400" },
  "SEO & Content":        { icon: "ri-search-eye-line",       color: "text-[var(--color-warning)]" },
  "Feature Completeness": { icon: "ri-checkbox-circle-line",  color: "text-[#f97316]" },
  "Redesign Review":      { icon: "ri-layout-masonry-line",   color: "text-teal-400" },
};

// ── All dev commands ───────────────────────────────────────────────────────
export const DEV_COMMANDS: DevCommand[] = [

  // ── UX Audit ──────────────────────────────────────────────────────────
  {
    id: "ux-empty-states",
    label: "Audit empty states — all pages",
    desc: "Find every page/component that shows nothing when data is empty. Add helpful empty state UI with icon, message, and CTA.",
    category: "UX Audit",
    priority: "high",
    prompt: `## Dev Command: Audit Empty States — All Pages

Scan every page in src/pages/ for components that render empty lists, empty arrays, or zero-result states with no UI feedback.

For each one found:
1. Add an empty state container with: a relevant Remix Icon (ri-inbox-line or similar), a short friendly message, and a CTA button where appropriate
2. Style consistently: centered, icon ~40px, muted text, optional action button in orange (#f97316)
3. Pages to prioritise: /loads, /my-systems, /community, /price-tracker, /build-journal, /saved-quotes, /notifications, /usage-tracker

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "ux-loading-states",
    label: "Audit loading states — all async fetches",
    desc: "Find every async data fetch with no spinner or skeleton. Add consistent loading UI across the app.",
    category: "UX Audit",
    priority: "high",
    prompt: `## Dev Command: Audit Loading States — All Async Fetches

Scan every page in src/pages/ for useEffect/supabase fetches that have no loading indicator.

For each one found:
1. Add a loading state variable if missing
2. Show a skeleton or spinner while loading — use a consistent pattern: a centered ri-loader-4-line with animate-spin in text-white/30, or skeleton bars using bg-white/8 rounded-lg animate-pulse
3. Ensure the loading state is cleared on both success and error

Pages to prioritise: /loads, /my-systems, /community, /price-tracker, /component-wizard, /setup, /battery-bank

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "ux-error-states",
    label: "Audit error states — all fetches and form submits",
    desc: "Find every fetch/submit with no error handling UI. Add toast or inline error messages.",
    category: "UX Audit",
    priority: "high",
    prompt: `## Dev Command: Audit Error States — All Fetches and Form Submits

Scan every page in src/pages/ for supabase fetches and form submissions that have no error handling UI.

For each one found:
1. Add error state variable if missing
2. Show an inline error message or use the existing ToastContext to show a toast
3. Error messages should be human-readable, not raw Supabase error codes
4. For form submits: show the error inline below the submit button

Pages to prioritise: /loads, /my-systems, /community, /setup, /profile, /build-journal, /price-tracker

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "ux-mobile-responsive",
    label: "Audit mobile responsiveness — all pages",
    desc: "Scan all pages for layout breakpoints. Flag any missing mobile fallbacks, hamburger menus, stacked layouts.",
    category: "UX Audit",
    priority: "medium",
    prompt: `## Dev Command: Audit Mobile Responsiveness — All Pages

Scan every page in src/pages/ for responsive layout issues.

Check for:
1. Any fixed-width containers without responsive overrides (e.g. w-[800px] with no md: breakpoint)
2. Horizontal flex rows that don't stack on mobile (add flex-col sm:flex-row or flex-col lg:flex-row)
3. Navigation bars that don't collapse to a hamburger on mobile
4. Tables or grids that overflow on small screens
5. Text that's too large or too small on mobile

For each issue found, apply the correct responsive Tailwind classes following the project's desktop-first approach.

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "ux-tooltips",
    label: "Audit tooltips and help text — technical fields",
    desc: "Every technical input field should have a contextual help icon with a tooltip explaining what it means.",
    category: "UX Audit",
    priority: "medium",
    prompt: `## Dev Command: Audit Tooltips and Help Text — Technical Fields

Scan all calculator and tool pages for technical input fields that have no help text or tooltip.

Pages to audit: /loads, /battery-bank, /cable-checker, /panel-checker, /inverter-load-plan, /setup, /component-wizard

For each technical field found without help text:
1. Add a small ri-question-line icon next to the label
2. On hover, show a tooltip with a plain-English explanation of what the field means and why it matters
3. Tooltip style: absolute positioned, bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-[11px] text-[var(--color-ink-muted)], max-w-[220px], z-50

After completing, confirm each page updated and run a build check.`,
  },

  // ── Flow Optimisation ─────────────────────────────────────────────────
  {
    id: "flow-dead-ends",
    label: "Audit dead-end pages — add next-action CTAs",
    desc: "Find pages with no clear next action after completing a task. Add contextual CTAs.",
    category: "Flow Optimisation",
    priority: "high",
    prompt: `## Dev Command: Audit Dead-End Pages — Add Next-Action CTAs

Scan every tool and calculator page for missing post-completion CTAs.

Pages to check: /battery-bank, /cable-checker, /panel-checker, /inverter-load-plan, /loads, /component-wizard results step

For each page:
1. Identify what the logical next step is after the user gets their result
2. Add a CTA section at the bottom of the results area — e.g. "Save to My Systems", "Open Component Wizard", "View Buyer\'s Guide", "Share this result"
3. Style: a row of 2-3 action buttons in the orange (#f97316) primary style or outlined secondary style
4. Link to the correct route using react-router-dom Link

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "flow-breadcrumbs",
    label: "Add breadcrumbs to all tool pages",
    desc: "Users should always know where they are. Add a consistent breadcrumb trail to all tool and calculator pages.",
    category: "Flow Optimisation",
    priority: "medium",
    prompt: `## Dev Command: Add Breadcrumbs to All Tool Pages

Add a consistent breadcrumb component to all tool and calculator pages.

Pages to add breadcrumbs to: /loads, /battery-bank, /cable-checker, /panel-checker, /inverter-load-plan, /component-wizard, /my-systems, /setup, /upgrade-planner, /trip-mode, /usage-tracker, /build-journal, /saved-quotes, /compare

Breadcrumb format: Home > [Section] > [Page Name]
- Home links to /
- Section is the logical grouping (e.g. "Tools", "Learn", "Community")
- Page Name is the current page

Style: text-[11px] text-white/30, with ri-arrow-right-s-line separators, current page in text-[var(--color-ink-muted)]
Position: just below the navbar, above the page title

Create a reusable Breadcrumb component in src/components/feature/Breadcrumb.tsx and import it into each page.

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "flow-onboarding-audit",
    label: "Audit onboarding flow — trace signup to first action",
    desc: "Trace the path from signup → first meaningful action. Identify and fix any drop-off points.",
    category: "Flow Optimisation",
    priority: "high",
    prompt: `## Dev Command: Audit Onboarding Flow — Signup to First Action

Trace the complete user journey from signup to first meaningful action and identify drop-off points.

Steps to audit:
1. Review /signup page — is the form clear? Is there a clear value proposition?
2. Review the OnboardingModal component — does it guide the user to the right first action?
3. Check what happens after the modal is dismissed — is there a clear CTA on the home page for new users?
4. Review the WelcomeDashboard component — does it show the right next steps for a brand new user?
5. Check /site-guide — does it match the current 4-step flow (My Systems → Locations → Loads → Components)?

For each drop-off point found:
- Add a clear CTA or guidance message
- Ensure the flow is: Signup → Onboarding modal → My Systems (create first system) → Setup (add location) → Loads (add loads) → Component Wizard

After completing, confirm each issue fixed and run a build check.`,
  },
  {
    id: "flow-back-nav",
    label: "Audit back navigation — all multi-step flows",
    desc: "Ensure every multi-step flow has clear back/forward navigation and users can never get stuck.",
    category: "Flow Optimisation",
    priority: "medium",
    prompt: `## Dev Command: Audit Back Navigation — All Multi-Step Flows

Scan all multi-step flows for missing or broken back navigation.

Flows to audit:
1. /component-wizard — all steps should have a working Back button
2. /setup — all steps should have a working Back button
3. Any modal flows (e.g. AddLoadModal, AddJournalEntryModal) — should have a clear close/cancel
4. /login and /signup — should have a back link to the previous page

For each issue found:
1. Add a Back button using react-router-dom useNavigate(-1) or explicit route
2. Ensure the button is visible and clearly labelled
3. For wizard steps, ensure state is preserved when going back

After completing, confirm each flow updated and run a build check.`,
  },

  // ── Performance ───────────────────────────────────────────────────────
  {
    id: "perf-large-files",
    label: "Split large page files — extract components",
    desc: "Flag any page.tsx over 400 lines and extract logical sections into sub-components.",
    category: "Performance",
    priority: "medium",
    prompt: `## Dev Command: Split Large Page Files — Extract Components

Scan all files in src/pages/ for any page.tsx or component file over 400 lines.

For each file found:
1. Identify logical sections that can be extracted (e.g. a filter bar, a results section, a modal)
2. Extract each section into a new component file in src/pages/[pageName]/components/
3. Import and use the new component in the parent file
4. Ensure no functionality is broken

Priority files to check (likely large): /loads/page.tsx, /component-wizard/page.tsx, /my-systems/page.tsx, /community/page.tsx, /setup/page.tsx

After completing, confirm each file split and run a build check.`,
  },
  {
    id: "perf-image-lazy",
    label: "Audit image usage — add lazy loading",
    desc: "Find all img tags and background images. Add loading='lazy' and ensure proper sizing.",
    category: "Performance",
    priority: "low",
    prompt: `## Dev Command: Audit Image Usage — Add Lazy Loading

Scan all files in src/ for img tags and Stable Diffusion image URLs.

For each img tag found:
1. Add loading="lazy" attribute if not present
2. Ensure width and height are explicitly set on the container (not relying on the image to stretch)
3. Ensure object-fit is set appropriately (object-cover or object-top)
4. Check that alt text is descriptive and meaningful

After completing, confirm each image updated and run a build check.`,
  },

  // ── Design Consistency ────────────────────────────────────────────────
  {
    id: "design-buttons",
    label: "Audit button styles — standardise across all pages",
    desc: "Find buttons that don't match the design system. Standardise colours, sizes, and border-radius.",
    category: "Design Consistency",
    priority: "high",
    prompt: `## Dev Command: Audit Button Styles — Standardise Across All Pages

Scan all files in src/pages/ and src/components/ for button elements.

The design system button standards are:
- Primary action: bg-[#f97316] text-white hover:bg-[#ea6c0a] rounded-lg px-4 py-2 text-sm font-bold
- Secondary/outlined: border border-[var(--color-border)] text-white/50 hover:text-white hover:border-white/20 rounded-lg px-4 py-2 text-sm font-semibold
- Destructive: border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] rounded-lg
- All buttons must have: cursor-pointer whitespace-nowrap transition-all

For each button that deviates from these standards:
1. Update the className to match the correct variant
2. Ensure all buttons have cursor-pointer and whitespace-nowrap

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "design-typography",
    label: "Audit typography scale — fix inconsistencies",
    desc: "Find inconsistent font sizes and weights across pages. Standardise to the design system.",
    category: "Design Consistency",
    priority: "medium",
    prompt: `## Dev Command: Audit Typography Scale — Fix Inconsistencies

Scan all files in src/pages/ for typography inconsistencies.

The design system typography standards are:
- Page titles (h1): text-2xl md:text-3xl font-extrabold text-white
- Section headings (h2): text-lg font-bold text-white/80
- Card titles: text-sm font-semibold text-white/75
- Body text: text-sm text-[var(--color-ink-muted)]
- Caption/meta: text-[10px] text-white/35
- Labels: text-[10px] font-bold uppercase tracking-widest text-[var(--color-ink-muted)]

For each inconsistency found:
1. Update the className to match the correct scale
2. Pay special attention to pages that mix large and small text without clear hierarchy

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "design-spacing",
    label: "Audit spacing inconsistencies — padding and margins",
    desc: "Find padding/margin that breaks the visual rhythm. Standardise card padding, section gaps, and page margins.",
    category: "Design Consistency",
    priority: "low",
    prompt: `## Dev Command: Audit Spacing Inconsistencies — Padding and Margins

Scan all files in src/pages/ for spacing inconsistencies.

The design system spacing standards are:
- Page outer padding: px-4 md:px-6 lg:px-8
- Section vertical gap: gap-6 or gap-8 between major sections
- Card inner padding: p-4 md:p-5
- Card gap in grids: gap-4
- Form field gap: gap-3 or gap-4

For each inconsistency found:
1. Update the className to match the correct spacing
2. Pay special attention to pages that have very tight or very loose spacing compared to others

After completing, confirm each page updated and run a build check.`,
  },

  // ── SEO & Content ─────────────────────────────────────────────────────
  {
    id: "seo-meta-tags",
    label: "Audit missing page titles and meta descriptions",
    desc: "Every page should have a proper title and meta description for SEO.",
    category: "SEO & Content",
    priority: "high",
    prompt: `## Dev Command: Audit Missing Page Titles and Meta Descriptions

Check index.html and all page components for missing or generic SEO meta tags.

For each page that is missing or has a generic title/description:
1. Add a descriptive title following the format: "[Page Topic] | 12V Offgrid" (max 60 chars)
2. Add a meta description of 120-160 characters including core keywords
3. Add relevant keywords meta tag with 3-5 core terms
4. Add Open Graph tags (og:title, og:description) for social sharing

Pages to prioritise: /loads, /battery-bank, /cable-checker, /panel-checker, /component-wizard, /my-systems, /faq, /guides, /electrical-basics

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "seo-faq-schema",
    label: "Add schema.org FAQPage markup — /faq",
    desc: "Add structured data to the FAQ page for Google rich results.",
    category: "SEO & Content",
    priority: "high",
    targetRoute: "/faq",
    targetPage: "FAQ",
    prompt: `## Dev Command: Add schema.org FAQPage Markup — /faq

Add JSON-LD structured data to the FAQ page at src/pages/faq/page.tsx.

Steps:
1. Read the current FAQ page to get all question/answer pairs
2. Add a <script type="application/ld+json"> tag in the page head (use a useEffect to inject it, or add it to index.html if it\'s a static FAQ)
3. Format as schema.org FAQPage with @context, @type, and mainEntity array
4. Each FAQ item should have @type: Question, name: (the question), acceptedAnswer: { @type: Answer, text: (the answer) }
5. Ensure the questions and answers in the schema exactly match what\'s displayed on the page

After completing, verify the schema is valid using Google\'s Rich Results Test format and run a build check.`,
  },
  {
    id: "seo-heading-hierarchy",
    label: "Audit h1/h2 heading hierarchy — all pages",
    desc: "Ensure semantic heading structure on all pages. Each page should have exactly one h1.",
    category: "SEO & Content",
    priority: "medium",
    prompt: `## Dev Command: Audit h1/h2 Heading Hierarchy — All Pages

Scan all files in src/pages/ for heading hierarchy issues.

Rules:
1. Each page should have exactly one h1 tag — the main page title
2. Section headings should use h2
3. Sub-section headings should use h3
4. Never skip heading levels (e.g. h1 → h3 without h2)
5. Headings should be actual <h1>, <h2>, <h3> tags, not just styled divs

For each issue found:
1. Replace the styled div/p with the correct semantic heading tag
2. Keep the same Tailwind classes — just change the element type

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "seo-schema-tools",
    label: "Add schema.org WebApplication markup — tool pages",
    desc: "Add structured data to calculator and tool pages for better search visibility.",
    category: "SEO & Content",
    priority: "medium",
    prompt: `## Dev Command: Add schema.org WebApplication Markup — Tool Pages

Add JSON-LD structured data to all calculator and tool pages.

Pages to update: /loads, /battery-bank, /cable-checker, /panel-checker, /inverter-load-plan, /component-wizard

For each page:
1. Add a useEffect that injects a <script type="application/ld+json"> into the document head
2. Use @type: WebApplication with: name, description, applicationCategory: "UtilityApplication", operatingSystem: "Web", offers: { @type: Offer, price: "0", priceCurrency: "AUD" }
3. Remove the script tag on component unmount (cleanup function)

After completing, confirm each page updated and run a build check.`,
  },

  // ── Feature Completeness ──────────────────────────────────────────────
  {
    id: "feat-calculator-exports",
    label: "Audit calculator outputs — add save, share, print",
    desc: "Every calculator should have a save result, share link, and print action.",
    category: "Feature Completeness",
    priority: "high",
    prompt: `## Dev Command: Audit Calculator Outputs — Add Save, Share, Print

Scan all calculator pages for missing output actions.

Pages to audit: /loads, /battery-bank, /cable-checker, /panel-checker, /inverter-load-plan

For each calculator:
1. Add a "Save result" button — saves to Supabase (saved_quotes table or equivalent) if logged in, prompts login if not
2. Add a "Share" button — copies a URL with the result encoded as query params to clipboard
3. Add a "Print" button — triggers window.print() with a print-friendly CSS class applied

Style the action row consistently: a flex row of icon buttons below the results, using outlined secondary button style.

After completing, confirm each page updated and run a build check.`,
  },
  {
    id: "feat-form-validation",
    label: "Audit forms for client-side validation",
    desc: "Every form should have client-side validation with clear error messages before submission.",
    category: "Feature Completeness",
    priority: "high",
    prompt: `## Dev Command: Audit Forms for Client-Side Validation

Scan all form components in src/pages/ and src/components/ for missing client-side validation.

For each form found:
1. Add required field validation — show an inline error message below the field if empty on submit
2. Add format validation for email fields (valid email format)
3. Add min/max validation for number fields where appropriate
4. Disable the submit button while submitting (show a spinner)
5. Show a success message after successful submission

Error message style: text-[11px] text-[var(--color-danger)] mt-1 flex items-center gap-1 with ri-error-warning-line icon

Forms to prioritise: /community AskQuestionModal, /price-tracker SubmitPriceModal, /build-journal AddJournalEntryModal, /profile page forms

After completing, confirm each form updated and run a build check.`,
  },
  {
    id: "feat-guides-metadata",
    label: "Add difficulty rating and estimated time — /guides",
    desc: "Each how-to guide should show difficulty level and estimated completion time.",
    category: "Feature Completeness",
    priority: "high",
    targetRoute: "/guides",
    targetPage: "How-To Guides",
    prompt: `## Dev Command: Add Difficulty Rating and Estimated Time — /guides

Update the How-To Guides page at src/pages/guides/page.tsx to show difficulty and time metadata on each guide card.

Steps:
1. Read the current guides page to understand the data structure
2. Add difficulty and estimatedTime fields to each guide\'s data (either in the mock data or the component)
3. Difficulty levels: Beginner / Intermediate / Advanced — with colour coding (green/amber/orange)
4. Estimated time: e.g. "30 min", "1-2 hours", "Half day"
5. Display these as small badges on each guide card, below the title
6. Add a difficulty filter to the guides list so users can filter by skill level

After completing, confirm the page updated and run a build check.`,
  },
  {
    id: "feat-profile-account",
    label: "Add email change and account deletion flows — /profile",
    desc: "Users expect to be able to change their email and delete their account.",
    category: "Feature Completeness",
    priority: "high",
    targetRoute: "/profile",
    targetPage: "Profile",
    prompt: `## Dev Command: Add Email Change and Account Deletion Flows — /profile

Update the Profile page at src/pages/profile/page.tsx to add email change and account deletion.

Email change flow:
1. Add an "Change email" button next to the current email display
2. Opens a modal with a new email input and confirm button
3. Calls supabase.auth.updateUser({ email: newEmail })
4. Shows a success message: "Confirmation sent to your new email address"

Account deletion flow:
1. Add a "Delete account" button in a danger zone section at the bottom of the profile page
2. Opens a confirmation modal requiring the user to type "DELETE" to confirm
3. Calls supabase.auth.admin.deleteUser() via an edge function (for security)
4. On success, signs the user out and redirects to /

Password change flow (for email/password users only — hide for OAuth users):
1. Add a "Change password" button
2. Opens a modal with current password, new password, confirm new password fields
3. Calls supabase.auth.updateUser({ password: newPassword })

After completing, confirm each flow works and run a build check.`,
  },
  {
    id: "feat-battery-autonomy",
    label: "Add days-of-autonomy input — /battery-bank",
    desc: "The battery bank calculator needs a days-of-autonomy field to properly size the bank.",
    category: "Feature Completeness",
    priority: "high",
    targetRoute: "/battery-bank",
    targetPage: "Battery Bank Calculator",
    prompt: `## Dev Command: Add Days-of-Autonomy Input — /battery-bank

Update the Battery Bank Calculator at src/pages/battery-bank/page.tsx.

Steps:
1. Read the current calculator to understand the existing inputs and calculation logic
2. Add a "Days of autonomy" input field — how many days the battery should run without charging
3. Default value: 2 days
4. Update the calculation: required capacity = (daily Wh consumption × days of autonomy) / usable depth of discharge
5. Show the result breakdown: "X Wh/day × Y days ÷ Z% DoD = W Wh required"
6. Also add a LiFePO4 vs AGM comparison row showing the physical size difference for the same capacity

After completing, confirm the calculation is correct and run a build check.`,
  },
  {
    id: "feat-my-systems-health",
    label: "Add system health score — /my-systems",
    desc: "A health score that flags under-sized or mismatched components in a saved system.",
    category: "Feature Completeness",
    priority: "high",
    targetRoute: "/my-systems",
    targetPage: "My Systems",
    prompt: `## Dev Command: Add System Health Score — /my-systems

The SystemHealthScore component already exists at src/pages/my-systems/components/SystemHealthScore.tsx. Review it and ensure it\'s properly integrated.

Steps:
1. Read SystemHealthScore.tsx to understand what\'s already built
2. Read the My Systems page.tsx to see how systems are displayed
3. Ensure the health score is visible on each system card (not just in a drawer)
4. The score should check: battery capacity vs load requirements, solar panel wattage vs battery size, cable sizing flags, missing components
5. Show the score as a coloured badge: green (80-100%), amber (50-79%), red (<50%)
6. Add a "View health details" expand section showing which specific checks passed/failed

After completing, confirm the health score displays correctly and run a build check.`,
  },
  {
    id: "feat-wizard-wiring",
    label: "Wire diagram preview on results step — /component-wizard",
    desc: "The WireDiagram component exists — wire it into the Component Wizard results step.",
    category: "Feature Completeness",
    priority: "medium",
    targetRoute: "/component-wizard",
    targetPage: "Component Wizard",
    prompt: `## Dev Command: Wire Diagram Preview on Results Step — /component-wizard

The WireDiagram component already exists at src/pages/component-wizard/components/WireDiagram.tsx. Wire it into the results step.

Steps:
1. Read WireDiagram.tsx to understand what props it accepts
2. Read ResultsStep.tsx to understand the current results layout
3. Add the WireDiagram component to the results step, passing the selected components as props
4. Position it below the component list, above the action buttons
5. Add a "Show wiring diagram" toggle button so it\'s not shown by default (to keep the results clean)
6. Ensure the diagram updates when different components are selected

After completing, confirm the diagram renders correctly and run a build check.`,
  },
  {
    id: "feat-price-tracker-history",
    label: "Add price history chart — /price-tracker",
    desc: "Show a 30/90 day price trend chart per product in the price tracker.",
    category: "Feature Completeness",
    priority: "medium",
    targetRoute: "/price-tracker",
    targetPage: "Price Tracker",
    prompt: `## Dev Command: Add Price History Chart — /price-tracker

Update the Price Tracker page at src/pages/price-tracker/page.tsx to show price history.

Steps:
1. Read the current price tracker to understand the data structure and Supabase tables used
2. Check the price_confirmations or component_prices table schema to understand what historical data is available
3. Add a price history chart to each PriceCard component — a simple sparkline showing the last 30 days of price data
4. Use recharts (already in the project if available, or add it) for the sparkline
5. Add a "30d" / "90d" toggle on the chart
6. Show a "Best deal" badge when the current price is below the 30-day average

After completing, confirm the chart renders correctly and run a build check.`,
  },
  {
    id: "feat-saved-quotes-pdf",
    label: "Add PDF export — /saved-quotes",
    desc: "Allow users to export a saved quote as a branded PDF.",
    category: "Feature Completeness",
    priority: "medium",
    targetRoute: "/saved-quotes",
    targetPage: "Saved Quotes",
    prompt: `## Dev Command: Add PDF Export — /saved-quotes

Update the Saved Quotes page at src/pages/saved-quotes/page.tsx to add PDF export.

Steps:
1. Read the current saved quotes page to understand the data structure
2. Add a "Export PDF" button to each quote card
3. Use the browser\'s print API (window.print()) with a print-specific CSS class that shows only the quote content
4. Create a print-friendly layout: quote header with logo/brand, component list with quantities and prices, total, date generated, validity period
5. Add a "Share quote" button that copies a URL with the quote ID to clipboard (the recipient can view it at /saved-quotes/[id])

After completing, confirm the export works and run a build check.`,
  },

  // ── Redesign Review ───────────────────────────────────────────────────
  {
    id: "redesign-home",
    label: "Redesign review — Home page",
    desc: "Full visual review and redesign of the home page hero, benefits, and CTA sections.",
    category: "Redesign Review",
    priority: "medium",
    targetRoute: "/",
    targetPage: "Home",
    prompt: `## Dev Command: Redesign Review — Home Page

Review and redesign the home page at src/pages/home/page.tsx and its components.

Focus areas:
1. Hero section — is the value proposition clear in under 5 seconds? Is the CTA prominent?
2. Key benefits section — are the benefits specific and compelling, not generic?
3. Demo/how-it-works section — does it show the actual product, not just describe it?
4. Social proof — are there any trust signals (user count, testimonials, partner logos)?
5. Final CTA — is there a strong closing CTA before the footer?

For each section that needs improvement:
- Redesign with fresh layout, better copy, and stronger visual hierarchy
- Ensure the hero image is high quality and relevant
- Ensure all CTAs link to the correct pages

After completing, confirm the page looks great and run a build check.`,
  },
  {
    id: "redesign-pricing",
    label: "Redesign review — Pricing page",
    desc: "Full visual review of the pricing page. Add plan comparison table and FAQ section.",
    category: "Redesign Review",
    priority: "critical",
    targetRoute: "/pricing",
    targetPage: "Pricing",
    prompt: `## Dev Command: Redesign Review — Pricing Page

Review and redesign the pricing page at src/pages/pricing/page.tsx.

Focus areas:
1. Plan comparison table — add a feature-by-feature comparison of Scout vs Outfitter vs Convoy vs Installer
2. Current plan badge — show which plan the logged-in user is on
3. FAQ section — add 5-8 common pricing questions below the cards
4. Trust signals — add a "Cancel anytime" note, money-back guarantee if applicable
5. Stripe integration note — add a placeholder/coming soon state for the payment buttons until Stripe is connected

The pricing page is a critical conversion page — it needs to be clear, trustworthy, and compelling.

After completing, confirm the page looks great and run a build check.`,
  },
  {
    id: "redesign-glossary",
    label: "Redesign review — Glossary page",
    desc: "Review the glossary page layout. Add alphabet jump links and improve search.",
    category: "Redesign Review",
    priority: "low",
    targetRoute: "/glossary",
    targetPage: "Glossary",
    prompt: `## Dev Command: Redesign Review — Glossary Page

Review and improve the glossary page at src/pages/glossary/page.tsx.

Focus areas:
1. Alphabet jump links — add A-Z navigation at the top so users can jump to a letter section
2. Search — ensure the search filters in real-time as the user types
3. Term cards — each term should show the definition clearly, with optional "related terms" links
4. Cross-links — terms that reference other terms should link to them within the glossary
5. SEO — each term should be in a proper <dt>/<dd> or heading structure for semantic HTML

After completing, confirm the page looks great and run a build check.`,
  },
];

// ── Group commands by category ─────────────────────────────────────────────
function groupByCategory(commands: DevCommand[]): Record<string, DevCommand[]> {
  return commands.reduce<Record<string, DevCommand[]>>((acc, cmd) => {
    if (!acc[cmd.category]) acc[cmd.category] = [];
    acc[cmd.category].push(cmd);
    return acc;
  }, {});
}

// ── Brief Modal ────────────────────────────────────────────────────────────
function DevBriefModal({
  commands,
  onClose,
}: {
  commands: DevCommand[];
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const prompt = [
    "## Dev Session Brief — Dev Commands Queue",
    `Generated: ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`,
    `Commands: ${commands.length} task${commands.length !== 1 ? "s" : ""}`,
    "",
    "Please implement the following dev commands in order. Complete each one fully before moving to the next.",
    "",
    ...commands.map((cmd, i) => [
      `### ${i + 1}. [${cmd.priority.toUpperCase()}] ${cmd.label}`,
      cmd.prompt,
      "",
    ].join("\n")),
    "---",
    "After completing all commands, run a final build check and confirm each item is working correctly.",
  ].join("\n");

  const grouped = groupByCategory(commands);

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <p className="text-sm font-extrabold text-white">Dev Commands Brief</p>
            <p className="text-[10px] text-white/35 mt-0.5">
              {commands.length} command{commands.length !== 1 ? "s" : ""} — copy and paste into the chat
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/6 flex flex-col gap-1.5 max-h-40 overflow-y-auto">
          {Object.entries(grouped).map(([cat, cmds]) => {
            const catCfg = CATEGORY_CONFIG[cat] ?? { icon: "ri-code-line", color: "text-[var(--color-ink-muted)]" };
            return (
              <div key={cat} className="flex items-center gap-2">
                <i className={`${catCfg.icon} text-[10px] ${catCfg.color}`} />
                <span className="text-xs font-semibold text-[var(--color-ink-muted)]">{cat}</span>
                <span className="text-[10px] text-white/25">{cmds.length} command{cmds.length !== 1 ? "s" : ""}</span>
              </div>
            );
          })}
        </div>

        <div className="flex-1 overflow-hidden flex flex-col px-5 py-4 gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Generated Prompt</p>
            <p className="text-[10px] text-[var(--color-ink-faint)]">Copy this → paste into the chat below</p>
          </div>
          <textarea
            readOnly
            value={prompt}
            className="flex-1 min-h-[200px] bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4 text-[11px] text-[var(--color-ink-muted)] font-mono leading-relaxed resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
          />
        </div>

        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-between gap-3">
          <p className="text-[10px] text-white/25 leading-relaxed max-w-xs">
            Paste this into the chat — the AI will implement all commands in order and confirm each one.
          </p>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              onClick={handleCopy}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                copied
                  ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                  : "bg-[#f97316] text-white hover:bg-[#ea6c0a]"
              }`}
            >
              <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
              {copied ? "Copied!" : "Copy to Clipboard"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Single command row ─────────────────────────────────────────────────────
function DevCommandRow({
  cmd,
  isQueued,
  onToggle,
}: {
  cmd: DevCommand;
  isQueued: boolean;
  onToggle: (cmd: DevCommand) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const pCfg = PRIORITY_CONFIG[cmd.priority];

  const handleCopySingle = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(cmd.prompt).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={`border-b border-white/5 last:border-0 transition-colors ${isQueued ? "bg-[#f97316]/5" : ""}`}>
      <div className="flex items-start gap-3 px-4 py-3">
        {/* Checkbox */}
        <div
          onClick={() => onToggle(cmd)}
          className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 mt-0.5 cursor-pointer transition-all ${
            isQueued ? "bg-[#f97316] border-[#f97316]" : "border-white/15 hover:border-white/30"
          }`}
        >
          {isQueued && <i className="ri-check-line text-[8px] text-white" />}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span
              className={`text-sm font-semibold cursor-pointer transition-colors ${isQueued ? "text-white/80" : "text-white/65"}`}
              onClick={() => onToggle(cmd)}
            >
              {cmd.label}
            </span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex items-center gap-1 ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>
              <i className={`${pCfg.icon} text-[8px]`} />
              {pCfg.label}
            </span>
            {cmd.targetPage && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-white/30 font-medium">
                {cmd.targetPage}
              </span>
            )}
            {isQueued && (
              <span className="text-[9px] font-bold text-[#f97316]">Queued</span>
            )}
          </div>
          <p className="text-[11px] text-white/35 leading-relaxed">{cmd.desc}</p>

          {/* Expanded prompt preview */}
          {expanded && (
            <div className="mt-2 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-lg p-3">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-2">Prompt Preview</p>
              <pre className="text-[10px] text-[var(--color-ink-muted)] font-mono leading-relaxed whitespace-pre-wrap break-words">{cmd.prompt}</pre>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleCopySingle}
            title="Copy prompt"
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
              copied ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)]" : "hover:bg-white/8 text-white/25 hover:text-[var(--color-ink-muted)]"
            }`}
          >
            <i className={`${copied ? "ri-check-line" : "ri-clipboard-line"} text-xs`} />
          </button>
          <button
            onClick={() => setExpanded((v) => !v)}
            title="Preview prompt"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/8 text-white/25 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer"
          >
            <i className={`ri-code-s-slash-line text-xs transition-transform ${expanded ? "text-white/50" : ""}`} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Floating toolbar ───────────────────────────────────────────────────────
function DevQueueToolbar({
  count,
  onGenerate,
  onClear,
}: {
  count: number;
  onGenerate: () => void;
  onClear: () => void;
}) {
  if (count === 0) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl px-4 py-3 shadow-2xl">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-full bg-[#f97316] flex-shrink-0">
          <span className="text-[10px] font-black text-white">{count}</span>
        </div>
        <span className="text-xs font-semibold text-[var(--color-ink-muted)] whitespace-nowrap">
          command{count !== 1 ? "s" : ""} queued
        </span>
      </div>
      <div className="w-px h-5 bg-white/10" />
      <button
        onClick={onClear}
        className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap"
      >
        Clear all
      </button>
      <button
        onClick={onGenerate}
        className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap"
      >
        <i className="ri-code-s-slash-line text-xs" />
        Generate Brief
      </button>
    </div>
  );
}

// ── Test Personas Panel ────────────────────────────────────────────────────

interface Persona {
  id: string;
  label: string;
  role: string;
  icon: string;
  color: string;
  description: string;
  setupState: string;
  steps: string[];
}

const PERSONAS: Persona[] = [
  {
    id: "anonymous",
    label: "Anonymous Visitor",
    role: "none",
    icon: "ri-user-forbid-line",
    color: "var(--color-ink-faint)",
    description: "No account, no cookies. Fresh first visit.",
    setupState: "No session",
    steps: [
      "Open a new incognito window",
      "Navigate to the site",
      "Check: journey slideshow, guest hero, no personalisation badge",
      "Test: region detection, onboarding wizard, guest CTAs",
    ],
  },
  {
    id: "scout-zero",
    label: "Scout — No Setup",
    role: "free",
    icon: "ri-compass-3-line",
    color: "#6b9e7a",
    description: "Signed up, free account, 0 setups created.",
    setupState: "0 setups",
    steps: [
      "Log in as test-scout-zero account",
      "Check: new user hero, 'Create My First Setup' CTA",
      "Check: feature gates on PDF, journal, usage tracker",
      "Check: upgrade prompts appear at friction points",
    ],
  },
  {
    id: "scout-builder",
    label: "Scout — Early Builder",
    role: "free",
    icon: "ri-hammer-line",
    color: "#e8a020",
    description: "Free account, 1 setup, no component selections yet.",
    setupState: "1 setup, no components",
    steps: [
      "Log in as test-scout-builder account",
      "Check: early builder captions on hero",
      "Check: load calculator CTA shown",
      "Check: wire diagram shows generic-only gate",
      "Check: PDF export blocked with upgrade prompt",
    ],
  },
  {
    id: "convoy",
    label: "Convoy — Active Builder",
    role: "convoy",
    icon: "ri-group-line",
    color: "#c8a84b",
    description: "Paid subscriber, active build with components + loads.",
    setupState: "Setup + loads + components",
    steps: [
      "Log in as test-convoy account",
      "Check: active builder hero + personalised image",
      "Check: PDF export, journal, usage tracker all accessible",
      "Check: publish build enabled",
      "Check: manage subscription visible in profile",
    ],
  },
  {
    id: "convoy-living",
    label: "Convoy — Living With It",
    role: "convoy",
    icon: "ri-leaf-line",
    color: "#4a9e6a",
    description: "Mature paid build, setup older than 14 days.",
    setupState: "Mature setup (14+ days)",
    steps: [
      "Log in as test-convoy account",
      "Manually set created_at to 15+ days ago in Supabase",
      "Check: 'living with it' captions on hero",
      "Check: trip mode, usage tracker, upgrade planner CTAs",
    ],
  },
];

const STATE_RESET_ITEMS = [
  {
    id: "splash",
    label: "Splash screen",
    key: "SPLASH_HANDLED",
    storage: "session" as const,
    desc: "See the splash screen again on next load",
  },
  {
    id: "hero-cache",
    label: "Hero image cache",
    key: "offgrid_hero_gen_attempted",
    storage: "session" as const,
    desc: "Force hero image regeneration on next load",
    prefix: true,
  },
  {
    id: "onboarding",
    label: "Onboarding wizard",
    key: "offgrid_onboarding",
    storage: "local" as const,
    desc: "Reset to first-visit onboarding state",
  },
  {
    id: "region",
    label: "Region detection",
    key: "offgrid_region",
    storage: "local" as const,
    desc: "Force region re-detection on next load",
  },
  {
    id: "active-setup",
    label: "Active setup cache",
    key: "offgrid_active_setup",
    storage: "local" as const,
    desc: "Clear cached active setup (re-reads from DB)",
  },
  {
    id: "cookie-consent",
    label: "Cookie consent",
    key: "offgrid_cookie_consent",
    storage: "local" as const,
    desc: "Show cookie banner again",
  },
];

function TestPersonasPanel() {
  const [expandedPersona, setExpandedPersona] = useState<string | null>(null);
  const [clearedItems, setClearedItems] = useState<Set<string>>(new Set());
  const [allCleared, setAllCleared] = useState(false);

  function clearStateItem(item: typeof STATE_RESET_ITEMS[number]) {
    if (item.storage === "session") {
      if (item.prefix) {
        // Clear all keys that start with this prefix
        const toRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(item.key)) toRemove.push(k);
        }
        toRemove.forEach((k) => sessionStorage.removeItem(k));
      } else {
        sessionStorage.removeItem(item.key);
      }
    } else {
      localStorage.removeItem(item.key);
    }
    setClearedItems((prev) => new Set([...prev, item.id]));
    setTimeout(() => setClearedItems((prev) => { const n = new Set(prev); n.delete(item.id); return n; }), 2000);
  }

  function clearAll() {
    STATE_RESET_ITEMS.forEach(clearStateItem);
    setAllCleared(true);
    setTimeout(() => setAllCleared(false), 2500);
  }

  function openIncognito() {
    // Can't programmatically open incognito, but copy the URL
    navigator.clipboard.writeText(window.location.origin).then(() => {}).catch(() => {});
  }

  return (
    <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden mb-5">
      <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between bg-white/2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[var(--color-surface-alt)] flex-shrink-0">
            <i className="ri-user-settings-line text-xs text-[var(--color-accent)]" />
          </div>
          <span className="text-xs font-bold text-[var(--color-ink)]">Test Personas</span>
          <span className="text-[10px] text-white/25">Switch user experience instantly</span>
        </div>
        <button
          onClick={openIncognito}
          className="flex items-center gap-1.5 text-[10px] text-white/25 hover:text-white/50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-spy-line text-[9px]" /> Copy URL for incognito
        </button>
      </div>

      {/* Persona cards */}
      <div className="p-4 flex flex-col gap-2">
        {PERSONAS.map((persona) => {
          const isExpanded = expandedPersona === persona.id;
          return (
            <div
              key={persona.id}
              className="border rounded-xl overflow-hidden transition-all"
              style={{ borderColor: isExpanded ? `${persona.color}40` : "rgba(255,255,255,0.06)" }}
            >
              <button
                onClick={() => setExpandedPersona(isExpanded ? null : persona.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-[var(--color-surface-alt)] transition-colors"
              >
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `${persona.color}18`, border: `1px solid ${persona.color}30`, borderRadius: "0.5rem" }}
                >
                  <i className={`${persona.icon} text-sm`} style={{ color: persona.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white/75">{persona.label}</span>
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border"
                      style={{ color: persona.color, background: `${persona.color}15`, borderColor: `${persona.color}30` }}
                    >
                      {persona.role === "none" ? "No account" : persona.role === "free" ? "Scout" : "Convoy"}
                    </span>
                  </div>
                  <p className="text-[10px] text-white/30 mt-0.5 truncate">{persona.description}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-[9px] text-[var(--color-ink-faint)] hidden sm:block">{persona.setupState}</span>
                  <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm text-white/25`} />
                </div>
              </button>

              {isExpanded && (
                <div className="px-4 pb-4 border-t border-white/6">
                  <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mt-3 mb-2">Testing checklist</p>
                  <div className="flex flex-col gap-1.5 mb-4">
                    {persona.steps.map((step, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <div
                          className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5 text-[9px] font-black"
                          style={{ background: `${persona.color}20`, color: persona.color }}
                        >
                          {i + 1}
                        </div>
                        <span className="text-[11px] text-white/45 leading-relaxed">{step}</span>
                      </div>
                    ))}
                  </div>

                  {persona.id === "anonymous" ? (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/4 border border-[var(--color-border)]">
                      <i className="ri-spy-line text-xs text-white/30" />
                      <span className="text-[10px] text-white/35">Open a new incognito window and navigate to the site — no login needed</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/4 border border-[var(--color-border)]">
                      <i className="ri-database-2-line text-xs text-white/30" />
                      <span className="text-[10px] text-white/35">
                        Set role in Supabase: <code className="text-white/50 bg-white/8 px-1 rounded">profiles → role → &quot;{persona.role === "none" ? "free" : persona.role}&quot;</code>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* State reset section */}
      <div className="border-t border-white/6 px-4 py-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-delete-bin-line text-xs text-[var(--color-warning)]" />
            <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">Reset Test State</span>
          </div>
          <button
            onClick={clearAll}
            className={`flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              allCleared
                ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)]"
                : "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]"
            }`}
          >
            <i className={allCleared ? "ri-check-line" : "ri-refresh-line"} />
            {allCleared ? "All cleared!" : "Clear all"}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {STATE_RESET_ITEMS.map((item) => {
            const isCleared = clearedItems.has(item.id);
            return (
              <button
                key={item.id}
                onClick={() => clearStateItem(item)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                  isCleared
                    ? "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"
                    : "bg-[var(--color-surface-alt)] border-[var(--color-border)] hover:border-white/15 hover:bg-[var(--color-surface-alt)]"
                }`}
              >
                <div className={`w-5 h-5 flex items-center justify-center rounded flex-shrink-0 ${isCleared ? "text-[var(--color-success)]" : "text-white/25"}`}>
                  <i className={isCleared ? "ri-check-line text-xs" : "ri-close-circle-line text-xs"} />
                </div>
                <div className="min-w-0">
                  <p className={`text-[11px] font-semibold ${isCleared ? "text-[var(--color-success)]" : "text-white/55"}`}>{item.label}</p>
                  <p className="text-[9px] text-white/25 truncate">{item.desc}</p>
                </div>
                <span className={`text-[8px] font-bold px-1 py-0.5 rounded ml-auto flex-shrink-0 ${item.storage === "session" ? "bg-[var(--color-info)]/15 text-[var(--color-info)]" : "bg-white/8 text-white/30"}`}>
                  {item.storage}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[9px] text-[var(--color-ink-faint)] mt-2 leading-relaxed">
          Clearing state doesn&apos;t log you out. Reload the page after clearing to see the fresh state. Session = clears on tab close. Local = persists across sessions.
        </p>
      </div>
    </div>
  );
}

// ── Region Switcher ────────────────────────────────────────────────────────
const REGIONS = [
  { code: "AU", label: "Australia",    flag: "🇦🇺", regionCode: "AU", currency: "AUD", symbol: "A$" },
  { code: "US", label: "United States",flag: "🇺🇸", regionCode: "US", currency: "USD", symbol: "$"  },
  { code: "GB", label: "United Kingdom",flag:"🇬🇧", regionCode: "UK", currency: "GBP", symbol: "£"  },
  { code: "DE", label: "Europe (DE)",  flag: "🇪🇺", regionCode: "EU", currency: "EUR", symbol: "€"  },
  { code: "CA", label: "Canada",       flag: "🇨🇦", regionCode: "CA", currency: "CAD", symbol: "C$" },
  { code: "GL", label: "Global",       flag: "🌍",  regionCode: "GLOBAL", currency: "USD", symbol: "$" },
];

function RegionSwitcher() {
  const [activeRegion, setActiveRegion] = useState<string>(() => {
    try {
      const stored = localStorage.getItem("offgrid_region");
      if (stored) return safeParseJson(stored, null as { regionCode?: string } | null)?.regionCode ?? "AU";
    } catch { /* ignore */ }
    return "auto";
  });
  const [justSwitched, setJustSwitched] = useState(false);

  function applyRegion(r: typeof REGIONS[number]) {
    localStorage.setItem(
      "offgrid_region",
      JSON.stringify({ regionCode: r.regionCode, countryCode: r.code === "GL" ? "" : r.code, currency: r.currency, currencySymbol: r.symbol, detected: false })
    );
    setActiveRegion(r.regionCode);
    setJustSwitched(true);
    setTimeout(() => { setJustSwitched(false); window.location.reload(); }, 600);
  }

  function resetToAuto() {
    localStorage.removeItem("offgrid_region");
    setActiveRegion("auto");
    setJustSwitched(true);
    setTimeout(() => { setJustSwitched(false); window.location.reload(); }, 600);
  }

  return (
    <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden mb-5">
      <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between bg-white/2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[var(--color-surface-alt)] flex-shrink-0">
            <i className="ri-global-line text-xs text-[var(--color-info)]" />
          </div>
          <span className="text-xs font-bold text-[var(--color-ink)]">Region Switcher</span>
          <span className="text-[10px] text-white/25">One-click regional profile testing</span>
        </div>
        {activeRegion !== "auto" && (
          <button
            onClick={resetToAuto}
            className="text-[10px] text-white/25 hover:text-white/50 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
          >
            <i className="ri-refresh-line text-[9px]" /> Reset to auto-detect
          </button>
        )}
      </div>

      <div className="p-4">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
          {REGIONS.map((r) => {
            const isActive = activeRegion === r.regionCode;
            return (
              <button
                key={r.code}
                onClick={() => applyRegion(r)}
                disabled={justSwitched}
                className="flex flex-col items-center gap-1.5 px-2 py-3 rounded-xl border transition-all cursor-pointer disabled:opacity-50"
                style={{
                  background: isActive ? "rgba(14,165,233,0.12)" : "rgba(255,255,255,0.03)",
                  borderColor: isActive ? "rgba(14,165,233,0.35)" : "rgba(255,255,255,0.08)",
                }}
              >
                <span className="text-xl leading-none">{r.flag}</span>
                <span className="text-[9px] font-bold text-center leading-tight" style={{ color: isActive ? "#38bdf8" : "rgba(255,255,255,0.4)" }}>
                  {r.label}
                </span>
                <span className="text-[8px] font-black" style={{ color: isActive ? "#38bdf8" : "rgba(255,255,255,0.2)" }}>
                  {r.symbol} {r.currency}
                </span>
                {isActive && (
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-info)]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <i className="ri-information-line text-[10px] text-[var(--color-ink-faint)]" />
          <span className="text-[10px] text-white/30 leading-relaxed">
            {activeRegion === "auto"
              ? "Currently using auto-detect from your IP address."
              : `Currently overriding to ${REGIONS.find((r) => r.regionCode === activeRegion)?.label ?? activeRegion}. Page will reload on switch.`
            }
            {" "}Prices, currency and regional content will update across the whole app.
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Main DevCommandsTab ────────────────────────────────────────────────────
export default function DevCommandsTab() {
  const [queuedIds, setQueuedIds] = useState<Set<string>>(new Set());
  const [showBrief, setShowBrief] = useState(false);
  const [filterPriority, setFilterPriority] = useState<DevPriority | "all">("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const handleToggle = useCallback((cmd: DevCommand) => {
    setQueuedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cmd.id)) next.delete(cmd.id);
      else next.add(cmd.id);
      return next;
    });
  }, []);

  const handleClear = useCallback(() => setQueuedIds(new Set()), []);

  const queuedCommands = DEV_COMMANDS.filter((c) => queuedIds.has(c.id));

  const filteredCommands = DEV_COMMANDS.filter((cmd) => {
    if (filterPriority !== "all" && cmd.priority !== filterPriority) return false;
    if (filterCategory !== "all" && cmd.category !== filterCategory) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return cmd.label.toLowerCase().includes(q) || cmd.desc.toLowerCase().includes(q);
    }
    return true;
  });

  const grouped = groupByCategory(filteredCommands);
  const categories = Object.keys(CATEGORY_CONFIG);
  const totalCommands = DEV_COMMANDS.length;

  return (
    <div className="flex flex-col gap-5 pb-24">

      {/* Test Personas */}
      <TestPersonasPanel />

      {/* Region Switcher */}
      <RegionSwitcher />

      {/* Intro banner */}
      <div className="bg-[#f97316]/8 border border-[#f97316]/20 rounded-xl px-4 py-3 flex items-start gap-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#f97316]/15 flex-shrink-0">
          <i className="ri-terminal-box-line text-[#f97316] text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-[var(--color-ink)]">Dev Commands — Optimise, Audit & Redesign</p>
          <p className="text-[10px] text-white/35 mt-0.5 leading-relaxed">
            {totalCommands} ready-to-run commands covering UX audits, flow fixes, performance, design consistency, SEO, and feature completeness.
            Tick any commands to queue them, then hit <strong className="text-[#f97316]">Generate Brief</strong> — paste into the chat and the AI runs them all.
          </p>
        </div>
        {queuedIds.size > 0 && (
          <button
            onClick={() => setShowBrief(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
          >
            <i className="ri-code-s-slash-line text-xs" />
            Generate Brief ({queuedIds.size})
          </button>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(["critical", "high", "medium", "low"] as DevPriority[]).map((pri) => {
          const count = DEV_COMMANDS.filter((c) => c.priority === pri).length;
          const pCfg = PRIORITY_CONFIG[pri];
          return (
            <button
              key={pri}
              onClick={() => setFilterPriority(filterPriority === pri ? "all" : pri)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition-all ${
                filterPriority === pri
                  ? `${pCfg.bg} ${pCfg.border}`
                  : "bg-[var(--color-surface-muted)] border-[var(--color-border)] hover:border-[var(--color-border-light)]"
              }`}
            >
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${pCfg.dot}`} />
              <div className="text-left min-w-0">
                <p className={`text-[10px] font-bold ${filterPriority === pri ? pCfg.color : "text-[var(--color-ink-muted)]"}`}>{pCfg.label}</p>
                <p className="text-base font-black text-[var(--color-ink)]">{count}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-white/25 text-xs" />
          <input
            type="text"
            placeholder="Search commands..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg pl-8 pr-3 py-2 text-xs text-[var(--color-ink-muted)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-border)] transition-colors"
          />
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            onClick={() => setFilterCategory("all")}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterCategory === "all" ? "bg-white/10 text-[var(--color-ink)]" : "text-white/30 hover:text-white/50"
            }`}
          >
            All
          </button>
          {categories.map((cat) => {
            const catCfg = CATEGORY_CONFIG[cat];
            return (
              <button
                key={cat}
                onClick={() => setFilterCategory(filterCategory === cat ? "all" : cat)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  filterCategory === cat ? `bg-white/10 ${catCfg.color}` : "text-white/30 hover:text-white/50"
                }`}
              >
                <i className={`${catCfg.icon} text-[9px]`} />
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Command groups */}
      {Object.entries(grouped).length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <i className="ri-search-line text-3xl text-white/15" />
          <p className="text-sm text-white/30">No commands match your filters</p>
          <button
            onClick={() => { setFilterPriority("all"); setFilterCategory("all"); setSearchQuery(""); }}
            className="text-xs text-[#f97316] hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        Object.entries(grouped).map(([cat, cmds]) => {
          const catCfg = CATEGORY_CONFIG[cat] ?? { icon: "ri-code-line", color: "text-[var(--color-ink-muted)]" };
          const queuedInCat = cmds.filter((c) => queuedIds.has(c.id)).length;

          return (
            <div key={cat} className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
              {/* Category header */}
              <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between bg-white/2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[var(--color-surface-alt)] flex-shrink-0">
                    <i className={`${catCfg.icon} text-xs ${catCfg.color}`} />
                  </div>
                  <span className="text-xs font-bold text-[var(--color-ink)]">{cat}</span>
                  <span className="text-[10px] text-white/25">{cmds.length} command{cmds.length !== 1 ? "s" : ""}</span>
                  {queuedInCat > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#f97316]/15 border border-[#f97316]/25 text-[#f97316]">
                      {queuedInCat} queued
                    </span>
                  )}
                </div>
                {/* Queue all in category */}
                <button
                  onClick={() => {
                    const allQueued = cmds.every((c) => queuedIds.has(c.id));
                    setQueuedIds((prev) => {
                      const next = new Set(prev);
                      if (allQueued) {
                        cmds.forEach((c) => next.delete(c.id));
                      } else {
                        cmds.forEach((c) => next.add(c.id));
                      }
                      return next;
                    });
                  }}
                  className="text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {cmds.every((c) => queuedIds.has(c.id)) ? "Clear all" : "Queue all"}
                </button>
              </div>

              {/* Commands */}
              <div className="divide-y divide-white/4">
                {cmds.map((cmd) => (
                  <DevCommandRow
                    key={cmd.id}
                    cmd={cmd}
                    isQueued={queuedIds.has(cmd.id)}
                    onToggle={handleToggle}
                  />
                ))}
              </div>
            </div>
          );
        })
      )}

      {/* Floating toolbar */}
      <DevQueueToolbar
        count={queuedIds.size}
        onGenerate={() => setShowBrief(true)}
        onClear={handleClear}
      />

      {/* Brief modal */}
      {showBrief && (
        <DevBriefModal
          commands={queuedCommands}
          onClose={() => setShowBrief(false)}
        />
      )}
    </div>
  );
}

// ── Export page-specific commands for use in FeatureGapInline ─────────────
export function getPageDevCommands(pageLabel: string): DevCommand[] {
  return DEV_COMMANDS.filter((c) => c.targetPage === pageLabel);
}
