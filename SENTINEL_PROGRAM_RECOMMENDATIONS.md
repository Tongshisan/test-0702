# Sentinel Program — Full Recommendation List

## What Was Built (2026-04-27)

### 1. Legal & Disputes moved to Admin Hub
- **New tab:** `Admin Hub → Legal & Disputes` — admin-only
- **6 case categories:** Legal Threat, IP/Copyright Claim, Complex Dispute, Policy Exception, Data/Privacy Request, Other
- **Case creation, resolution notes, category tracking** — all logged in audit trail
- **Moderation Hub escalation panel** now references the Admin tab with a clear note
- **Mods cannot see or act on legal cases** — strictly admin territory

### 2. Unified `/report-issue` page
- **4 report cards:** Security Vulnerability (private, 50 pts), Inaccurate Product Spec (30 pts), Challenge a Fact Check (40 pts), Platform Bug (20 pts)
- **Security form:** Private submission with severity selector, goes to `bug_reports` with `is_private: true`
- **Bug report form:** Full structured bug report with steps, expected/actual, severity
- **Spec & Fact Check cards** link directly to existing Spec Review and Fact Check hubs
- **Sentinel Ladder teaser** at bottom showing Scout → Spotter → Sleuth → Guardian → Sentinel tiers

### 3. `/security` responsible disclosure page
- **48-hour response commitment**, 30-day fix target, public credit promise
- **Safe harbour policy** — 4 clear rules researchers must follow
- **Out of scope** list — social engineering, physical attacks, DoS, spam, third-party issues
- **Two ways to report:** Secure form (`/report-issue`) or email `security@diyoffgridadvisor.com`
- **Hall of Fame CTA** at bottom

### 4. `/security/hall-of-fame` page
- **Top Contributors leaderboard** — pulls real `profiles` data sorted by `community_points_total`
- **Sentinel Ladder** visual — 5 tiers with icons and point thresholds
- **Notable Contributions** section — showing security, spec, fact check, and bug report examples
- **Join CTA** at bottom linking back to `/report-issue`

### 5. Community Points updated
- **7 new point categories:** `ACCURACY_REPORT` (30), `FACT_CHALLENGE` (40), `BUG_REPORT` (20), `SECURITY_REPORT` (50), `PEER_REVIEW` (15), `CORRECTION_APPROVED` (50), `FALSE_POSITIVE` (-10)
- **Contributor levels updated** to Sentinel ladder: Scout (0+), Spotter (100+), Sleuth (500+), Guardian (1000+), Sentinel (2500+)

### 6. Router wired
- `/report-issue` → Report Issue page
- `/security` → Security disclosure page
- `/security/hall-of-fame` → Hall of Fame page

---

## Governance Model

| Layer | Role | What They Do |
|-------|------|--------------|
| **Layer 1: Community** | Anyone with rep points | *Find* issues, *suggest* corrections, *flag* problems, *challenge* claims |
| **Layer 2: Verified Contributors** | Trusted builders, high-rep users | *Peer review* submissions, *verify* reproducibility, *triage* noise |
| **Layer 3: Specialists** | Spec stewards, fact arbiters, quality engineers | *Final approval*, *set standards*, *handle edge cases*, *arbitrate disputes* |
| **Layer 4: Moderators** | Mod team | *Enforce policy*, *handle abuse*, *escalations*, *ban/suspend*, *safety mode* |
| **Layer 5: Admin** | Admin team | *Legal issues*, *complex disputes*, *policy exceptions*, *data requests* |

---

## The Sentinel Ladder

| Tier | Points | Unlocks |
|------|--------|---------|
| **Scout** | 0-99 | Submit reports, flag content |
| **Spotter** | 100-499 | Submit spec corrections, challenge fact checks |
| **Sleuth** | 500-999 | Peer review others' submissions, vote on corrections |
| **Guardian** | 1000-2499 | Approve low-risk corrections without oversight, access beta features |
| **Sentinel** | 2500+ | All privileges + profile highlight + invite to private advisory channel |

---

## Recommendations

### Immediate (Before Conference)

1. **Add "Report Inaccuracy" buttons to product pages**
   - Wire them into `spec_pending_corrections`
   - Pre-fill product ID and current spec values
   - Show 30-point reward badge

2. **Add "Challenge This Claim" to fact-check badges**
   - Wire into `fact_check_claims`
   - Pre-fill the claim being challenged
   - Show 40-point reward badge

