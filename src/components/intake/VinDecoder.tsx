import { useState } from "react";

export interface VinResult {
  make: string;
  model: string;
  year: string;
  fuelType: string;
  engineDisp: string;
  alternatorType: "standard" | "smart" | "likely_smart";
  alternatorConfidence: "confirmed" | "likely" | "estimated";
  alternatorReason: string;
}

interface SmartRule {
  makePattern: RegExp;
  modelPattern?: RegExp;
  fromYear: number;
  note?: string;
}

const SMART_ALTERNATOR_RULES: SmartRule[] = [
  { makePattern: /bmw/i, fromYear: 2013, note: "BMW standard across all models from 2013" },
  { makePattern: /audi/i, fromYear: 2013, note: "Audi standard across all models from 2013" },
  { makePattern: /mercedes/i, fromYear: 2013, note: "Mercedes-Benz across all models from 2013" },
  { makePattern: /volkswagen|vw/i, modelPattern: /transporter|multivan|t5|t6|crafter|amarok/i, fromYear: 2016, note: "VW Transporter/Crafter smart alternator from 2016" },
  { makePattern: /volkswagen|vw/i, modelPattern: /golf|polo|passat|tiguan|touareg/i, fromYear: 2014, note: "VW passenger cars smart from 2014" },
  { makePattern: /peugeot/i, fromYear: 2015, note: "Peugeot smart alternator from 2015 (Euro 6)" },
  { makePattern: /citroen|citroën/i, fromYear: 2015, note: "Citroën smart alternator from 2015 (Euro 6)" },
  { makePattern: /renault/i, fromYear: 2015, note: "Renault smart alternator from 2015" },
  { makePattern: /ford/i, modelPattern: /transit|transit custom|tourneo/i, fromYear: 2011, note: "Ford Transit smart alternator from 2011" },
  { makePattern: /ford/i, modelPattern: /ranger/i, fromYear: 2015, note: "Ford Ranger smart alternator from 2015 (P375)" },
  { makePattern: /ford/i, modelPattern: /f.?150|f.?250|f.?350|maverick|bronco/i, fromYear: 2015, note: "Ford F-series/Bronco smart alternator from 2015" },
  { makePattern: /ford/i, modelPattern: /everest|endura|kuga/i, fromYear: 2016, note: "Ford Everest/Kuga smart alternator from 2016" },
  { makePattern: /toyota/i, modelPattern: /landcruiser|land cruiser|200 series|300 series/i, fromYear: 2015, note: "Toyota LandCruiser 200/300 series smart alternator from 2015" },
  { makePattern: /toyota/i, modelPattern: /hilux|hi.lux/i, fromYear: 2016, note: "Toyota HiLux N80 (2015.5+) uses smart alternator" },
  { makePattern: /toyota/i, modelPattern: /prado/i, fromYear: 2015, note: "Toyota Prado 150 facelift smart alternator from 2015" },
  { makePattern: /toyota/i, modelPattern: /rav4/i, fromYear: 2016, note: "Toyota RAV4 smart alternator from 2016" },
  { makePattern: /toyota/i, modelPattern: /prius|yaris|corolla/i, fromYear: 2015, note: "Toyota small cars smart alternator from 2015" },
  { makePattern: /nissan/i, modelPattern: /navara|np300|d40/i, fromYear: 2011, note: "Nissan Navara D40/NP300 smart alternator from 2011" },
  { makePattern: /nissan/i, modelPattern: /pathfinder|patrol|x.trail|qashqai/i, fromYear: 2014, note: "Nissan Pathfinder/Patrol smart alternator from 2014" },
  { makePattern: /nissan/i, modelPattern: /juke|leaf|e.nv/i, fromYear: 2012, note: "Nissan Juke smart alternator from 2012" },
  { makePattern: /mitsubishi/i, modelPattern: /pajero/i, fromYear: 2014, note: "Mitsubishi Pajero smart alternator from 2014" },
  { makePattern: /mitsubishi/i, modelPattern: /triton|l200/i, fromYear: 2015, note: "Mitsubishi Triton MQ smart alternator from 2015" },
  { makePattern: /mitsubishi/i, modelPattern: /asx|outlander|eclipse/i, fromYear: 2013, note: "Mitsubishi ASX/Outlander smart alternator from 2013" },
  { makePattern: /mazda/i, modelPattern: /bt.?50/i, fromYear: 2011, note: "Mazda BT-50 smart alternator from 2011 (Isuzu DMAX shared platform)" },
  { makePattern: /mazda/i, modelPattern: /cx.?5|cx.?3|cx.?9|cx.?30|6|3/i, fromYear: 2013, note: "Mazda CX/passenger cars smart alternator from 2013" },
  { makePattern: /isuzu/i, modelPattern: /d.?max|mu.?x/i, fromYear: 2012, note: "Isuzu D-Max smart alternator from 2012" },
  { makePattern: /land rover|landrover/i, fromYear: 2011, note: "Land Rover smart alternator across all models from 2011" },
  { makePattern: /jaguar/i, fromYear: 2013, note: "Jaguar smart alternator from 2013" },
  { makePattern: /mercedes|sprinter/i, modelPattern: /sprinter|vito|viano/i, fromYear: 2014, note: "Mercedes Sprinter/Vito smart alternator from 2014" },
  { makePattern: /fiat/i, modelPattern: /ducato|doblo/i, fromYear: 2015, note: "Fiat Ducato/Doblò smart alternator from 2015" },
  { makePattern: /hyundai/i, fromYear: 2015, note: "Hyundai smart alternator from 2015" },
  { makePattern: /kia/i, fromYear: 2015, note: "Kia smart alternator from 2015" },
  { makePattern: /subaru/i, fromYear: 2015, note: "Subaru smart alternator from 2015" },
  { makePattern: /holden/i, modelPattern: /colorado/i, fromYear: 2012, note: "Holden Colorado smart alternator from 2012 (Isuzu-based)" },
];

