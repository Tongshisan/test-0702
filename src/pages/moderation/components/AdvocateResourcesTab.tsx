import { useState } from "react";

interface Resource {
  id: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  content: string;
  tags: string[];
}

const RESOURCES: Resource[] = [
  {
    id: "solar-sizing",
    title: "How to explain solar sizing",
    description: "A plain-English guide to help users understand how much solar they need",
    category: "Talking Points",
    icon: "ri-sun-line",
    color: "#f59e0b",
    tags: ["solar", "sizing", "beginner"],
    content: `**The simple version:**
Solar sizing comes down to two questions: how much power do you use per day, and how many hours of good sun do you get?

**The formula:**
Daily usage (Wh) ÷ Peak sun hours = Solar watts needed

**Example:**
If you use 500Wh per day and get 5 hours of sun, you need 100W of solar minimum. But always add 20-30% buffer for cloudy days and inefficiency.

**Common mistakes to watch for:**
- Users forgetting to account for cloudy days
- Not including charging losses (typically 20%)
- Confusing panel watts with actual output

**Good follow-up questions to ask:**
- "What's your biggest power draw?" (usually fridge)
- "Where do you mostly camp — sunny or shaded?"
- "Do you have alternator charging as backup?"`,
  },
  {
    id: "first-rig",
    title: "Common first rig mistakes",
    description: "The top 5 things new builders get wrong and how to help them avoid it",
    category: "Talking Points",
    icon: "ri-tools-line",
    color: "#f97316",
    tags: ["rig", "beginner", "mistakes"],
    content: `**The top 5 first-rig mistakes:**

1. **Undersizing the battery** — Most people underestimate how much power a fridge uses. A 100Ah battery sounds like a lot until you realise a 12V fridge draws 40-60Ah per day.

2. **Skipping the fuse near the battery** — This is a safety issue, not just a best practice. Every wire from the battery needs a fuse within 300mm.

3. **Wrong cable sizing** — Undersized cables cause voltage drop and heat. The calculator handles this but users often ignore the warnings.

4. **No MPPT controller** — PWM controllers waste 20-30% of solar. MPPT is worth the extra cost.

5. **Not planning for cloudy days** — A system that works perfectly in summer may fail in winter. Always ask about their worst-case scenario.

**How to help:**
Point them to the Rig Wizard — it walks through all of this step by step. If they're stuck on a specific component, the calculators are the best tool.`,
  },
  {
    id: "rig-wizard",
    title: "How to guide someone through the Rig Wizard",
    description: "Step-by-step walkthrough you can share with a new user",
    category: "How-To Guides",
    icon: "ri-magic-line",
    color: "#8b5cf6",
    tags: ["rig", "wizard", "onboarding"],
    content: `**The Rig Wizard walkthrough:**

The Rig Wizard is at /rigs — it's the fastest way to get a new user set up.

**Step 1: Vehicle type**
Ask them what they're building for — van, ute, caravan, boat? This affects the defaults.

**Step 2: Usage profile**
How many days off-grid? What appliances? This is the most important step — get them to be honest about their fridge, lights, and devices.

**Step 3: Location**
Where do they mostly camp? This affects solar hours and temperature derating.

**Step 4: Budget**
The wizard adjusts recommendations based on budget. Don't skip this.

**Step 5: Review**
The wizard generates a complete system recommendation. Walk them through it — explain why each component was chosen.

**If they get stuck:**
- "What step are you on?" — most people get stuck on the usage profile
- "What's your fridge?" — this is usually the blocker
- Point them to the Load Calculator if they want to be precise`,
  },
  {
    id: "trip-planner",
    title: "How to use the Trip Planner",
    description: "Quick guide to help users plan their first trip with the tool",
    category: "How-To Guides",
    icon: "ri-map-pin-line",
    color: "#22c55e",
    tags: ["trip", "planner", "feature"],
    content: `**Trip Planner basics:**

The Trip Planner is at /trip-planner. It helps users plan a route, check solar viability at each stop, and see if their system can handle the trip.

**Key features to highlight:**
- Add stops along the route
- See solar hours at each location
- Check if battery will last between stops
- Get weather forecasts for the trip dates

**Common questions:**
- "Will my battery last?" — the planner shows SOC at each stop
- "How much solar will I get?" — it uses real sun data for each location
- "What if it's cloudy?" — there's a weather forecast integration

**How to help a user get started:**
1. Go to /trip-planner
2. Add their destination
3. Add stops along the way
4. Check the power budget panel on the right
5. If the SOC drops too low, suggest adding solar or reducing loads`,
  },
  {
    id: "watt-tips",
    title: "Getting the most out of Watt",
    description: "Tips for helping users ask better questions and get better answers",
    category: "Feature Tips",
    icon: "ri-robot-line",
    color: "#14b8a6",
    tags: ["watt", "ai", "tips"],
    content: `**How to help users get better answers from Watt:**

Watt works best when users give it context. Here's what to tell them:

**Good prompts:**
- "I have a 200Ah lithium battery and a 100W fridge. How long will it last?"
- "My MPPT is showing low output. What could cause this?"
- "I want to add a second battery. What do I need to change?"

**Bad prompts:**
- "How does solar work?" (too vague)
- "Is my system good?" (no context)
- "Help" (no information)

**The key tip:**
Tell Watt what you have first, then ask the question. The more context, the better the answer.

**If Watt gives a wrong answer:**
- Ask it to explain its reasoning
- Give it the correct information and ask it to recalculate
- If it's still wrong, flag it with the thumbs down button — this helps us improve it

**When to escalate to a human:**
- Safety questions (wiring, fusing, grounding)
- Complex multi-component questions
- When the user is frustrated after 2-3 attempts`,
  },
  {
    id: "outreach-templates",
    title: "Outreach message templates",
    description: "Copy-paste templates for common outreach scenarios",
    category: "Templates",
    icon: "ri-chat-smile-2-line",
    color: "#ec4899",
    tags: ["outreach", "templates", "messaging"],
    content: `**Welcome message (new user, no rig):**
"Hey! Welcome to the community — I'm one of the advocates here and just wanted to say hi. If you're thinking about setting up your first rig and not sure where to start, I've been through it myself and happy to point you in the right direction. No pressure at all, just here if you need it!"

**Stuck on rig setup:**
"Hey! I noticed you started setting up your rig a little while back — just wanted to check in and see if you got stuck anywhere or if there's anything I can help with. Sometimes the first setup can feel a bit overwhelming but it gets easier once you get going!"

**Unanswered question:**
"Hey! I spotted your question in the community and wanted to make sure it doesn't get lost. I'll try to get someone with the right knowledge to take a look — and if I can help directly I will. Thanks for contributing to the community!"

**After Watt couldn't help:**
"Hey! I saw you had a question that might not have been fully answered — I'm one of the community advocates here and I'd love to help if I can. What were you trying to figure out? Happy to take a look."

**General check-in:**
"Hey! Just checking in — I'm one of the community advocates here. How are you finding things so far? If there's anything you're trying to figure out or any features you haven't explored yet, I'm happy to help point you in the right direction."`,
  },
];

