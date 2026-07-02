import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getActiveSystem } from "@/lib/systemData";

interface MicroCommunity {
  id: string;
  name: string;
  type: "voltage" | "chemistry" | "location" | "brand" | "stage" | "interest";
  icon: string;
  color: string;
  memberCount: number;
  postCount: number;
  matchScore: number;
  description: string;
  tags: string[];
}

const ALL_COMMUNITIES: MicroCommunity[] = [
  // Voltage groups
  { id: "v-12v", name: "12V Members", type: "voltage", icon: "ri-battery-line", color: "var(--color-learn)", memberCount: 342, postCount: 89, matchScore: 0, description: "For anyone running a 12V system", tags: ["12V", "Beginner", "Budget"] },
  { id: "v-24v", name: "24V Members", type: "voltage", icon: "ri-battery-2-charge-line", color: "var(--color-success)", memberCount: 567, postCount: 156, matchScore: 0, description: "The sweet spot for most rigs", tags: ["24V", "Efficient", "Popular"] },
  // Chemistry groups
  { id: "c-lifepo4", name: "LiFePO4 Crew", type: "chemistry", icon: "ri-flashlight-line", color: "var(--color-success)", memberCount: 723, postCount: 234, matchScore: 0, description: "Lithium iron phosphate enthusiasts", tags: ["LiFePO4", "Lithium", "Premium"] },
  { id: "c-agm", name: "AGM Holdouts", type: "chemistry", icon: "ri-battery-line", color: "var(--color-ink-muted)", memberCount: 156, postCount: 45, matchScore: 0, description: "Still running AGM? You're not alone", tags: ["AGM", "Budget", "Proven"] },
  { id: "c-curious", name: "Lithium Curious", type: "chemistry", icon: "ri-question-line", color: "var(--color-learn)", memberCount: 412, postCount: 123, matchScore: 0, description: "Thinking about upgrading to lithium?", tags: ["LiFePO4", "Upgrade", "Questions"] },
  // Location groups
  { id: "l-melbourne", name: "Melbourne Vanlifers", type: "location", icon: "ri-map-pin-line", color: "var(--color-community)", memberCount: 234, postCount: 67, matchScore: 0, description: "Victoria-based members and travellers", tags: ["Melbourne", "VIC", "Meetups"] },
  { id: "l-wa", name: "WA Off-Grid", type: "location", icon: "ri-sun-line", color: "var(--color-build)", memberCount: 189, postCount: 56, matchScore: 0, description: "Western Australia solar champions", tags: ["WA", "Solar", "Remote"] },
  { id: "l-qld", name: "QLD Marine & 4x4", type: "location", icon: "ri-ship-line", color: "var(--color-learn)", memberCount: 145, postCount: 43, matchScore: 0, description: "Queensland boat and 4WD members", tags: ["QLD", "Marine", "4x4"] },
  // Brand groups
  { id: "b-victron", name: "Victron Users", type: "brand", icon: "ri-cpu-line", color: "var(--color-success)", memberCount: 534, postCount: 178, matchScore: 0, description: "Victron Energy components and ecosystem", tags: ["Victron", "MPPT", "Inverter"] },
  { id: "b-redarc", name: "Redarc Fans", type: "brand", icon: "ri-battery-charge-line", color: "var(--color-warning)", memberCount: 234, postCount: 67, matchScore: 0, description: "Australian-made DC-DC and BCDC", tags: ["Redarc", "DC-DC", "Australian"] },
  { id: "b-renogy", name: "Renogy Experiences", type: "brand", icon: "ri-sun-line", color: "var(--color-build)", memberCount: 312, postCount: 89, matchScore: 0, description: "Budget-friendly solar components", tags: ["Renogy", "Budget", "Panels"] },
  // Stage groups
  { id: "s-planning", name: "Planning Phase", type: "stage", icon: "ri-draft-line", color: "var(--color-community)", memberCount: 445, postCount: 134, matchScore: 0, description: "Still designing your rig?", tags: ["Planning", "New", "Questions"] },
  { id: "s-building", name: "Currently Building", type: "stage", icon: "ri-tools-line", color: "var(--color-warning)", memberCount: 378, postCount: 112, matchScore: 0, description: "Mid-build questions and progress", tags: ["Building", "Active", "Help"] },
  { id: "s-living", name: "Living In It", type: "stage", icon: "ri-home-smile-line", color: "var(--color-success)", memberCount: 523, postCount: 167, matchScore: 0, description: "Full-time and part-time living", tags: ["Living", "Experienced", "Tips"] },
  { id: "s-upgrading", name: "Upgrading", type: "stage", icon: "ri-arrow-up-circle-line", color: "var(--color-learn)", memberCount: 289, postCount: 78, matchScore: 0, description: "Improving an existing build", tags: ["Upgrade", "Advanced", "Improvement"] },
  // Interest groups
  { id: "i-fulltime", name: "Full-Time Living", type: "interest", icon: "ri-road-map-line", color: "var(--color-community)", memberCount: 412, postCount: 145, matchScore: 0, description: "Living off-grid full time", tags: ["Full-time", "Lifestyle", "Vanlife"] },
  { id: "i-weekend", name: "Weekend Warriors", type: "interest", icon: "ri-tent-line", color: "var(--color-learn)", memberCount: 356, postCount: 89, matchScore: 0, description: "Weekend trips and short getaways", tags: ["Weekend", "Casual", "Camping"] },
  { id: "i-marine", name: "Marine & Boats", type: "interest", icon: "ri-ship-line", color: "var(--color-learn)", memberCount: 123, postCount: 45, matchScore: 0, description: "Boat and marine electrical systems", tags: ["Marine", "Boat", "Salt"] },
  { id: "i-cabin", name: "Cabin & Remote", type: "interest", icon: "ri-home-4-line", color: "var(--color-success)", memberCount: 198, postCount: 67, matchScore: 0, description: "Off-grid cabins and remote properties", tags: ["Cabin", "Remote", "Property"] },
];

