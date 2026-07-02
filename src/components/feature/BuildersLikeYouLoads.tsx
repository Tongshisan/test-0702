/**
 * BuildersLikeYouLoads
 *
 * Enhanced version of BuildersLikeYou that shows actual load suggestions
 * based on what similar rigs in the community have added.
 *
 * "Builders with a 200Ah LiFePO4 van also typically add..."
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { getBuildersLikeYouLoadSuggestions, type BuilderSuggestion } from "@/lib/loadIntelligence";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import { DC_LOAD_PRESETS, AC_LOAD_PRESETS } from "@/pages/rig-hub/loads/data";

interface Props {
  setupType: string;
  voltage: number;
  existingPresetIds: string[];
  color: string;
  onAddSuggestion: (item: LoadItem) => void;
  limit?: number;
}

export default function BuildersLikeYouLoads({
  setupType,
  voltage,
  existingPresetIds,
  color,
  onAddSuggestion,
  limit = 5,
}: Props) {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<BuilderSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [communityCount, setCommunityCount] = useState(0);

  const loadSuggestions = useCallback(async () => {
    if (!user) { setLoading(false); return; }

    setLoading(true);
    try {
      // Get suggestions from the intelligence engine
      const results = await getBuildersLikeYouLoadSuggestions(
        setupType,
        voltage,
        existingPresetIds,
        limit
      );

      // Also get community count for context
      const { count } = await supabase
        .from("saved_systems")
        .select("*", { count: "exact", head: true })
        .eq("system_type", setupType)
        .is("deleted_at", null);

      setCommunityCount(count ?? 0);
      setSuggestions(results);
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
    }
  }, [user, setupType, voltage, existingPresetIds, limit]);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  const handleAdd = (suggestion: BuilderSuggestion) => {
    const presets = suggestion.type === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS;
    const preset = presets.find((p) => p.id === suggestion.presetId);
    if (!preset) return;

    const item: LoadItem = {
      id: `${preset.id}-suggest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      presetId: preset.id,
      label: preset.label,
      icon: preset.icon,
      watts: preset.watts,
      continuousWatts: preset.continuousWatts,
      peakWatts: preset.peakWatts,
      loadCycle: preset.loadCycle,
      hoursPerDay: preset.hoursPerDay,
      qty: preset.qty,
      type: preset.type,
      category: preset.category,
      enabled: true,
      notes: preset.notes,
      priority: preset.priority ?? "flexible",
      usageMode: preset.usageMode ?? "continuous",
      cycleCount: preset.cycleCount,
      cycleDurationMinutes: preset.cycleDurationMinutes,
      concurrentGroup: preset.concurrentGroup,
    };

    onAddSuggestion(item);
    setAddedIds((prev) => new Set(prev).add(suggestion.presetId));
  };

  if (loading) {
    return (
      <div className="rounded-2xl p-4" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
            <i className="ri-group-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Members like you</p>
        </div>
        <div className="flex items-center gap-2 py-2">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: color }} />
          <span className="text-xs" style={{ color: "#a0b0a4" }}>Analysing community builds...</span>
        </div>
      </div>
    );
  }

  if (suggestions.length === 0) return null;

  const availableSuggestions = suggestions.filter((s) => !addedIds.has(s.presetId));
  if (availableSuggestions.length === 0) return null;

  return (
    <div className="rounded-2xl p-4" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
          <i className="ri-group-line text-xs" style={{ color: "#e8a020" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Members like you</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
            {communityCount > 0 ? `Based on ${communityCount} ${setupType} builds in our community` : `Popular in ${setupType} builds`}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {availableSuggestions.map((suggestion) => (
          <div
            key={suggestion.presetId}
            className="flex items-center gap-3 p-3 rounded-xl border transition-all"
            style={{ background: "#fff", borderColor: "#e0dbd0" }}
          >
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ backgroundColor: `${color}12` }}
            >
              <i className={`${suggestion.icon} text-xs`} style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                {suggestion.label}
              </p>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                {suggestion.watts}W · {suggestion.type.toUpperCase()} · {suggestion.reason}
              </p>
            </div>
            <button
              onClick={() => handleAdd(suggestion)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white transition-all cursor-pointer whitespace-nowrap hover:opacity-90 flex-shrink-0"
              style={{ backgroundColor: color }}
            >
              <i className="ri-add-line text-[10px]" />
              Add
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}