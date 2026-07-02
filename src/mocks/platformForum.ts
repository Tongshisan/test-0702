export interface ForumThread {
  id: string;
  user_id: string | null;
  display_name: string;
  category: ForumCategory;
  title: string;
  body: string;
  tags: string[];
  is_pinned: boolean;
  is_locked: boolean;
  reply_count: number;
  view_count: number;
  reaction_counts: Record<string, number>;
  created_at: string;
}

export interface ForumReply {
  id: string;
  post_id: string;
  user_id: string | null;
  display_name: string;
  body: string;
  parent_id: string | null;
  reaction_counts: Record<string, number>;
  created_at: string;
}

export type ForumCategory =
  | "platform_news"
  | "feature_discussion"
  | "help_support"
  | "general"
  | "bug_reports";

export const FORUM_CATEGORIES: {
  id: ForumCategory;
  label: string;
  description: string;
  icon: string;
  color: string;
  anyoneCanPost: boolean;
}[] = [
  {
    id: "platform_news",
    label: "Platform News",
    description: "Official updates, new features, and announcements",
    icon: "ri-megaphone-line",
    color: "var(--color-warning)",
    anyoneCanPost: false,
  },
  {
    id: "feature_discussion",
    label: "Feature Discussion",
    description: "Ideas, feedback, and deep dives on platform features",
    icon: "ri-lightbulb-line",
    color: "var(--color-success)",
    anyoneCanPost: true,
  },
  {
    id: "help_support",
    label: "Help & Support",
    description: "Questions about using the platform and tools",
    icon: "ri-customer-service-2-line",
    color: "var(--color-learn)",
    anyoneCanPost: true,
  },
  {
    id: "general",
    label: "General",
    description: "Open chat, introductions, off-topic discussions",
    icon: "ri-chat-3-line",
    color: "var(--color-community)",
    anyoneCanPost: true,
  },
  {
    id: "bug_reports",
    label: "Bug Reports",
    description: "Report issues with structured reproduction steps",
    icon: "ri-bug-line",
    color: "var(--color-danger)",
    anyoneCanPost: true,
  },
];

