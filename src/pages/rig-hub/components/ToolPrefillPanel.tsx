/**
 * ToolPrefillPanel — Tool Prefill Intelligence for Rig Overview
 *
 * Shows recent tools used with rig context, and quick-launch sizers
 * pre-filled with the rig's voltage, battery, panel, and load data.
 */

import { useState, useEffect, useCallback } from "react";
import { useToolPrefill, type ToolPrefillData } from "@/hooks/useToolPrefill";
import { useToolHistory } from "@/hooks/useToolHistory";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aLight: "rgba(180,83,9,0.10)",
  aText: "#92400e",
};

interface RecentTool {
  toolKey: string;
  label: string;
  lastUsed: string;
  url: string;
}

const TOOL_META: Record<string, { label: string; icon: string; url: string; params: string[] }> = {
  "battery-bank": { label: "Battery Sizer", icon: "ri-battery-2-charge-line", url: "/battery-bank", params: ["voltage", "batteryAh"] },
  "mppt-sizer": { label: "MPPT Sizer", icon: "ri-cpu-line", url: "/mppt-sizer", params: ["voltage", "panelWatts", "panelQty", "panelVoc"] },
  "inverter-sizer": { label: "Inverter Sizer", icon: "ri-flashlight-line", url: "/inverter-sizer", params: ["voltage", "inverterWatts", "peakAcW"] },
  "dcdc-sizer": { label: "DC-DC Sizer", icon: "ri-refresh-line", url: "/dcdc-sizer", params: ["voltage", "dcdcOutputA"] },
  "panel-checker": { label: "Panel Checker", icon: "ri-sun-line", url: "/panel-checker", params: ["panelWatts", "panelVoc", "panelVmp"] },
  "cable-checker": { label: "Cable Checker", icon: "ri-wireless-charging-line", url: "/cable-checker", params: ["voltage", "batteryAh"] },
};

function buildToolUrl(toolKey: string, prefill: ToolPrefillData | null): string {
  const meta = TOOL_META[toolKey];
  if (!meta || !prefill) return meta?.url ?? "/";

  const params = new URLSearchParams();
  meta.params.forEach((p) => {
    const val = prefill[p as keyof ToolPrefillData];
    if (val != null && val !== 0) params.set(p, String(val));
  });

  const qs = params.toString();
  return qs ? `${meta.url}?${qs}` : meta.url;
}

interface Props {
  systemId: string;
}

export default function ToolPrefillPanel({ systemId }: Props) {
  const { user } = useAuth();
  const prefill = useToolPrefill();
  const { history } = useToolHistory("rig_tools");
  const [recentTools, setRecentTools] = useState<RecentTool[]>([]);
  const [loading, setLoading] = useState(false);

  const loadRecent = useCallback(async () => {
    if (!user) {
      // Fall back to localStorage tool history
      const tools: RecentTool[] = [];
      Object.keys(TOOL_META).forEach((key) => {
        const toolHistory = history.filter((h) => h.toolKey === key);
        if (toolHistory.length > 0) {
          const latest = toolHistory[0];
          tools.push({
            toolKey: key,
            label: TOOL_META[key].label,
            lastUsed: new Date(latest.timestamp).toLocaleDateString(),
            url: buildToolUrl(key, prefill),
          });
        }
      });
      setRecentTools(tools.sort((a, b) => {
        const aTime = history.find((h) => h.toolKey === a.toolKey)?.timestamp ?? 0;
        const bTime = history.find((h) => h.toolKey === b.toolKey)?.timestamp ?? 0;
        return bTime - aTime;
      }).slice(0, 3));
      return;
    }

    setLoading(true);
    const { data } = await supabase
      .from("usage_logs")
      .select("feature, created_at")
      .eq("user_id", user.id)
      .in("feature", Object.keys(TOOL_META))
      .order("created_at", { ascending: false })
      .limit(20);

    if (data) {
      const seen = new Set<string>();
      const tools: RecentTool[] = [];
      data.forEach((d) => {
        const key = d.feature as string;
        if (seen.has(key)) return;
        seen.add(key);
        if (TOOL_META[key]) {
          tools.push({
            toolKey: key,
            label: TOOL_META[key].label,
            lastUsed: new Date(d.created_at as string).toLocaleDateString(),
            url: buildToolUrl(key, prefill),
          });
        }
      });
      setRecentTools(tools.slice(0, 3));
    }
    setLoading(false);
  }, [user, prefill, history]);

  useEffect(() => { loadRecent(); }, [loadRecent]);

  const quickTools = [
    { key: "battery-bank", desc: "Size battery for loads" },
    { key: "mppt-sizer", desc: "Size charge controller" },
    { key: "inverter-sizer", desc: "Size inverter for AC loads" },
    { key: "cable-checker", desc: "Check cable sizing" },
  ];

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
          <i className="ri-tools-line text-xs" style={{ color: P.aText }} />
        </div>
        <div>
          <p className="text-xs font-extrabold" style={{ color: P.ink }}>Tools</p>
          <p className="text-[9px]" style={{ color: P.inkFaint }}>Pre-filled with your rig data</p>
        </div>
      </div>

      {/* Quick-launch grid */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        {quickTools.map((tool) => {
          const meta = TOOL_META[tool.key];
          const url = buildToolUrl(tool.key, prefill);
          const hasData = prefill && meta.params.some((p) => {
            const val = prefill[p as keyof ToolPrefillData];
            return val != null && val !== 0;
          });

          return (
            <a
              key={tool.key}
              href={url}
              className="flex flex-col gap-1 p-2.5 rounded-xl border cursor-pointer transition-all"
              style={{ background: hasData ? `${P.a}04` : P.bg, borderColor: hasData ? `${P.a}25` : P.border }}
            >
              <div className="flex items-center gap-1.5">
                <i className={`${meta.icon} text-xs`} style={{ color: hasData ? P.aText : P.inkFaint }} />
                <span className="text-[10px] font-bold" style={{ color: P.ink }}>{meta.label}</span>
              </div>
              <span className="text-[9px]" style={{ color: P.inkMuted }}>{tool.desc}</span>
              {hasData && (
                <span className="text-[8px] font-bold" style={{ color: P.aText }}>
                  <i className="ri-check-line text-[7px] mr-0.5" />Pre-filled
                </span>
              )}
            </a>
          );
        })}
      </div>

      {/* Recent tools */}
      {recentTools.length > 0 && (
        <div>
          <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Recently Used</p>
          <div className="flex flex-col gap-1.5">
            {recentTools.map((tool) => (
              <a
                key={tool.toolKey}
                href={tool.url}
                className="flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all"
                style={{ background: "color-mix(in srgb, #0000.02)" }}
              >
                <i className={`${TOOL_META[tool.toolKey].icon} text-xs`} style={{ color: P.inkFaint }} />
                <span className="text-[10px] font-semibold flex-1" style={{ color: P.ink }}>{tool.label}</span>
                <span className="text-[9px] flex-shrink-0" style={{ color: P.inkFaint }}>{tool.lastUsed}</span>
                <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: P.inkFaint }} />
              </a>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-2">
          <i className="ri-loader-4-line animate-spin text-xs" style={{ color: P.inkFaint }} />
        </div>
      )}
    </div>
  );
}