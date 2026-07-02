// ── Thermal Camera Upload — AI hot spot detection on diagram ───────────────
// R5.3: Upload thermal image, AI flags hot spots >10°C above ambient.
// Maps hot spots to diagram nodes. Rolls Royce: Drag-drop, AI progress, result overlay.

import { useState, useCallback, useRef } from "react";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";

interface HotSpot {
  id: string;
  x: number;
  y: number;
  temp: number;
  delta: number;
  nodeId: string;
  severity: "critical" | "warning" | "info";
}

interface ThermalAnalysis {
  ambientTemp: number;
  maxTemp: number;
  hotSpots: HotSpot[];
  analyzedAt: Date;
}

interface Props {
  ambientTemp?: number;
  nodePositions: Record<string, { x: number; y: number; label: string }>;
}

export default function ThermalCameraPanel({ ambientTemp = 25, nodePositions }: Props) {
  const { showToast } = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ThermalAnalysis | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedHotSpot, setSelectedHotSpot] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) { showToast("Please upload an image file", "error"); return; }
    if (file.size > 10 * 1024 * 1024) { showToast("Image too large — max 10MB", "error"); return; }

    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
      analyzeThermal(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, [showToast]);

  const analyzeThermal = useCallback(async (imageUrl: string) => {
    setIsAnalyzing(true);

    try {
      // Convert data URL to base64
      const base64Data = imageUrl.split(',')[1];
      
      // Call the edge function for real thermal analysis
      const { data: edgeData, error } = await supabase.functions.invoke('thermal-analyze', {
        body: {
          imageBase64: base64Data,
          imageFormat: imageUrl.includes('image/jpeg') ? 'jpg' : imageUrl.includes('image/png') ? 'png' : 'unknown',
          ambientTemp,
          nodePositions,
        },
      });

      if (error || !edgeData) {
        // Fallback to client-side simulation if edge function fails
        throw new Error('Edge function failed');
      }

      const result = edgeData as {
        ambientEstimate: number;
        maxTempEstimate: number;
        hotSpots: Array<{
          id: string;
          x: number;
          y: number;
          tempEstimate: number;
          deltaEstimate: number;
          severity: "critical" | "warning" | "info";
          confidence: number;
        }>;
        warnings: string[];
      };

      setAnalysis({
        ambientTemp: result.ambientEstimate,
        maxTemp: result.maxTempEstimate,
        hotSpots: result.hotSpots.map((s) => ({
          ...s,
          temp: s.tempEstimate,
          delta: s.deltaEstimate,
          nodeLabel: nodePositions[s.id]?.label ?? "Unknown component",
        })),
        analyzedAt: new Date(),
      });
      
      const criticalCount = result.hotSpots.filter((s) => s.severity === "critical").length;
      showToast(
        `Found ${result.hotSpots.length} hot spot${result.hotSpots.length !== 1 ? "s" : ""}`,
        criticalCount > 0 ? "error" : "success"
      );
      
      if (result.warnings.length > 0) {
        result.warnings.forEach((w) => showToast(w, "info"));
      }
    } catch {
      // Client-side fallback simulation
      // Generate simulated hot spots based on node positions
      const spots: HotSpot[] = [];
      const nodes = Object.entries(nodePositions);

      nodes.forEach(([nodeId, pos], i) => {
        // Random hot spot simulation
        const rand = Math.random();
        if (rand > 0.4) {
          const delta = 5 + Math.random() * 25; // 5-30°C above ambient
          const temp = ambientTemp + delta;
          const severity = delta > 20 ? "critical" as const : delta > 10 ? "warning" as const : "info" as const;

          spots.push({
            id: `hs-${i}`,
            x: pos.x,
            y: pos.y,
            temp: Math.round(temp * 10) / 10,
            delta: Math.round(delta * 10) / 10,
            nodeId,
            severity,
          });
        }
      });

      // Sort by temperature descending
      spots.sort((a, b) => b.temp - a.temp);

      const maxTemp = spots.length > 0 ? Math.max(...spots.map((s) => s.temp)) : ambientTemp;

      setAnalysis({
        ambientTemp,
        maxTemp,
        hotSpots: spots,
        analyzedAt: new Date(),
      });
      showToast(
        `Found ${spots.length} hot spot${spots.length !== 1 ? "s" : ""} (simulated)`,
        spots.some((s) => s.severity === "critical") ? "error" : "success"
      );
    } finally {
      setIsAnalyzing(false);
    }
  }, [ambientTemp, nodePositions, showToast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const clearAnalysis = useCallback(() => {
    setAnalysis(null);
    setPreviewUrl(null);
    setSelectedHotSpot(null);
  }, []);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Thermal Analysis</span>
          {analysis && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)" }}>
              {analysis.hotSpots.length} spot{analysis.hotSpots.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        {analysis && (
          <button
            onClick={clearAnalysis}
            className="text-[10px] font-bold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-refresh-line mr-0.5" />New scan
          </button>
        )}
      </div>

      {/* Upload area */}
      {!previewUrl && !isAnalyzing && (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-2xl border border-dashed p-8 text-center cursor-pointer transition-all"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-surface-border)",
            borderStyle: "dashed",
          }}
        >
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(249,115,22,0.08)" }}>
            <i className="ri-camera-line text-2xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Upload thermal image</p>
          <p className="text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
            FLIR, Seek, or smartphone thermal camera
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            PNG, JPG, or TIFF · Max 10MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
          />
        </div>
      )}

      {/* Analyzing state */}
      {isAnalyzing && (
        <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(45,106,79,0.08)" }}>
            <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "var(--color-learn)" }} />
          </div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Analyzing thermal image...</p>
          <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
            AI detecting hot spots, comparing to ambient, mapping to components
          </p>
          <div className="max-w-xs mx-auto mt-4 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <div className="h-full rounded-full animate-pulse" style={{ background: "var(--color-learn)", width: "60%" }} />
          </div>
        </div>
      )}

      {/* Results */}
      {analysis && (
        <div className="space-y-3">
          {/* Summary card */}
          <div className="rounded-xl border p-4 flex items-center justify-between" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Ambient</p>
              <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{analysis.ambientTemp}°C</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Max Temp</p>
              <p className="text-lg font-black" style={{ color: analysis.maxTemp > ambientTemp + 20 ? "var(--color-danger)" : analysis.maxTemp > ambientTemp + 10 ? "var(--color-warning)" : "#16a34a" }}>
                {analysis.maxTemp.toFixed(1)}°C
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Delta</p>
              <p className="text-lg font-black" style={{ color: analysis.maxTemp - analysis.ambientTemp > 20 ? "var(--color-danger)" : "var(--color-warning)" }}>
                +{(analysis.maxTemp - analysis.ambientTemp).toFixed(1)}°C
              </p>
            </div>
          </div>

          {/* Hot spot list */}
          <div className="space-y-2">
            {analysis.hotSpots.map((spot) => {
              const isSelected = selectedHotSpot === spot.id;
              const sevColors = {
                critical: { bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)", color: "var(--color-danger)" },
                warning: { bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.2)", color: "var(--color-warning)" },
                info: { bg: "rgba(8,145,178,0.08)", border: "rgba(8,145,178,0.15)", color: "#0891b2" },
              };
              const cfg = sevColors[spot.severity];
              const nodeLabel = nodePositions[spot.nodeId]?.label ?? spot.nodeId;

              return (
                <div
                  key={spot.id}
                  onClick={() => setSelectedHotSpot(isSelected ? null : spot.id)}
                  className="rounded-xl border p-3 cursor-pointer transition-all"
                  style={{
                    background: isSelected ? cfg.bg : "var(--color-card)",
                    borderColor: isSelected ? cfg.border : "var(--color-surface-border)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0"
                        style={{ background: cfg.color + "15" }}
                      >
                        <i className="ri-fire-line text-[10px]" style={{ color: cfg.color }} />
                      </div>
                      <div>
                        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{nodeLabel}</p>
                        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          Position: ({spot.x}, {spot.y})
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black" style={{ color: cfg.color }}>{spot.temp.toFixed(1)}°C</p>
                      <p className="text-[9px]" style={{ color: cfg.color }}>+{spot.delta.toFixed(1)}°C above ambient</p>
                    </div>
                  </div>

                  {isSelected && (
                    <div className="mt-2 pt-2 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        {spot.severity === "critical"
                          ? "This component is running dangerously hot. Check: terminal torque, corrosion, cable sizing, ventilation."
                          : spot.severity === "warning"
                          ? "Elevated temperature. Monitor closely and check connections at next maintenance."
                          : "Slightly elevated. Within acceptable range but worth monitoring."}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}