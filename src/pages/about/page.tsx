import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { HubHero } from "@/components/feature/HeroShell";
import ReportPageIssue from "@/components/feature/ReportPageIssue";

const WHY_DIFFERENT = [
  { icon: "ri-shield-check-line", color: "var(--color-success)", title: "100% Independent", desc: "No brand sponsorships. No affiliate commissions. No manufacturer influence. Every recommendation is based on what actually works." },
  { icon: "ri-gift-line", color: "var(--color-build)", title: "Honest About Free vs Paid", desc: "Scout is free forever. Builder and Traveller unlock advanced features via subscription. No hidden fees, no bait-and-switch. We reserve the right to move features between tiers with at least 30 days notice." },
  { icon: "ri-group-line", color: "var(--color-community)", title: "Community-Driven", desc: "Built by the community, for the community. Real builds, real prices, real answers — not marketing copy." },
  { icon: "ri-tools-line", color: "var(--color-learn)", title: "Real Experience", desc: "Built by someone who started with copper wire wrapped around battery terminals. Every piece of content comes from real-world experience." },
];

export default function AboutPage() {
  return (
    <PageShell
      seoTitle="About DIY Off-Grid Advisor — Founder Story & Mission"
      seoDescription="Built by Jonty, an IT veteran and off-grid enthusiast. A community-driven platform that knows YOUR rig — backed by real experience, not brand sponsorships."
      seoKeywords="about DIY off-grid advisor, off-grid community platform, Jonty founder, solar system design"
      canonical="/about"
      contentPadding="py-0"
      hero={
        <HubHero
          badgeLabel="Our Story"
          badgeIcon="ri-heart-line"
          badgeColor="var(--color-learn)"
          title="Built by someone who got it wrong first, then got obsessed."
          subtitle="An IT veteran who tried to boil water with copper wire wrapped around a battery terminal — and got so confused he decided to build the platform he wished he'd had."
          primaryCTA={{ label: "Ask Watt a Question", to: "/support-hub", icon: "r\i-robot-2-line" }}
          secondaryCTA={{ label: "Join the Community", to: "/community-hub", icon: "ri-group-line" }}
          stats={[
            { label: "Guides", value: "20+", icon: "ri-book-open-line" },
            { label: "Tools", value: "40+", icon: "ri-tools-line" },
            { label: "Countries", value: "8+", icon: "ri-global-line" },
            { label: "Members", value: "3,500+", icon: "ri-group-line" },
          ]}
        />
      }
    >
      {/* ── Opening Hook: The Copper Wire Moment ── */}
      <section
        className="py-16 px-6 border-b"
        style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
      >
        <div className="max-w-4xl mx-auto text-center">
          <div
            className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-8 tracking-widest uppercase"
            style={{
              background:
                "color-mix(in srgb, var(--color-build) 10%, transparent)",
              border:
                "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)",
              color: "var(--color-build)",
            }}
          >
            <i className="ri-flashlight-line" />
            The Moment It All Started
          </div>
          <h2
            className="text-3xl md:text-5xl font-extrabold mb-6 leading-tight"
            style={{ color: "var(--color-ink)" }}
          >
            I wrapped copper wire around a battery terminal
            <br />
            <span style={{ color: "var(--color-build)" }}>
              and couldn't figure out why the kettle wouldn't boil.
            </span>
          </h2>
          <p
            className="text-lg leading-relaxed max-w-2xl mx-auto"
            style={{ color: "var(--color-ink-muted)" }}
          >
            No lugs. No fuses. Just a 2000W inverter, a 110Ah lead-acid battery,
            and genuine confusion. I tried to find answers and got more confused —
            every Facebook group and Reddit thread had a different opinion, and I had
            no way to know who was right.
          </p>
        </div>
      </section>

      {/* ── Founder Journey (tightened) ── */}
      <section
        className="py-16 px-6 border-b"
        style={{
          background: "var(--color-surface-muted)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10 items-start">
            {/* Left — story */}
            <div className="lg:col-span-3">
              <div
                className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-6 tracking-widest uppercase"
                style={{
                  background:
                    "color-mix(in srgb, var(--color-learn) 10%, transparent)",
                  border:
                    "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)",
                  color: "var(--color-learn)",
                }}
              >
                <i className="ri-user-heart-line" />
                The Founder
              </div>
              <h2
                className="text-3xl md:text-4xl font-extrabold mb-5 leading-tight"
                style={{ color: "var(--color-ink)" }}
              >
                From confused beginner to the person
                <br />
                <span style={{ color: "var(--color-learn)" }}>
                  answering your questions at 6am.
                </span>
              </h2>

              <div
                className="space-y-4 text-base leading-relaxed"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <p>
                  I am Jonty. 30 years in IT. Logical thinker, lover of the outdoors
                  — and the creature comforts that make it worth doing. Cold beer at
                  the end of a long drive. A proper coffee in the morning. Air
                  conditioning when it is 38 degrees outside.
                </p>
                <p>
                  I bought a campervan and outsourced the electrical. But the
                  interest grew — I started answering questions in Facebook groups
                  to learn faster, and I saw the same dangerous advice getting
                  repeated over and over.
                </p>
                <p>
                  Renogy approached me to moderate their global group. In less than
                  a year I had accumulated over{" "}
                  <strong>100,000 interactions</strong> — not from memes, from
                  actually helping people wire their systems safely. I started my own
                  group, <strong>Renogy for Beginners</strong>, now 3,500+ members. A
                  warm, supportive space without the trolls.
                </p>
                <p>
                  Here is the thing though — I do not just run this platform. I{" "}
                  <em>use</em> it. Every day. I own and rent out my campervan. When
                  someone books it I need to know they will have sufficient power.
                  When I travel I need to know my power strategy for the coming days
                  — am I driving tomorrow? What is the weather doing? Do I have
                  enough to run the aircon this week?
                </p>
                <p>
                  I eventually pulled out the outsourced install and rewired it
                  myself. Now I need to know my cables are sized right, my fuses are
                  correct, and my setup is compliant. This platform was built
                  because I needed it myself.
                </p>
              </div>

              <div className="flex items-center gap-4 mt-8 pt-6 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                <img
                  src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/fc9c55f48255266bbdbf3939dd6b7e50.png"
                  alt="Jonty — Founder of DIY Off-Grid Advisor"
                  className="w-14 h-14 rounded-full object-cover object-top flex-shrink-0"
                />
                <div>
                  <p className="font-bold text-sm" style={{ color: "var(--color-ink)" }}>Jonty</p>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>IT Veteran · Off-Grid Enthusiast · Community Builder</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Founder, Renogy for Beginners · Former moderator, Renogy Global</p>
                </div>
              </div>
            </div>

            {/* Right — key moments */}
            <div className="lg:col-span-2 space-y-4">
              {[
                {
                  icon: "ri-group-line",
                  color: "var(--color-warning)",
                  title: "100,000+ Interactions",
                  text: "Moderated Renogy's global group and built Renogy for Beginners (3,500+ members). Every answer made me better.",
                },
                {
                  icon: "ri-car-line",
                  color: "var(--color-success)",
                  title: "Real-World Use",
                  text: "I own and rent out my campervan. I use this platform daily to manage power for every booking and every trip.",
                },
                {
                  icon: "ri-hammer-line",
                  color: "var(--color-danger)",
                  title: "Did It Myself",
                  text: "Pulled out the outsourced install and rewired it myself. Now I need to know my cables, fuses, and compliance are correct.",
                },
                {
                  icon: "ri-lightbulb-line",
                  color: "var(--color-learn)",
                  title: "Why It Exists",
                  text: "The same questions. The same dangerous advice. The same confusion. There had to be a better way than scattered Facebook threads.",
                },
              ].map((moment, i) => (
                <div
                  key={i}
                  className="bg-white border rounded-2xl p-5 flex gap-4"
                  style={{ borderColor: "var(--color-surface-border)" }}
                >
                  <div
                    className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                    style={{
                      background: `${moment.color}12`,
                      border: `1px solid ${moment.color}25`,
                    }}
                  >
                    <i
                      className={`${moment.icon} text-lg`}
                      style={{ color: moment.color }}
                    />
                  </div>
                  <div>
                    <p
                      className="font-bold text-sm mb-1"
                      style={{ color: "var(--color-ink)" }}
                    >
                      {moment.title}
                    </p>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      {moment.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── What We Stand For (4 values, WHY_DIFFERENT) ── */}
      <section
        className="py-16 px-6 border-b"
        style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
      >
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <div
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
              style={{
                background: "color-mix(in srgb, var(--color-build) 12%, transparent)",
                border: "1px solid color-mix(in srgb, var(--color-build) 25%, transparent)",
                color: "var(--color-build)",
              }}
            >
              <i className="ri-community-line" />
              What We Stand For
            </div>
            <h2
              className="text-3xl md:text-4xl font-extrabold mb-3"
              style={{ color: "var(--color-ink)" }}
            >
              Independent. Experienced. Community-First.
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WHY_DIFFERENT.map((v) => (
              <div
                key={v.title}
                className="bg-white border rounded-2xl p-6"
                style={{ borderColor: "var(--color-surface-border)" }}
              >
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl mb-4"
                  style={{
                    background: `${v.color}12`,
                    border: `1px solid ${v.color}20`,
                  }}
                >
                  <i className={`${v.icon} text-lg`} style={{ color: v.color }} />
                </div>
                <p
                  className="font-bold text-sm mb-2"
                  style={{ color: "var(--color-ink)" }}
                >
                  {v.title}
                </p>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  {v.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Mission Statement (END on mission) ── */}
      <section
        className="py-16 px-6 border-b"
        style={{
          background: "var(--color-surface-muted)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-8 tracking-widest uppercase"
            style={{
              background: "color-mix(in srgb, var(--color-build) 12%, transparent)",
              border: "1px solid color-mix(in srgb, var(--color-build) 25%, transparent)",
              color: "var(--color-build)",
            }}
          >
            <i className="ri-flag-line" />
            Our Mission
          </div>
          <blockquote
            className="text-2xl md:text-4xl font-extrabold leading-tight mb-5"
            style={{ color: "var(--color-ink)" }}
          >
            To create a community-driven platform, built by passionate people,
            backed by experts and not influenced by big brands, that{" "}
            <span style={{ color: "var(--color-learn)" }}>
              removes the complexity of going off-grid — with every tool
              interconnected to your actual rig.
            </span>
          </blockquote>
          <p
            className="text-base max-w-2xl mx-auto leading-relaxed"
            style={{ color: "var(--color-ink-muted)" }}
          >
            That is it. That is the whole thing. Every guide, every tool, every
            answer — all connected to one source of truth: your actual rig.
          </p>
        </div>
      </section>

      {/* ── Bottom CTA ── */}
      <section
        className="relative overflow-hidden py-16 px-6"
        style={{ background: "var(--color-surface-muted)" }}
      >
        <div className="relative max-w-3xl mx-auto text-center">
          <div
            className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-6 tracking-widest uppercase"
            style={{
              background:
                "color-mix(in srgb, var(--color-learn) 10%, transparent)",
              border:
                "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)",
              color: "var(--color-learn)",
            }}
          >
            <i className="ri-rocket-2-line" />
            Ready?
          </div>
          <h2
            className="text-3xl md:text-4xl font-extrabold mb-4 leading-tight"
            style={{ color: "var(--color-ink)" }}
          >
            Start free. Use the tools before you commit.
          </h2>
          <p
            className="text-base leading-relaxed mb-8 max-w-xl mx-auto"
            style={{ color: "var(--color-ink-muted)" }}
          >
            Size your system, check your cables, plan your trip — all against
            your actual rig and location. No credit card required.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/new-rig"
              className="inline-flex items-center gap-2 text-white font-bold text-base px-8 py-4 rounded-full transition-colors whitespace-nowrap cursor-pointer"
              style={{ backgroundColor: "var(--color-learn)" }}
            >
              <i className="ri-tools-line" /> Size Your System
            </Link>
            <Link
              to="/support-hub"
              className="inline-flex items-center gap-2 border font-semibold text-base px-8 py-4 rounded-full transition-colors whitespace-nowrap cursor-pointer"
              style={{
                borderColor: "var(--color-border)",
                color: "var(--color-ink-muted)",
              }}
            >
              <i className="ri-robot-2-line" /> Ask Watt a Question
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-6 pb-8">
        <ReportPageIssue
          pageLabel="About — DIY Off-Grid Advisor"
          defaultType="data"
          fieldName="Incorrect or outdated information"
          variant="banner"
        />
      </div>
    </PageShell>
  );
}