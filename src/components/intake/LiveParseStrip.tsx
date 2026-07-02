import { supabase } from "@/lib/supabase";
import { useEffect, useRef, useState, useCallback } from "react";
import { parseLocalChips, detectUnknownBrands, type LocalChip } from "@/components/intake/localParser";
import type { ParsedResult } from "@/components/intake/IntakeTypes";

interface LiveParseStripProps {
  text: string;
  buildType?: string | null;
  accentColor: string;
  onDeepResult?: (result: ParsedResult) => void;
  onReplaceBrand?: (original: string, replacement: string) => void;
}

const CATEGORY_COLORS: Record<LocalChip["category"], string> = {
  vehicle:    "#6b7c6e",
  battery:    "#22c55e",
  panels:     "#eab308",
  mppt:       "#f97316",
  inverter:   "#8b5cf6",
  dcdc:       "#38bdf8",
  alternator: "#ec4899",
  voltage:    "#14b8a6",
};

const CATEGORY_LABELS: Record<LocalChip["category"], string> = {
  vehicle:    "Vehicle",
  battery:    "Battery",
  panels:     "Panels",
  mppt:       "MPPT",
  inverter:   "Inverter",
  dcdc:       "DC-DC",
  alternator: "Alternator",
  voltage:    "Voltage",
};

const ALL_KNOWN_BRANDS = [
  "Victron", "Renogy", "BYD", "Pylontech", "EG4", "BattleBorn", "LiTime", "Epoch",
  "Enerdrive", "Redarc", "Projecta", "Optima", "Trojan", "FullRiver",
  "SunPower", "Jinko", "Canadian Solar", "LG", "LONGi", "QCell", "Trina", "REC",
  "Rich Solar", "Newpowa", "EPever", "SRNE", "Morningstar", "Outback", "Genasun",
  "Aims", "Giandel", "Xantrex", "Schneider", "Samlex", "Cotek", "SMA", "Fronius",
  "Solis", "GoodWe", "Studer", "SolarEdge", "CTEK", "Sterling", "Dometic",
  "ARB", "Engel", "Waeco",
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = [];
  for (let i = 0; i <= m; i++) {
    dp[i] = new Array(n + 1).fill(0);
    dp[i][0] = i;
  }
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }
  return dp[m][n];
}

function findClosestBrand(unknown: string): string | null {
  const lower = unknown.toLowerCase();
  let best: string | null = null;
  let bestScore = Infinity;
  for (const brand of ALL_KNOWN_BRANDS) {
    const dist = levenshtein(lower, brand.toLowerCase());
    const prefixMatch = brand.toLowerCase().startsWith(lower.slice(0, 3));
    const score = prefixMatch ? dist * 0.7 : dist;
    if (score < bestScore && score <= 4) {
      bestScore = score;
      best = brand;
    }
  }
  return best;
}

function ParseChip({ chip, upgrading }: { chip: LocalChip; upgrading: boolean }) {
  const color = CATEGORY_COLORS[chip.category];
  const isConfirmed = chip.confidence === "confirmed";
  const isUnknown   = chip.confidence === "unknown_brand";

  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all duration-300"
      style={{
        background:   isConfirmed ? `${color}10` : isUnknown ? "rgba(156,163,175,0.08)" : `${color}07`,
        borderColor:  isConfirmed ? `${color}35` : isUnknown ? "rgba(156,163,175,0.25)" : `${color}22`,
      }}
      title={chip.detail}
    >
      <div
        className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 transition-all duration-300"
        style={{ background: isConfirmed ? `${color}18` : isUnknown ? "rgba(156,163,175,0.12)" : `${color}12` }}
      >
        {upgrading ? (
          <i className="ri-loader-4-line text-[8px] animate-spin" style={{ color }} />
        ) : isConfirmed ? (
          <i className="ri-check-line text-[8px]" style={{ color }} />
        ) : isUnknown ? (
          <i className="ri-question-line text-[8px]" style={{ color: "#9ca3af" }} />
        ) : (
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: color, opacity: 0.7 }} />
        )}
      </div>
      <span className="text-[9px] font-bold uppercase tracking-wider flex-shrink-0" style={{ color: isUnknown ? "#9ca3af" : color }}>
        {CATEGORY_LABELS[chip.category]}
      </span>
      <span className="text-[10px] font-semibold" style={{ color: isUnknown ? "#6b7280" : "#1c2b1e", maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {chip.label}
      </span>
    </div>
  );
}

function UnknownBrandPill({
  brand,
  onApplySuggestion,
}: {
  brand: string;
  onApplySuggestion?: (original: string, replacement: string) => void;
}) {
  const suggestion = findClosestBrand(brand);
  return (
    <div
      className="flex items-center gap-1 px-2 py-1 rounded-xl border"
      style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.25)" }}
    >
      <i className="ri-question-line text-[9px]" style={{ color: "#d97706" }} />
      <span className="text-[9px] font-semibold italic" style={{ color: "#92400e" }}>{brand}</span>
      {suggestion && onApplySuggestion ? (
        <button
          type="button"
          onClick={() => onApplySuggestion(brand, suggestion)}
          className="text-[8px] font-bold px-1.5 py-0.5 rounded-full cursor-pointer whitespace-nowrap"
          style={{ background: "rgba(245,158,11,0.18)", color: "#b45309" }}
          title={`Replace "${brand}" with "${suggestion}"`}
        >
          {"->"} {suggestion}?
        </button>
      ) : (
        <span className="text-[8px]" style={{ color: "#d97706" }}>unknown</span>
      )}
    </div>
  );
}

