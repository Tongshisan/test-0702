/**
 * Build Personality Quiz — 3 questions that filter builds by lifestyle
 * Used in the gallery to help guests find their "tribe"
 */

export interface PersonalityQuestion {
  id: string;
  question: string;
  options: {
    id: string;
    label: string;
    icon: string;
    description: string;
    tags: string[];
  }[];
}

export const PERSONALITY_QUESTIONS: PersonalityQuestion[] = [
  {
    id: "usage",
    question: "How do you use your setup?",
    options: [
      {
        id: "weekend",
        label: "Weekend Warrior",
        icon: "ri-tent-line",
        description: "Short trips, Friday to Sunday",
        tags: ["weekend"],
      },
      {
        id: "fulltime",
        label: "Full-Time Living",
        icon: "ri-home-smile-line",
        description: "This is my home, every day",
        tags: ["fulltime"],
      },
      {
        id: "work",
        label: "Work & Create",
        icon: "ri-tools-line",
        description: "Workshop, studio, or mobile office",
        tags: ["work"],
      },
      {
        id: "adventure",
        label: "Adventure Seeker",
        icon: "ri-compass-3-line",
        description: "Remote, off-grid, go anywhere",
        tags: ["weekend", "fulltime"],
      },
    ],
  },
  {
    id: "comfort",
    question: "What matters most?",
    options: [
      {
        id: "power",
        label: "Power Hungry",
        icon: "ri-flashlight-line",
        description: "AC, microwave, all the comforts",
        tags: ["high-power"],
      },
      {
        id: "balanced",
        label: "Balanced",
        icon: "ri-scales-3-line",
        description: "Fridge, lights, laptop — the essentials",
        tags: ["balanced"],
      },
      {
        id: "minimal",
        label: "Minimalist",
        icon: "ri-leaf-line",
        description: "Less is more. Lights and phone only",
        tags: ["minimal"],
      },
      {
        id: "tools",
        label: "Tool Heavy",
        icon: "ri-hammer-line",
        description: "Welder, grinder, power tools",
        tags: ["high-power"],
      },
    ],
  },
  {
    id: "climate",
    question: "Where do you spend most time?",
    options: [
      {
        id: "cold",
        label: "Cold & Wet",
        icon: "ri-snowflake-line",
        description: "Heater on, diesel burning, grey skies",
        tags: ["cold-climate"],
      },
      {
        id: "temperate",
        label: "Mild & Green",
        icon: "ri-plant-line",
        description: "Four seasons, moderate sun",
        tags: ["temperate"],
      },
      {
        id: "hot",
        label: "Hot & Sunny",
        icon: "ri-sun-line",
        description: "AC needed, endless sun hours",
        tags: ["hot-climate"],
      },
      {
        id: "variable",
        label: "All Over",
        icon: "ri-earth-line",
        description: "Chasing seasons, changing locations",
        tags: ["variable"],
      },
    ],
  },
];

export interface PersonalityResult {
  label: string;
  icon: string;
  color: string;
  description: string;
  badgeText: string;
}

export function getPersonalityResult(answers: string[]): PersonalityResult {
  const has = (id: string) => answers.includes(id);

  if (has("fulltime") && has("minimal") && has("temperate")) {
    return {
      label: "Off-Grid Purist",
      icon: "ri-leaf-line",
      color: "#22c55e",
      description: "You want simplicity, self-sufficiency, and silence.",
      badgeText: "Purist",
    };
  }
  if (has("weekend") && has("balanced") && has("temperate")) {
    return {
      label: "Weekend Escapist",
      icon: "ri-tent-line",
      color: "#e8a020",
      description: "Friday night, hit the road. Sunday, back to reality.",
      badgeText: "Escapist",
    };
  }
  if (has("work") && has("tools") && has("cold")) {
    return {
      label: "Hardcore Maker",
      icon: "ri-hammer-line",
      color: "#f97316",
      description: "Your setup is a workshop that happens to have wheels.",
      badgeText: "Maker",
    };
  }
  if (has("fulltime") && has("power") && has("hot")) {
    return {
      label: "Digital Nomad",
      icon: "ri-wifi-line",
      color: "#38bdf8",
      description: "Starlink, AC, and a standing desk. Office anywhere.",
      badgeText: "Nomad",
    };
  }
  if (has("adventure") && has("minimal") && has("variable")) {
    return {
      label: "Trailblazer",
      icon: "ri-compass-3-line",
      color: "#a78bfa",
      description: "Remote tracks, no reception, total freedom.",
      badgeText: "Trailblazer",
    };
  }
  if (has("weekend") && has("power") && has("cold")) {
    return {
      label: "Comfort Camper",
      icon: "ri-hotel-bed-line",
      color: "#f472b6",
      description: "Why rough it? You want heat, Netflix, and a warm bed.",
      badgeText: "Comfort",
    };
  }

  // Default
  return {
    label: "Curious Explorer",
    icon: "ri-search-eye-line",
    color: "#6b7c6e",
    description: "You're figuring it out. These builds will inspire you.",
    badgeText: "Explorer",
  };
}