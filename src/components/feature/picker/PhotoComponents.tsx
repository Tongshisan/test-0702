import { useState, useRef } from "react";
import { type PhotoMatchCandidate, type PhotoAnalysisResult } from "./types";

export { type PhotoMatchCandidate, type PhotoAnalysisResult } from "./types";

// ── Photo Upload Zone ──────────────────────────────────────────────────────

export type PhotoZoneStatus =
  | "idle"
  | "uploading"
  | "analyzing"
  | "matched"
  | "no_match"
  | "error";

interface PhotoUploadZoneProps {
  onUpload: (file: File) => void;
  /** If true, show the uploading/analyzing spinner (backward-compat) */
  uploading?: boolean;
  /** Explicit status for richer feedback states */
  status?: PhotoZoneStatus;
  /** Matched brand+model text shown in "matched" state */
  matchedLabel?: string;
  /** Error message shown in "error" state */
  errorMessage?: string;
  /** Called when user wants to retry (clear and try again) */
  onRetry?: () => void;
}

export function PhotoUploadZone({
  onUpload,
  uploading = false,
  status,
  matchedLabel,
  errorMessage,
  onRetry,
}: PhotoUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  // Derive effective status: if explicit `status` prop is provided use it,
  // otherwise fall back to the legacy `uploading` boolean.
  const effectiveStatus: PhotoZoneStatus = status
    ? status
    : uploading
    ? "uploading"
    : "idle";

  const isActive =
    effectiveStatus === "uploading" || effectiveStatus === "analyzing";

  const handleClick = () => {
    if (isActive) return;
    inputRef.current?.click();
  };

  return (
    <div className="space-y-2">
      <p
        className="text-[10px] font-bold uppercase tracking-widest"
        style={{ color: "var(--color-ink-faint)" }}
      >
        <i className="ri-camera-line mr-1" />
        Identify by photo
      </p>
      <div
        onClick={handleClick}
        onDragOver={(e) => {
          if (isActive) return;
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          if (isActive) return;
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file && file.type.startsWith("image/")) onUpload(file);
        }}
        className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-dashed transition-all"
        style={{
          borderColor:
            effectiveStatus === "matched"
              ? "color-mix(in srgb, var(--color-success) 40%, var(--color-border))"
              : effectiveStatus === "no_match" || effectiveStatus === "error"
              ? "color-mix(in srgb, var(--color-warning) 40%, var(--color-border))"
              : dragOver
              ? "#2d6a4f"
              : "var(--color-surface-border)",
          background:
            effectiveStatus === "matched"
              ? "color-mix(in srgb, var(--color-success) 5%, var(--color-surface-alt))"
              : effectiveStatus === "no_match" || effectiveStatus === "error"
              ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface-alt))"
              : dragOver
              ? "#2d6a4f06"
              : "var(--color-surface-alt)",
          cursor: isActive ? "wait" : "pointer",
        }}
      >
        {effectiveStatus === "uploading" && (
          <>
            <i
              className="ri-upload-cloud-line text-2xl animate-pulse"
              style={{ color: "#2d6a4f" }}
            />
            <p
              className="text-xs font-semibold"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Uploading photo…
            </p>
          </>
        )}

        {effectiveStatus === "analyzing" && (
          <>
            <i
              className="ri-loader-4-line text-2xl animate-spin"
              style={{ color: "#2d6a4f" }}
            />
            <p
              className="text-xs font-semibold"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Analysing label — checking database…
            </p>
            <p
              className="text-[10px]"
              style={{ color: "var(--color-ink-faint)" }}
            >
              AI is reading specs from the label
            </p>
          </>
        )}

        {effectiveStatus === "matched" && (
          <>
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl"
              style={{
                background:
                  "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))",
              }}
            >
              <i
                className="ri-checkbox-circle-line text-base"
                style={{ color: "var(--color-success)" }}
              />
            </div>
            <p
              className="text-xs font-bold"
              style={{ color: "var(--color-success)" }}
            >
              Identified: {matchedLabel ?? "Match found"}
            </p>
            <p
              className="text-[10px]"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Searching database for the best match…
            </p>
          </>
        )}

        {effectiveStatus === "no_match" && (
          <>
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl"
              style={{
                background:
                  "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))",
              }}
            >
              <i
                className="ri-question-line text-base"
                style={{ color: "var(--color-warning)" }}
              />
            </div>
            <p
              className="text-xs font-semibold"
              style={{ color: "var(--color-warning)" }}
            >
              Couldn&apos;t read the label clearly
            </p>
            <p
              className="text-[10px] text-center"
              style={{ color: "var(--color-ink-faint)" }}
            >
              Try a clearer, closer photo of the product label
            </p>
            {onRetry && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRetry();
                }}
                className="mt-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                style={{
                  background:
                    "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))",
                  color: "var(--color-warning)",
                }}
              >
                <i className="ri-refresh-line" /> Try again
              </button>
            )}
          </>
        )}

        {effectiveStatus === "error" && (
          <>
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl"
              style={{
                background:
                  "color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))",
              }}
            >
              <i
                className="ri-error-warning-line text-base"
                style={{ color: "var(--color-danger)" }}
              />
            </div>
            <p
              className="text-xs font-semibold"
              style={{ color: "var(--color-danger)" }}
            >
              {errorMessage ?? "Analysis failed"}
            </p>
            <p
              className="text-[10px]"
              style={{ color: "var(--color-ink-faint)" }}
            >
              Please try again with a clearer photo
            </p>
            {onRetry && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRetry();
                }}
                className="mt-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                style={{
                  background:
                    "color-mix(in srgb, var(--color-danger) 10%, var(--color-surface))",
                  color: "var(--color-danger)",
                }}
              >
                <i className="ri-refresh-line" /> Retry
              </button>
            )}
          </>
        )}

        {effectiveStatus === "idle" && (
          <>
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl"
              style={{ background: "#2d6a4f10" }}
            >
              <i
                className="ri-camera-line text-base"
                style={{ color: "#2d6a4f" }}
              />
            </div>
            <p
              className="text-xs font-medium"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Drop a photo of the label or click to upload
            </p>
            <p
              className="text-[10px]"
              style={{ color: "var(--color-ink-faint)" }}
            >
              AI reads specs from the label and finds matches in the database
            </p>
          </>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

// ── Photo Match Card ───────────────────────────────────────────────────────

export function PhotoMatchCard({
  candidate,
  onClick,
}: {
  candidate: PhotoMatchCandidate;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex items-start gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all w-full"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "#2d6a4f40";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor =
          "var(--color-surface-border)";
      }}
    >
      <div
        className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg"
        style={{ background: "#2d6a4f12" }}
      >
        <i className="ri-sparkling-line text-xs" style={{ color: "#2d6a4f" }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p
            className="text-xs font-bold truncate"
            style={{ color: "var(--color-ink)" }}
          >
            {candidate.model_name}
          </p>
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
            style={{ background: "#2d6a4f12", color: "#2d6a4f" }}
          >
            {candidate.confidence}% match
          </span>
        </div>
        <p
          className="text-[10px] mt-0.5"
          style={{ color: "var(--color-ink-muted)" }}
        >
          {candidate.brand}
        </p>
        <p
          className="text-[9px] mt-0.5"
          style={{ color: "var(--color-ink-faint)" }}
        >
          {candidate.match_reason}
        </p>
      </div>
      <i
        className="ri-arrow-right-s-line text-sm flex-shrink-0"
        style={{ color: "var(--color-ink-faint)" }}
      />
    </button>
  );
}

// ── Photo Analysis Results Panel ───────────────────────────────────────────

export function PhotoAnalysisResults({
  result,
  onSelectCandidate,
  onRetry,
  onDismiss,
}: {
  result: PhotoAnalysisResult;
  onSelectCandidate: (candidate: PhotoMatchCandidate) => void;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const hasCandidates = result.candidates.length > 0;

  return (
    <div
      className="rounded-2xl border p-4 space-y-4"
      style={{ background: "#2d6a4f04", borderColor: "#2d6a4f30" }}
    >
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "#2d6a4f15" }}
        >
          <i className="ri-camera-ai-line text-sm" style={{ color: "#2d6a4f" }} />
        </div>
        <div className="flex-1">
          <p
            className="text-sm font-extrabold"
            style={{ color: "var(--color-ink)" }}
          >
            AI Label Analysis
          </p>
          <p
            className="text-[10px]"
            style={{ color: "var(--color-ink-muted)" }}
          >
            {result.message}
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {hasCandidates ? (
        <div className="space-y-2">
          <p
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Top {result.candidates.length} match
            {result.candidates.length !== 1 ? "es" : ""}
          </p>
          {result.candidates.map((c) => (
            <PhotoMatchCard
              key={c.product_id}
              candidate={c}
              onClick={() => onSelectCandidate(c)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-4">
          <i
            className="ri-question-line text-2xl mb-2 block"
            style={{ color: "var(--color-ink-faint)" }}
          />
          <p
            className="text-xs font-medium"
            style={{ color: "var(--color-ink-muted)" }}
          >
            No matches found in database
          </p>
          {result.questions.length > 0 && (
            <div className="mt-3 space-y-1">
              {result.questions.map((q, i) => (
                <p key={i} className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  • {q}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          onClick={onRetry}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold cursor-pointer"
          style={{ color: "#2d6a4f", background: "#2d6a4f10" }}
        >
          <i className="ri-camera-line" /> New photo
        </button>
        <button
          onClick={onDismiss}
          className="px-3 py-2 rounded-lg text-[11px] font-semibold cursor-pointer"
          style={{
            color: "var(--color-ink-muted)",
            background: "var(--color-surface-alt)",
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}