export default function LiveParseStrip({
  text,
  buildType,
  accentColor,
  onDeepResult,
  onReplaceBrand,
}: LiveParseStripProps) {
  const [chips, setChips] = useState<LocalChip[]>([]);
  const [unknownBrands, setUnknownBrands] = useState<string[]>([]);
  const [deepParsing, setDeepParsing] = useState(false);
  const [deepDone, setDeepDone] = useState(false);
  const [deepError, setDeepError] = useState<string | null>(null);
  const [upgradingIds, setUpgradingIds] = useState<Set<string>>(new Set());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDeepText = useRef<string>("");

  useEffect(() => {
    if (!text || text.trim().length < 5) {
      setChips([]);
      setUnknownBrands([]);
      setDeepDone(false);
      return;
    }
    const localChips = parseLocalChips(text);
    const unknown = detectUnknownBrands(text, localChips);
    setChips(localChips);
    setUnknownBrands(unknown);
  }, [text]);

  const runDeepParse = useCallback(async (description: string) => {
    if (description.trim().length < 20) return;
    if (description === lastDeepText.current) return;
    lastDeepText.current = description;

    setDeepParsing(true);
    setUpgradingIds((prev) => {
      const next = new Set(prev);
      parseLocalChips(description).forEach((c) => next.add(c.id));
      return next;
    });

    try {
      const { data, error: invokeErr } = await supabase.functions.invoke("express-build-intake", {
        body: { textDescription: description, systemType: buildType ?? "van", step: "full_text" },
      });

      if (invokeErr || !data) {
        const msg = invokeErr?.message || "AI parsing unavailable — try again in a moment";
        setDeepError(msg);
        setDeepParsing(false);
        setUpgradingIds(new Set());
        return;
      }

      if (data && (data as Record<string, unknown>).error) {
        setDeepError((data as Record<string, unknown>).error as string);
        setDeepParsing(false);
        setUpgradingIds(new Set());
        return;
      }

      setDeepError(null);

      const result: ParsedResult = data;
      const claudeChips = buildClaudeChips(result);

      setChips((prev) => {
        const merged = [...prev];
        for (const cc of claudeChips) {
          const idx = merged.findIndex((c) => c.id === cc.id);
          if (idx >= 0) merged[idx] = cc; else merged.push(cc);
        }
        return merged;
      });

      if (result.detectedGaps && result.detectedGaps.length > 0) {
        setUnknownBrands((prev) =>
          prev.filter((b) => !claudeChips.some((c) => c.label.toLowerCase().includes(b.toLowerCase())))
        );
      } else {
        setUnknownBrands([]);
      }

      setDeepDone(true);
      onDeepResult?.(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Couldn't reach the AI service";
      setDeepError(msg);
    } finally {
      setDeepParsing(false);
      setUpgradingIds(new Set());
    }
  }, [buildType, onDeepResult]);

  useEffect(() => {
    if (text.trim().length < 15) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runDeepParse(text), 800);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [text, runDeepParse]);

  if (!text || text.trim().length < 5 || chips.length === 0) return null;

  const recognisedCount = chips.filter((c) => c.confidence !== "unknown_brand").length;

  return (
    <div
      className="rounded-xl border overflow-hidden transition-all duration-300"
      style={{ borderColor: `${accentColor}25`, background: `${accentColor}04` }}
    >
      <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
        <div className="flex items-center gap-1.5">
          <div className="w-3.5 h-3.5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${accentColor}15` }}>
            {deepParsing
              ? <i className="ri-loader-4-line text-[8px] animate-spin" style={{ color: accentColor }} />
              : deepDone
                ? <i className="ri-check-double-line text-[8px]" style={{ color: accentColor }} />
                : <i className="ri-eye-line text-[8px]" style={{ color: accentColor }} />
            }
          </div>
          <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: accentColor }}>
            {deepParsing ? "Off-Grid Advisor is reading..." : deepDone ? "Confirmed" : "Recognising as you type"}
          </span>
        </div>
        <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${accentColor}10`, color: accentColor }}>
          {recognisedCount} item{recognisedCount !== 1 ? "s" : ""} detected
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 px-3 pb-2.5">
        {chips.map((chip) => (
          <ParseChip key={chip.id} chip={chip} upgrading={upgradingIds.has(chip.id) && deepParsing} />
        ))}
        {unknownBrands.map((brand) => (
          <UnknownBrandPill
            key={brand}
            brand={brand}
            onApplySuggestion={onReplaceBrand}
          />
        ))}
      </div>

      {deepError && (
        <div className="flex items-start gap-1.5 px-3 pb-2">
          <i className="ri-error-warning-line text-[9px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
          <p className="text-[9px] leading-snug" style={{ color: "var(--color-danger)" }}>{deepError}</p>
        </div>
      )}

      {deepDone && unknownBrands.length > 0 && (
        <div className="flex items-start gap-1.5 px-3 pb-2.5">
          <i className="ri-information-line text-[9px] flex-shrink-0 mt-0.5" style={{ color: "#d97706" }} />
          <p className="text-[9px] leading-snug" style={{ color: "#92400e" }}>
            {unknownBrands.length === 1
              ? `We don\u2019t recognise "${unknownBrands[0]}" \u2014 click the suggestion to correct it, or Claude will do its best.`
              : `Unknown brands: ${unknownBrands.map((b) => `"${b}"`).join(", ")} \u2014 click arrows to correct them.`
            }
          </p>
        </div>
      )}
    </div>
  );
}

function buildClaudeChips(r: ParsedResult): LocalChip[] {
  const chips: LocalChip[] = [];

  if (r.vehicleMake || r.vehicleYear) {
    const label = [r.vehicleYear, r.vehicleMake, r.vehicleModel].filter(Boolean).join(" ");
    chips.push({ id: "vehicle", category: "vehicle", icon: "ri-car-line", label: label || "Vehicle", detail: r.engineType ?? "Vehicle confirmed", confidence: r.vehicleMake && r.vehicleYear ? "confirmed" : "likely" });
  }
  if (r.batteryVoltage) {
    chips.push({ id: "voltage", category: "voltage", icon: "ri-flashlight-line", label: `${r.batteryVoltage}V System`, detail: "Battery voltage confirmed", confidence: "confirmed" });
  }
  if (r.batteryBrand || r.batteryAh) {
    const label = [r.batteryBrand, r.batteryQty && r.batteryQty > 1 ? `${r.batteryQty}x` : null, r.batteryAh ? `${r.batteryAh}Ah` : null, r.batteryChemistry?.toUpperCase()].filter(Boolean).join(" ");
    chips.push({ id: "battery", category: "battery", icon: "ri-battery-2-charge-line", label: label || "Battery", detail: r.batteryAh ? `${(r.batteryAh ?? 0) * (r.batteryQty ?? 1)}Ah total` : "Battery detected", confidence: r.batteryBrand && r.batteryAh ? "confirmed" : "likely" });
  }
  if (r.panelBrand || r.panelWatts) {
    const totalW = (r.panelWatts ?? 0) * (r.panelQty ?? 1);
    const label = [r.panelBrand, r.panelQty && r.panelQty > 1 ? `${r.panelQty}x${r.panelWatts}W` : r.panelWatts ? `${r.panelWatts}W` : null].filter(Boolean).join(" ");
    chips.push({ id: "panels", category: "panels", icon: "ri-sun-line", label: label || "Solar Panels", detail: totalW ? `${totalW}W total` : "Panels detected", confidence: r.panelBrand && r.panelWatts ? "confirmed" : "likely" });
  }
  if (r.mpptBrand || r.mpptModel) {
    const label = [r.mpptBrand, r.mpptModel].filter(Boolean).join(" ");
    chips.push({ id: "mppt", category: "mppt", icon: "ri-equalizer-line", label: label || "MPPT", detail: r.mpptMaxChargeA ? `${r.mpptMaxChargeA}A charge controller` : "MPPT detected", confidence: r.mpptBrand ? "confirmed" : "likely" });
  }
  if (r.inverterBrand || r.inverterWatts) {
    const label = [r.inverterBrand, r.inverterWatts ? `${r.inverterWatts}W` : null].filter(Boolean).join(" ");
    chips.push({ id: "inverter", category: "inverter", icon: "ri-exchange-line", label: label || "Inverter", detail: r.inverterType ?? "Inverter detected", confidence: r.inverterBrand && r.inverterWatts ? "confirmed" : "likely" });
  }
  if (r.dcdcBrand || r.dcdcOutputA) {
    chips.push({ id: "dcdc", category: "dcdc", icon: "ri-plug-line", label: [r.dcdcBrand, r.dcdcOutputA ? `${r.dcdcOutputA}A` : null].filter(Boolean).join(" ") || "DC-DC", detail: "In-vehicle charger", confidence: r.dcdcBrand ? "confirmed" : "likely" });
  }
  if (r.alternatorAmps || r.alternatorType) {
    const isSmart = r.alternatorType === "smart" || r.alternatorType === "variable";
    chips.push({ id: "alternator", category: "alternator", icon: "ri-refresh-line", label: `${isSmart ? "Smart " : ""}Alternator${r.alternatorAmps ? ` ${r.alternatorAmps}A` : ""}`, detail: isSmart ? "Requires DC-DC charger" : "Standard alternator", confidence: r.alternatorAmps ? "confirmed" : "likely" });
  }

  return chips;
}