import { useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";
import { type WattArtifact } from "./types";

interface Props {
  artifacts: WattArtifact[];
  onClose: () => void;
}

const CHART_COLORS = ["var(--color-success)", "#0891b2", "#e8a020", "#ef4444", "#a855f7", "var(--color-warning)"];

function ArtifactChart({ artifact }: { artifact: WattArtifact }) {
  const data = artifact.data as Record<string, unknown>[];

  if (artifact.type === "chart_area") {
    const keys = data.length > 0 ? Object.keys(data[0]).filter((k) => k !== "name" && k !== "label") : [];
    return (
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <defs>
            {keys.map((k, i) => (
              <linearGradient key={k} id={`grad_${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.3} />
                <stop offset="95%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#1a1a1e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 11 }} />
          {keys.map((k, i) => (
            <Area key={k} type="monotone" dataKey={k} stroke={CHART_COLORS[i % CHART_COLORS.length]} fill={`url(#grad_${k})`} strokeWidth={2} dot={false} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (artifact.type === "chart_bar") {
    const keys = data.length > 0 ? Object.keys(data[0]).filter((k) => k !== "name" && k !== "label") : [];
    return (
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#1a1a1e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 11 }} />
          {keys.map((k, i) => (
            <Bar key={k} dataKey={k} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={[3, 3, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (artifact.type === "chart_line") {
    const keys = data.length > 0 ? Object.keys(data[0]).filter((k) => k !== "name" && k !== "label") : [];
    return (
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#1a1a1e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 11 }} />
          {keys.map((k, i) => (
            <Line key={k} type="monotone" dataKey={k} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (artifact.type === "chart_pie") {
    const pieData = data as Array<{ name: string; value: number }>;
    return (
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
            {pieData.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ background: "#1a1a1e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 11 }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, color: "rgba(255,255,255,0.5)" }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  return null;
}

function ArtifactTable({ artifact }: { artifact: WattArtifact }) {
  const tableData = artifact.data as { headers: string[]; rows: (string | number)[][] };
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sortedRows = [...(tableData.rows || [])].sort((a, b) => {
    if (sortCol === null) return 0;
    const av = a[sortCol];
    const bv = b[sortCol];
    const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
    return sortDir === "asc" ? cmp : -cmp;
  });

  const handleSort = (i: number) => {
    if (sortCol === i) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortCol(i); setSortDir("asc"); }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[11px]">
        <thead>
          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            {(tableData.headers || []).map((h, i) => (
              <th
                key={i}
                onClick={() => handleSort(i)}
                className="px-3 py-2 text-left font-bold cursor-pointer select-none"
                style={{ color: sortCol === i ? "var(--color-build)" : "rgba(255,255,255,0.4)" }}
              >
                {h}
                {sortCol === i && <i className={`ml-1 ${sortDir === "asc" ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row, ri) => (
            <tr key={ri} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
              {row.map((cell, ci) => (
                <td key={ci} className="px-3 py-2" style={{ color: "rgba(255,255,255,0.6)" }}>
                  {String(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ArtifactComparison({ artifact }: { artifact: WattArtifact }) {
  const compData = artifact.data as { items: Array<{ name: string; specs: Record<string, string | number> }> };
  const items = compData.items || [];
  const allKeys = items.length > 0 ? Object.keys(items[0].specs) : [];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[11px]">
        <thead>
          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <th className="px-3 py-2 text-left font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>Spec</th>
            {items.map((item, i) => (
              <th key={i} className="px-3 py-2 text-left font-bold" style={{ color: CHART_COLORS[i % CHART_COLORS.length] }}>
                {item.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {allKeys.map((key) => (
            <tr key={key} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
              <td className="px-3 py-2 font-semibold" style={{ color: "rgba(255,255,255,0.4)" }}>{key}</td>
              {items.map((item, i) => (
                <td key={i} className="px-3 py-2" style={{ color: "rgba(255,255,255,0.7)" }}>
                  {String(item.specs[key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ArtifactChecklist({ artifact }: { artifact: WattArtifact }) {
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const items = artifact.data as Array<{ label: string; priority?: "high" | "medium" | "low" }>;

  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <button
          key={i}
          onClick={() => setChecked((prev) => {
            const next = new Set(prev);
            if (next.has(i)) next.delete(i); else next.add(i);
            return next;
          })}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-left cursor-pointer transition-all"
          style={{ background: checked.has(i) ? "rgba(34,197,94,0.08)" : "rgba(255,255,255,0.03)" }}
        >
          <div className="w-4 h-4 flex items-center justify-center rounded flex-shrink-0" style={{ border: `1.5px solid ${checked.has(i) ? "var(--color-success)" : "rgba(255,255,255,0.2)"}`, background: checked.has(i) ? "var(--color-success)" : "transparent" }}>
            {checked.has(i) && <i className="ri-check-line text-[9px] text-white" />}
          </div>
          <span className="text-[11px] flex-1" style={{ color: checked.has(i) ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.7)", textDecoration: checked.has(i) ? "line-through" : "none" }}>
            {item.label}
          </span>
          {item.priority === "high" && !checked.has(i) && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444" }}>HIGH</span>
          )}
        </button>
      ))}
      <p className="text-[9px] text-center mt-1" style={{ color: "rgba(255,255,255,0.2)" }}>
        {checked.size}/{items.length} complete
      </p>
    </div>
  );
}

function ArtifactCard({ artifact, onExpand }: { artifact: WattArtifact; onExpand: () => void }) {
  const isChart = artifact.type.startsWith("chart_");

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
      <div className="flex items-center justify-between px-3 py-2.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: "var(--color-build-20)" }}>
            <i className={`text-[10px] ${
              isChart ? "ri-bar-chart-2-line" :
              artifact.type === "table" ? "ri-table-line" :
              artifact.type === "comparison" ? "ri-scales-line" :
              artifact.type === "checklist" ? "ri-checkbox-multiple-line" :
              "ri-file-chart-line"
            }`} style={{ color: "var(--color-build)" }} />
          </div>
          <p className="text-[11px] font-bold text-white/70 truncate max-w-[140px]">{artifact.title}</p>
        </div>
        <button onClick={onExpand} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
          <i className="ri-fullscreen-line text-[10px]" />
        </button>
      </div>
      <div className="p-3">
        {isChart && <ArtifactChart artifact={artifact} />}
        {artifact.type === "table" && <ArtifactTable artifact={artifact} />}
        {artifact.type === "comparison" && <ArtifactComparison artifact={artifact} />}
        {artifact.type === "checklist" && <ArtifactChecklist artifact={artifact} />}
        {artifact.description && (
          <p className="text-[10px] mt-2" style={{ color: "rgba(255,255,255,0.3)" }}>{artifact.description}</p>
        )}
      </div>
    </div>
  );
}

export default function WattArtifacts({ artifacts, onClose }: Props) {
  const [expanded, setExpanded] = useState<WattArtifact | null>(null);

  return (
    <>
      <div className="w-72 flex-shrink-0 border-l flex flex-col" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
        <div className="flex items-center justify-between px-4 py-3 border-b flex-shrink-0" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-2">
            <i className="ri-layout-masonry-line text-xs" style={{ color: "var(--color-build)" }} />
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>
              Artifacts {artifacts.length > 0 && `(${artifacts.length})`}
            </p>
          </div>
          <button onClick={onClose} className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        {artifacts.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: "rgba(255,255,255,0.04)" }}>
              <i className="ri-bar-chart-2-line text-lg" style={{ color: "rgba(255,255,255,0.2)" }} />
            </div>
            <p className="text-xs font-semibold mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>No artifacts yet</p>
            <p className="text-[10px] leading-relaxed" style={{ color: "rgba(255,255,255,0.15)" }}>
              Ask Watt to show you a chart, table, or comparison and it&apos;ll appear here
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
            {artifacts.map((artifact) => (
              <ArtifactCard key={artifact.id} artifact={artifact} onExpand={() => setExpanded(artifact)} />
            ))}
          </div>
        )}
      </div>

      {/* Full-screen expand modal */}
      {expanded && (
        <div
          className="fixed inset-0 z-[600] flex items-center justify-center p-8"
          style={{ background: "color-mix(in srgb, #000 80%, transparent)", backdropFilter: "blur(16px)" }}
          onClick={() => setExpanded(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl overflow-hidden"
            style={{ background: "#1a1a1e", border: "1px solid rgba(255,255,255,0.1)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-sm font-bold text-white/80">{expanded.title}</p>
              <button onClick={() => setExpanded(null)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "rgba(255,255,255,0.4)" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <div className="p-5">
              {expanded.type.startsWith("chart_") && (
                <div style={{ height: 320 }}>
                  <ArtifactChart artifact={expanded} />
                </div>
              )}
              {expanded.type === "table" && <ArtifactTable artifact={expanded} />}
              {expanded.type === "comparison" && <ArtifactComparison artifact={expanded} />}
              {expanded.type === "checklist" && <ArtifactChecklist artifact={expanded} />}
              {expanded.description && (
                <p className="text-xs mt-4" style={{ color: "rgba(255,255,255,0.4)" }}>{expanded.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