const CATEGORIES = [...new Set(RESOURCES.map((r) => r.category))];

export default function AdvocateResourcesTab({
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [search, setSearch] = useState("");

  const filtered = RESOURCES.filter((r) => {
    if (selectedCategory !== "all" && r.category !== selectedCategory) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.tags.some((t) => t.includes(q))
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div
        className="rounded-xl p-4"
        style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${accent}15` }}
          >
            <i className="ri-book-open-line text-sm" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: text }}>
              Advocate Resources
            </p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              Talking points, how-to guides, and templates to help you support users confidently.
              Reference these when you&apos;re not sure how to explain something.
            </p>
          </div>
        </div>
      </div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <i
            className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs"
            style={{ color: textFaint }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resources..."
            className="w-full pl-8 pr-3 py-2 rounded-xl text-sm focus:outline-none"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setSelectedCategory("all")}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{
              border: `1px solid ${selectedCategory === "all" ? accent : border}`,
              color: selectedCategory === "all" ? accent : textMuted,
              background: selectedCategory === "all" ? `${accent}10` : cardBg,
            }}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{
                border: `1px solid ${selectedCategory === cat ? accent : border}`,
                color: selectedCategory === cat ? accent : textMuted,
                background: selectedCategory === cat ? `${accent}10` : cardBg,
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Resource grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filtered.map((r) => (
          <button
            key={r.id}
            onClick={() => setSelectedResource(r)}
            className="flex items-start gap-3 p-4 rounded-xl text-left transition-all cursor-pointer w-full"
            style={{ border: `1px solid ${border}`, background: cardBg }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = r.color;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = border;
            }}
          >
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${r.color}12` }}
            >
              <i className={`${r.icon} text-base`} style={{ color: r.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: text }}>
                {r.title}
              </p>
              <p className="text-xs leading-relaxed mb-2" style={{ color: textMuted }}>
                {r.description}
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{ color: r.color, background: `${r.color}12` }}
                >
                  {r.category}
                </span>
                {r.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap"
                    style={{ color: textFaint, background: `${textFaint}12` }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <i className="ri-arrow-right-line text-sm flex-shrink-0 mt-1" style={{ color: textFaint }} />
          </button>
        ))}
      </div>

      {/* Resource detail modal */}
      {selectedResource && (
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setSelectedResource(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl max-h-[90vh] overflow-y-auto"
            style={{ background: cardBg, border: `1px solid ${border}` }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-3 px-5 py-4 sticky top-0 z-10 rounded-t-2xl"
              style={{ background: cardBg, borderBottom: `1px solid ${border}` }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${selectedResource.color}15` }}
              >
                <i
                  className={`${selectedResource.icon} text-base`}
                  style={{ color: selectedResource.color }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate" style={{ color: text }}>
                  {selectedResource.title}
                </p>
                <p className="text-[10px]" style={{ color: textFaint }}>
                  {selectedResource.category}
                </p>
              </div>
              <button
                onClick={() => setSelectedResource(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                style={{ color: textMuted }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <div className="p-5">
              <div
                className="rounded-xl p-4"
                style={{ background: sidebarBg, border: `1px solid ${border}` }}
              >
                <pre
                  className="text-xs leading-relaxed whitespace-pre-wrap font-sans"
                  style={{ color: textMuted }}
                >
                  {selectedResource.content}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