function isLikelyEuro6Smart(year: number, fuelType: string): boolean {
  return year >= 2016 && fuelType.toLowerCase().includes("diesel");
}

function isLikelySmartPetrol(year: number): boolean {
  return year >= 2018;
}

function detectAlternator(
  make: string,
  model: string,
  year: string,
  fuelType: string,
): { type: "standard" | "smart" | "likely_smart"; confidence: "confirmed" | "likely" | "estimated"; reason: string } {
  const yearNum = parseInt(year, 10);
  if (isNaN(yearNum)) {
    return { type: "standard", confidence: "estimated", reason: "Year unknown — assuming standard alternator. Check your alternator sticker to confirm." };
  }

  for (const rule of SMART_ALTERNATOR_RULES) {
    const makeMatch = rule.makePattern.test(make);
    const modelMatch = rule.modelPattern ? rule.modelPattern.test(model) : true;
    if (makeMatch && modelMatch && yearNum >= rule.fromYear) {
      return {
        type: "smart",
        confidence: "confirmed",
        reason: rule.note ?? `${make} ${model} is known to use a smart/variable alternator from ${rule.fromYear}+`,
      };
    }
  }

  if (isLikelyEuro6Smart(yearNum, fuelType)) {
    return {
      type: "likely_smart",
      confidence: "likely",
      reason: `${year} diesel — Euro 6 diesels almost universally use smart alternators for fuel efficiency. Very likely smart — verify with a multimeter (engine running: voltage should vary between 12.8V–14.8V).`,
    };
  }

  if (isLikelySmartPetrol(yearNum)) {
    return {
      type: "likely_smart",
      confidence: "likely",
      reason: `${year} petrol — most post-2018 petrol vehicles use smart alternators. Likely smart — test with a multimeter to confirm.`,
    };
  }

  return {
    type: "standard",
    confidence: "estimated",
    reason: `${make} ${model} (${year}) — no specific smart alternator record found. Likely standard, but confirm with a multimeter or the alternator sticker.`,
  };
}

const CONFIDENCE_COLORS: Record<string, string> = {
  confirmed: "var(--color-success)",
  likely:    "var(--color-warning)",
  estimated: "#94a3b8",
};

const TYPE_LABELS: Record<string, string> = {
  smart:        "Smart / variable alternator",
  likely_smart: "Likely smart alternator",
  standard:     "Standard fixed alternator",
};