export const MOCK_THREADS: ForumThread[] = [
  {
    id: "t-1",
    user_id: null,
    display_name: "DIY Off-Grid Team",
    category: "platform_news",
    title: "Rig Journal is now live — track your system evolution over time",
    body: "We're excited to announce the new Rig Journal feature. You can now log upgrades, maintenance events, and system changes with photos, notes, and health scores. Each entry is timestamped and linked to your system snapshot at that moment. Perfect for seeing how your build evolved from day one.",
    tags: ["Announcement", "Build Journal", "New Feature"],
    is_pinned: true,
    is_locked: false,
    reply_count: 23,
    view_count: 1842,
    reaction_counts: { helpful: 34, thanks: 18 },
    created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: "t-2",
    user_id: null,
    display_name: "DIY Off-Grid Team",
    category: "platform_news",
    title: "Community Digest v2 — weekly personalised roundups are here",
    body: "Starting this week, every registered builder gets a weekly Community Digest email. It surfaces questions in your voltage range, build updates from builders near you, and trending discussions. You can customise frequency and topics in your profile settings.",
    tags: ["Announcement", "Community Digest", "Email"],
    is_pinned: true,
    is_locked: false,
    reply_count: 15,
    view_count: 1205,
    reaction_counts: { helpful: 28, thanks: 12 },
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: "t-3",
    user_id: null,
    display_name: "VanLifeMike",
    category: "feature_discussion",
    title: "Would love a 'Seasonal Solar Forecast' tool based on location + panel tilt",
    body: "I live in a van that moves between Queensland and Tasmania. It would be amazing if the platform could show me expected solar harvest by month for my current location and panel angle. Something like: 'In July at 42\u00b0S with 30\u00b0 tilt, expect 2.1kWh/day from 400W.' Does anyone else want this?",
    tags: ["Feature Request", "Solar Forecast", "Van"],
    is_pinned: false,
    is_locked: false,
    reply_count: 42,
    view_count: 3100,
    reaction_counts: { helpful: 56, insightful: 23 },
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "t-4",
    user_id: null,
    display_name: "SolarSarah_WA",
    category: "feature_discussion",
    title: "Idea: public rig templates — 'clone this build' with one click",
    body: "There are some incredible builds in the Community Rigs section. What if popular builds could be turned into templates? You click 'Clone' and it pre-fills your system with the same components, voltages, and wiring notes. Then you tweak it for your setup. Would save so much time for beginners.",
    tags: ["Feature Request", "Rig Templates", "Beginners"],
    is_pinned: false,
    is_locked: false,
    reply_count: 31,
    view_count: 2150,
    reaction_counts: { helpful: 44, insightful: 19, thanks: 8 },
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: "t-5",
    user_id: null,
    display_name: "OffGridOliver",
    category: "help_support",
    title: "How do I export my system as a PDF for my electrician?",
    body: "My electrician wants to see a full schematic of my 24V cabin system before he signs off on the AC side. I know the platform generates wiring diagrams, but can I export the whole system — loads, components, voltages, cable sizes — as a single PDF? Where do I find that option?",
    tags: ["PDF Export", "Electrician", "Cabin"],
    is_pinned: false,
    is_locked: false,
    reply_count: 18,
    view_count: 980,
    reaction_counts: { helpful: 12, thanks: 5 },
    created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: "t-6",
    user_id: null,
    display_name: "CabinBuilder_SA",
    category: "help_support",
    title: "My health score dropped from 94% to 71% overnight — what happened?",
    body: "I didn't change anything in my system. The only thing different is I added a new 200W panel yesterday through the Component Wizard. Could adding a panel actually lower my health score? Where can I see a breakdown of what changed and why?",
    tags: ["Health Score", "Component Wizard", "Troubleshooting"],
    is_pinned: false,
    is_locked: false,
    reply_count: 27,
    view_count: 1450,
    reaction_counts: { helpful: 19, thanks: 7 },
    created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
  },
  {
    id: "t-7",
    user_id: null,
    display_name: "MarineMax_QLD",
    category: "general",
    title: "Introduction: liveaboard catamaran, 3 years off-grid, ready to share",
    body: "Hey everyone — I've been lurking for a while but figured it's time to introduce myself. I'm Max, living on a 40ft cat in the Whitsundays. 24V system, 800Ah LiFePO4, 1200W solar, Victron everything. I've learned a lot the hard way and want to pay it forward. Happy to answer marine-specific questions.",
    tags: ["Introduction", "Marine", "Liveaboard"],
    is_pinned: false,
    is_locked: false,
    reply_count: 56,
    view_count: 4200,
    reaction_counts: { helpful: 34, thanks: 21, insightful: 8 },
    created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
  },
  {
    id: "t-8",
    user_id: null,
    display_name: "SolarSarah_WA",
    category: "general",
    title: "What's the most underrated tool on this platform?",
    body: "For me it's the Cable Checker. I thought I had my cable sizes right until I ran everything through it and found two runs that were undersized. Saved me from a potential fire hazard. What tool or feature do you think doesn't get enough love?",
    tags: ["Discussion", "Tools", "Cable Checker"],
    is_pinned: false,
    is_locked: false,
    reply_count: 38,
    view_count: 2800,
    reaction_counts: { helpful: 45, insightful: 31 },
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: "t-9",
    user_id: null,
    display_name: "TechTroubleshooter",
    category: "bug_reports",
    title: "Wire Guide export generates blank page when system has no inverter",
    body: "Steps to reproduce:\n1. Create a 12V system with only battery, solar, and DC loads\n2. Open Wire Guide\n3. Click 'Export as PDF'\n4. Result: blank PDF with just the header\n\nExpected: PDF should show DC wiring diagram and cable table\nActual: Only header renders, rest is blank\n\nBrowser: Chrome 124 on macOS. Happens every time.",
    tags: ["Bug", "Wire Guide", "PDF Export"],
    is_pinned: false,
    is_locked: false,
    reply_count: 12,
    view_count: 340,
    reaction_counts: { helpful: 8 },
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "t-10",
    user_id: null,
    display_name: "VanLifeMike",
    category: "bug_reports",
    title: "Mobile layout: MPPT Sizer results overflow on iPhone 13",
    body: "On iPhone 13 / Safari, the MPPT Sizer results table overflows the viewport. I have to pinch-zoom to see the rightmost columns. The 'Recommended' column is cut off entirely.\n\nSteps:\n1. Open /mppt-sizer on iPhone 13\n2. Enter 600W panels, 24V battery\n3. Scroll to results\n4. Table is wider than screen\n\nExpected: Horizontal scroll or responsive stacked layout\nActual: Content cut off, no scroll",
    tags: ["Bug", "Mobile", "MPPT Sizer", "Responsive"],
    is_pinned: false,
    is_locked: false,
    reply_count: 8,
    view_count: 215,
    reaction_counts: { helpful: 5 },
    created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
  },
];