function calculateMatchScore(community: MicroCommunity, system: ReturnType<typeof getActiveSystem>): number {
  if (!system) return community.memberCount; // Fallback to popularity
  let score = 0;

  // Voltage match
  if (community.type === "voltage") {
    if (community.id === "v-12v" && system.voltage === 12) score += 100;
    if (community.id === "v-24v" && system.voltage === 24) score += 100;
  }

  // Chemistry match
  if (community.type === "chemistry") {
    const chem = system.chemistry?.toLowerCase() ?? "";
    if (community.id === "c-lifepo4" && chem.includes("lifepo4")) score += 100;
    if (community.id === "c-agm" && chem.includes("agm")) score += 100;
    if (community.id === "c-curious" && chem.includes("agm")) score += 50; // AGM users are lithium curious
  }

  // Type match
  if (community.type === "interest") {
    const type = system.type?.toLowerCase() ?? "";
    if (community.id === "i-marine" && type.includes("marine")) score += 100;
    if (community.id === "i-cabin" && type.includes("cabin")) score += 100;
    if (community.id === "i-fulltime" && type.includes("van")) score += 40;
  }

  // Base popularity score
  score += community.memberCount * 0.1;

  return score;
}

export default function MicroCommunities() {
  const [communities, setCommunities] = useState<MicroCommunity[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("recommended");
  const [expanded, setExpanded] = useState(false);
  const activeSystem = getActiveSystem();

  useEffect(() => {
    const scored = ALL_COMMUNITIES.map((c) => ({
      ...c,
      matchScore: calculateMatchScore(c, activeSystem),
    })).sort((a, b) => b.matchScore - a.matchScore);
    setCommunities(scored);
  }, [activeSystem]);

  const filtered = activeFilter === "recommended"
    ? communities
    : communities.filter((c) => c.type === activeFilter);

  const displayCommunities = expanded ? filtered : filtered.slice(0, 6);

  const filterButtons = [
    { id: "recommended", label: "For You", icon: "ri-sparkling-line" },
    { id: "voltage", label: "Voltage", icon: "ri-battery-line" },
    { id: "chemistry", label: "Chemistry", icon: "ri-flask-line" },
    { id: "location", label: "Location", icon: "ri-map-pin-line" },
    { id: "brand", label: "Brand", icon: "ri-price-tag-3-line" },
    { id: "stage", label: "Stage", icon: "ri-progress-3-line" },
    { id: "interest", label: "Interest", icon: "ri-heart-line" },
  ];

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-group-2-line text-sm" style={{ color: "var(--color-learn)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Micro-Communities</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
              {ALL_COMMUNITIES.length} groups
            </span>
          </div>
          {activeSystem && (
            <span className="text-[10px]" style={{ color: "var(--color-learn)" }}>
              <i className="ri-sparkling-line text-[9px] mr-1" />
              Matched to your rig
            </span>
          )}
        </div>
        <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
          Small groups of members with similar setups. Higher engagement, deeper connections.
        </p>
      </div>

      {/* Filter buttons */}
      <div className="px-4 pt-3 flex items-center gap-1 overflow-x-auto pb-1">
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            onClick={() => setActiveFilter(btn.id)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
            style={activeFilter === btn.id
              ? { background: "var(--color-learn-12)", color: "var(--color-learn)", border: "1px solid var(--color-learn-30)" }
              : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid transparent" }
            }
          >
            <i className={`${btn.icon} text-[9px]`} />
            {btn.label}
          </button>
        ))}
      </div>

      {/* Community grid */}
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {displayCommunities.map((community) => (
          <div
            key={community.id}
            className="flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer"
            style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-learn)"; (e.currentTarget as HTMLElement).style.background = "var(--color-card)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)"; (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
          >
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: community.color + "15" }}>
              <i className={`${community.icon} text-sm`} style={{ color: community.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{community.name}</span>
                {community.matchScore > 80 && (
                  <span className="text-[8px] font-black px-1 py-0.5 rounded-full" style={{ background: community.color + "15", color: community.color }}>
                    MATCH
                  </span>
                )}
              </div>
              <p className="text-[10px] mb-1.5" style={{ color: "var(--color-ink-muted)" }}>{community.description}</p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[9px] flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-group-line text-[8px]" />
                  {community.memberCount}
                </span>
                <span className="text-[9px] flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-chat-3-line text-[8px]" />
                  {community.postCount} posts
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {community.tags.map((tag) => (
                  <span key={tag} className="text-[8px] px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{tag}</span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {filtered.length > 6 && (
        <div className="px-4 pb-4">
          <button
            onClick={() => setExpanded((v) => !v)}
            className="w-full flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} />
            {expanded ? "Show less" : `Show ${filtered.length - 6} more groups`}
          </button>
        </div>
      )}
    </div>
  );
}