export default function VinDecoder({
  color,
  onResult,
}: {
  color: string;
  onResult: (info: VinResult) => void;
}) {
  const [vin, setVin] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VinResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDecode = async () => {
    if (vin.trim().length < 10) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        `https://vpic.nhtsa.dot.gov/api/vehicles/decodevin/${vin.trim()}?format=json`,
      );
      const data = await res.json();
      const results: { Variable: string; Value: string }[] = data.Results ?? [];
      const get = (name: string) => results.find((r) => r.Variable === name)?.Value?.trim() ?? "";

      const make = get("Make");
      const model = get("Model");
      const year = get("Model Year");
      const engineDisp = get("Displacement (L)");
      const fuelType = get("Fuel Type - Primary");
      const trim = get("Trim");

      if (!make && !model) {
        setError("Couldn\'t decode that VIN — double-check the number and try again.");
        return;
      }

      const altDetect = detectAlternator(make, model, year, fuelType);
      const vinResult: VinResult = {
        make,
        model: `${model}${trim ? ` ${trim}` : ""}`.trim(),
        year,
        fuelType,
        engineDisp,
        alternatorType: altDetect.type,
        alternatorConfidence: altDetect.confidence,
        alternatorReason: altDetect.reason,
      };
      setResult(vinResult);
      onResult(vinResult);
    } catch {
      setError("VIN lookup failed — check your connection or enter details manually.");
    } finally {
      setLoading(false);
    }
  };

  const confColor = result ? CONFIDENCE_COLORS[result.alternatorConfidence] : "var(--color-success)";

  return (
    <div
      className="p-3.5 rounded-2xl border"
      style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}
    >
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-6 h-6 flex items-center justify-center rounded-lg"
          style={{ background: `${color}12` }}
        >
          <i className="ri-barcode-line text-xs" style={{ color }} />
        </div>
        <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
          VIN lookup
        </p>
        <span
          className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold"
          style={{ background: "#f0ece4", color: "#9a9a8a" }}
        >
          optional · estimates smart alternator
        </span>
      </div>

      <p className="text-[10px] mb-2 leading-snug" style={{ color: "#7a8a7c" }}>
        Found on the door jamb or windscreen base. We use a 3-tier heuristic (known models, Euro 6,
        year) to estimate alternator type — always confirm with a multimeter if unsure.
      </p>

      <div className="flex gap-2">
        <input
          type="text"
          value={vin}
          onChange={(e) => setVin(e.target.value.toUpperCase())}
          placeholder="e.g. WDB9066351R123456"
          maxLength={17}
          className="flex-1 px-2.5 py-1.5 rounded-lg text-xs outline-none font-mono"
          style={{
            background: "#f0ece4",
            border: "1px solid #e0dbd0",
            color: "#1c2b1e",
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleDecode();
          }}
        />
        <button
          onClick={handleDecode}
          disabled={vin.trim().length < 10 || loading}
          className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-40"
          style={{ background: `${color}15`, color }}
        >
          {loading ? (
            <i className="ri-loader-4-line animate-spin text-xs" />
          ) : (
            "Decode"
          )}
        </button>
      </div>

      {result && (
        <div className="mt-2.5 flex flex-col gap-1.5">
          <div
            className="flex items-start gap-2 px-2.5 py-2 rounded-xl"
            style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.2)" }}
          >
            <i className="ri-car-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
            <div>
              <p className="text-[10px] font-bold" style={{ color: "#15803d" }}>
                {result.year} {result.make} {result.model}
                {result.engineDisp ? `, ${result.engineDisp}L` : ""}
                {result.fuelType ? ` ${result.fuelType.toLowerCase()}` : ""}
              </p>
              <p className="text-[9px] mt-0.5" style={{ color: "#4ade80" }}>
                VIN decoded successfully
              </p>
            </div>
          </div>

          <div
            className="flex items-start gap-2 px-2.5 py-2 rounded-xl"
            style={{
              background: `${confColor}09`,
              border: `1px solid ${confColor}30`,
            }}
          >
            <i
              className="ri-flashlight-line text-xs flex-shrink-0 mt-0.5"
              style={{ color: confColor }}
            />
            <div>
              <div className="flex items-center gap-1.5 mb-0.5">
                <p className="text-[10px] font-bold" style={{ color: confColor }}>
                  {TYPE_LABELS[result.alternatorType]}
                </p>
                <span
                  className="text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase"
                  style={{ background: `${confColor}20`, color: confColor }}
                >
                  {result.alternatorConfidence === "confirmed"
                    ? "High confidence"
                    : result.alternatorConfidence === "likely"
                    ? "Likely"
                    : "Estimated"}
                </span>
              </div>
              <p className="text-[10px] leading-snug" style={{ color: "#6b7c6e" }}>
                {result.alternatorReason}
              </p>
            </div>
          </div>

          {result.alternatorConfidence !== "confirmed" && (
            <div
              className="flex items-start gap-2 px-2.5 py-1.5 rounded-xl"
              style={{ background: "#faf0e6", border: "1px solid #f0dbc8" }}
            >
              <i className="ri-information-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#d97706" }} />
              <p className="text-[9px] leading-snug" style={{ color: "#92400e" }}>
                <strong>To confirm:</strong> Start the engine and measure battery voltage. Standard
                stays ~14.4V constant. Smart/variable alternator varies between ~12.8V–14.8V.
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-[10px] mt-1.5" style={{ color: "var(--color-warning)" }}>
          {error}
        </p>
      )}
    </div>
  );
}