export const MOCK_REPLIES: Record<string, ForumReply[]> = {
  "t-3": [
    {
      id: "r-1",
      post_id: "t-3",
      user_id: null,
      display_name: "DIY Off-Grid Team",
      body: "This is actually on our roadmap for Q3! We're building a location-aware solar forecast that factors in panel tilt, azimuth, and shading. Your use case — mobile setups that change latitude seasonally — is exactly why we're prioritising it. Would you be open to beta testing when it's ready?",
      parent_id: null,
      reaction_counts: { helpful: 18, thanks: 7 },
      created_at: new Date(Date.now() - 86400000 * 2 + 3600000 * 2).toISOString(),
    },
    {
      id: "r-2",
      post_id: "t-3",
      user_id: null,
      display_name: "SolarSarah_WA",
      body: "Yes absolutely — sign me up for the beta! My panel tilt is adjustable (0-45\u00b0) so I could give good data on how much difference tilt makes.",
      parent_id: "r-1",
      reaction_counts: { helpful: 5 },
      created_at: new Date(Date.now() - 86400000 * 2 + 3600000 * 4).toISOString(),
    },
    {
      id: "r-3",
      post_id: "t-3",
      user_id: null,
      display_name: "CabinBuilder_SA",
      body: "+1 on this. For fixed cabins it would also be useful to see optimal tilt by month so you know when to adjust your array angle if it is adjustable.",
      parent_id: null,
      reaction_counts: { helpful: 12, insightful: 4 },
      created_at: new Date(Date.now() - 86400000 * 2 + 3600000 * 6).toISOString(),
    },
    {
      id: "r-4",
      post_id: "t-3",
      user_id: null,
      display_name: "OffGridOliver",
      body: "I'd pay for this as a standalone feature. Right now I'm using PVWatts and manually adjusting for van movement. Having it integrated with my system data would be a game changer.",
      parent_id: null,
      reaction_counts: { helpful: 8, thanks: 3 },
      created_at: new Date(Date.now() - 86400000 * 1 + 3600000).toISOString(),
    },
  ],
  "t-7": [
    {
      id: "r-5",
      post_id: "t-7",
      user_id: null,
      display_name: "VanLifeMike",
      body: "Welcome Max! Marine setups are so different from van builds — the salt corrosion alone is a whole discipline. What do you use for sealing your charge controllers?",
      parent_id: null,
      reaction_counts: { helpful: 6 },
      created_at: new Date(Date.now() - 86400000 * 6 + 3600000).toISOString(),
    },
    {
      id: "r-6",
      post_id: "t-7",
      user_id: null,
      display_name: "MarineMax_QLD",
      body: "I mount everything inside the cabin, not on deck. The solar panels are on a custom stainless bimini frame. For the MPPT, I built a sealed enclosure with a passive heatsink that vents into the cabin. Tropical humidity is the real enemy — I run a small dehumidifier 24/7.",
      parent_id: "r-5",
      reaction_counts: { helpful: 14, insightful: 8 },
      created_at: new Date(Date.now() - 86400000 * 6 + 3600000 * 3).toISOString(),
    },
    {
      id: "r-7",
      post_id: "t-7",
      user_id: null,
      display_name: "SolarSarah_WA",
      body: "Would love a Marine tag in the community filters. Marine builds get lost among all the van content.",
      parent_id: null,
      reaction_counts: { helpful: 9 },
      created_at: new Date(Date.now() - 86400000 * 5 + 3600000 * 2).toISOString(),
    },
    {
      id: "r-8",
      post_id: "t-7",
      user_id: null,
      display_name: "MarineMax_QLD",
      body: "Agreed. Marine off-grid has unique challenges: galvanic isolation, salt spray, motion fatigue on connectors, different regulations. A dedicated section would help build that knowledge base.",
      parent_id: "r-7",
      reaction_counts: { helpful: 7, insightful: 3 },
      created_at: new Date(Date.now() - 86400000 * 5 + 3600000 * 4).toISOString(),
    },
  ],
  "t-9": [
    {
      id: "r-9",
      post_id: "t-9",
      user_id: null,
      display_name: "DIY Off-Grid Team",
      body: "Confirmed bug — thanks for the detailed report. Fix is going out in the next deploy. I'll update this thread when it's live.",
      parent_id: null,
      reaction_counts: { helpful: 10, thanks: 4 },
      created_at: new Date(Date.now() - 86400000 * 2 + 3600000).toISOString(),
    },
    {
      id: "r-10",
      post_id: "t-9",
      user_id: null,
      display_name: "TechTroubleshooter",
      body: "Amazing turnaround — thank you! I'll test again after the deploy and confirm.",
      parent_id: "r-9",
      reaction_counts: { thanks: 2 },
      created_at: new Date(Date.now() - 86400000 * 2 + 3600000 * 2).toISOString(),
    },
  ],
};