3. **Build real Hall of Fame data**
   - Replace mock entries with real `security_audit_log` data
   - Show actual verified security reports with permission
   - Link each entry to the contributor's profile

4. **Add changelog credits**
   - "Fixed inaccurate Renogy panel spec — thanks to @username"
   - Feed from `community_points` when `correction_approved`
   - Show on `/changelog` page

5. **Add Sentinel Program link to footer**
   - Every page footer should have: "Found an issue? Report it →"
   - Link to `/report-issue`

### Short-term (Post-Conference, 1-2 months)

6. **Auto-create test cases from community bug reports**
   - When a bug report is verified, auto-generate a test case
   - Credit the reporter in test case metadata
   - Show "Community Submitted" filter in Testing Hub

7. **Peer review interface for Sleuths**
   - Build a simple review queue for 500+ point users
   - Show pending submissions, allow approve/reject/comment
   - Award 15 points per review

8. **Guardian approval workflow**
   - Allow 1000+ point users to approve low-risk spec corrections
   - Define "low-risk" as: single field change, no safety impact, datasheet-backed
   - Log all approvals for audit trail

9. **Sentinel advisory channel**
   - Private Discord/Slack channel for 2500+ point users
   - Early access to beta features
   - Direct line to product team

10. **Profile badge integration**
    - Show Sentinel tier badge on all profile views
    - Show contribution count ("47 spec corrections verified")
    - Link to Hall of Fame

### Medium-term (3-6 months)

11. **AI-assisted submission quality scoring**
    - New edge function: `assess-submission-quality`
    - Gives confidence score to every community submission
    - Low confidence = requires Guardian+ review before reaching specialists
    - High confidence = fast-track to spec checkers

12. **Auto-escalation rules**
    - 3+ Guardian reports on same item = auto-flag for mod review
    - Pattern detection for coordinated abuse
    - Safety mode trigger for mass false reporting

13. **Contributor analytics dashboard**
    - Personal stats: submissions, approval rate, points earned
    - Trending: "You're 50 points from Guardian!"
    - Impact metrics: "Your corrections helped 1,200 builders"

14. **Regional contributor chapters**
    - AU, UK, EU, US contributor groups
    - Region-specific spec accuracy focus
    - Local meetup coordination

### Long-term (6-12 months)

15. **Swag for top contributors**
    - Stickers, hoodies, patches for Sentinel-tier members
    - Not a reward — a recognition token
    - Cost: ~$50/person/year for top 20 contributors

16. **Contributor certification program**
    - "Certified Spec Reviewer" — tested knowledge of electrical specs
    - "Certified Fact Checker" — tested research methodology
    - Badges show on profile, unlock higher privileges

17. **Manufacturer partnership program**
    - Invite manufacturers to verify their own specs
    - "Verified by Renogy" badge on product pages
    - Direct line for manufacturers to submit corrections

18. **Annual contributor summit**
    - Virtual or in-person gathering of top 50 contributors
    - Product roadmap preview
    - Direct feedback session with founders

---

## Conference Pitch Narrative

> "Most platforms have a bug bounty program. We have an **Accuracy & Integrity Program** that covers security vulnerabilities, product spec corrections, fact-check challenges, and bug reports — all tied into a single community reputation system. When someone finds an inaccurate solar panel spec on our platform, they get the same recognition as someone who finds a security vulnerability. Because accuracy IS security when you're building electrical systems."

---

## Success Metrics

| Metric | Target |
|--------|--------|
| Security reports submitted per month | >5 |
| Spec corrections submitted per month | >20 |
| Fact check challenges submitted per month | >10 |
| Bug reports from community per month | >15 |
| Average contributor level progression | Scout → Spotter within 30 days |
| Hall of Fame page views | >100/week |
| Security report response time | <48 hours |
| Spec correction verification time | <7 days |
| False positive rate | <10% |

---

## What NOT To Do

- **No cash rewards** — reputation only. Cash attracts bounty hunters, not community members.
- **No public security disclosure** — security reports are always private until fixed.
- **No mod access to legal cases** — legal stays admin-only to avoid liability.
- **No automated approval** — even Guardian-tier approvals are logged and auditable.
- **No punishment for honest mistakes** — `FALSE_POSITIVE` is -10 points, not a ban.

---

*Last updated: 2026-04-27*
