// ── Rules Registry — The living rulebook for off-grid electrical systems ─────
// Public browsable rulebook. Experts can challenge. Community can vote.
// URL: /rules

import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import HubShell from "@/components/feature/HubShell";
import {
  RULE_CATEGORIES,
  RULES_REGISTRY,
  getRulesByCategory,
  getRuleStats,
} from "@/mocks/rulesRegistry";
import type { RuleCategoryKey, RuleItem } from "@/mocks/rulesRegistry";
import RuleCategoryCard from "./components/RuleCategoryCard";
import RuleDetailModal from "./components/RuleDetailModal";

export default function RulesRegistryPage() {
  const [expandedCategory, setExpandedCategory] = useState<RuleCategoryKey | null>(null);
  const [selectedRule, setSelectedRule] = useState<RuleItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSeverity, setFilterSeverity] = useState<string | null>(null);

  const stats = useMemo(() => getRuleStats(), []);

  const filteredRules = useMemo(() => {
    if (!searchQuery && !filterSeverity) return null;
    return RULES_REGISTRY.filter((r) => {
      const matchesSearch = !searchQuery ||
        r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.rule.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesSeverity = !filterSeverity || r.severity === filterSeverity;
      return matchesSearch && matchesSeverity;
    });
  }, [searchQuery, filterSeverity]);

  const toggleCategory = (key: RuleCategoryKey) => {
    setExpandedCategory((prev) => (prev === key ? null : key));
  };

  return (
    <HubShell
      hubName="Rules Registry"
      hubTagline="The living rulebook for off-grid electrical systems"
      hubColor="var(--color-learn)"
      hubIcon="ri-shield-check-line"
      tabs={[]}
      activeTab=""
      onTabChange={() => {}}
      heroStats={[
        { label: "Total Rules", value: stats.total, icon: "ri-file-list-3-line" },
        { label: "Hard Rules", value: stats.hard, icon: "ri-shield-check-line" },
        { label: "Established", value: stats.established, icon: "ri-check-double-line" },
        { label: "Expert Verified", value: stats.expert, icon: "ri-user-star-line" },
      ]}
      seoTitle="Rules Registry — Off-Grid Electrical Standards | DIY Off-Grid Advisor"
      seoDescription="Expert-validated rulebook for off-grid solar, battery, and electrical system design. Browse, search, and challenge rules."
      seoKeywords="off-grid rules, solar standards, battery safety, electrical regulations, cable sizing, voltage drop"
      canonical="/rules"
      pageContext={{
        icon: "ri-shield-check-line",
        heading: "The living rulebook for off-grid electrical systems",
        description: "Browse, search, and challenge expert-validated rules. Every rule has citations, case studies, and community discussion.",
        color: "var(--color-learn)",
        aiPage: "rules",
      }}
    >
      {/* Search and filters */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rules by keyword, tag, or topic..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
            />
          </div>
          <div className="flex gap-2">
            {[
              { key: null as string | null, label: "All", color: "var(--color-ink-muted)" },
              { key: "hard", label: "Hard", color: "var(--color-danger)" },
              { key: "soft", label: "Soft", color: "var(--color-warning)" },
              { key: "info", label: "Info", color: "var(--color-info)" },
            ].map((f) => (
              <button
                key={f.label}
                onClick={() => setFilterSeverity(f.key === filterSeverity ? null : f.key)}
                className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={{
                  background: filterSeverity === f.key ? `${f.color}15` : "var(--color-surface-alt)",
                  color: filterSeverity === f.key ? f.color : "var(--color-ink-muted)",
                  border: `1px solid ${filterSeverity === f.key ? `${f.color}30` : "var(--color-surface-border)"}`,
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search results */}
      {filteredRules && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              {filteredRules.length} rule{filteredRules.length !== 1 ? "s" : ""} found
            </p>
            <button
              onClick={() => { setSearchQuery(""); setFilterSeverity(null); }}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: "var(--color-learn)" }}
            >
              Clear filters
            </button>
          </div>
          <div className="space-y-2">
            {filteredRules.map((rule) => {
              const cat = RULE_CATEGORIES.find((c) => c.key === rule.category);
              return (
                <button
                  key={rule.id}
                  onClick={() => setSelectedRule(rule)}
                  className="w-full text-left rounded-xl border p-4 transition-all cursor-pointer"
                  style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${cat?.accentColor}12`, color: cat?.accentColor }}>
                      {rule.id}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{
                      background: rule.severity === "hard" ? "rgba(239,68,68,0.1)" : rule.severity === "soft" ? "rgba(249,115,22,0.1)" : "rgba(8,145,178,0.1)",
                      color: rule.severity === "hard" ? "var(--color-danger)" : rule.severity === "soft" ? "var(--color-warning)" : "var(--color-info)",
                    }}>
                      {rule.severity}
                    </span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {cat?.label}
                    </span>
                  </div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{rule.title}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{rule.rule}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category cards */}
      {!filteredRules && (
        <div className="space-y-4">
          {RULE_CATEGORIES.map((category) => (
            <RuleCategoryCard
              key={category.key}
              category={category}
              rules={getRulesByCategory(category.key)}
              isExpanded={expandedCategory === category.key}
              onToggle={() => toggleCategory(category.key)}
              onSelectRule={(rule) => setSelectedRule(rule)}
            />
          ))}
        </div>
      )}

      {/* Wire Guide CTA */}
      <div className="mb-10">
        <div
          className="rounded-2xl border p-6 flex flex-col sm:flex-row items-center gap-5"
          style={{
            background: "linear-gradient(135deg, rgba(45,106,79,0.06) 0%, rgba(99,102,241,0.04) 100%)",
            borderColor: "color-mix(in srgb, var(--color-learn) 20%, var(--color-surface-border))",
          }}
        >
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className="ri-git-branch-line text-2xl" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
              Ready to wire your rig?
            </p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              The Wire Guide takes your specific components and generates a step-by-step wiring checklist, cable size calculations, and safety checks tailored to YOUR build.
            </p>
          </div>
          <Link
            to="/installation"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0 animate-press"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-git-branch-line" />
            Open Wire Guide
          </Link>
        </div>
      </div>

      {/* Rule detail modal */}
      <RuleDetailModal rule={selectedRule} onClose={() => setSelectedRule(null)} />
    </HubShell>
  );
}