import { type RigsMode } from "@/hooks/useCommunityRigsMode";

interface Props {
  mode: RigsMode;
  realCount: number;
  threshold: number;
  onDismiss?: () => void;
}

export default function DemoModeBanner({ mode, realCount, threshold, onDismiss }: Props) {
  if (mode !== "preview") return null;

  return (
    <div
      className="rounded-xl border px-4 py-3 mb-6 flex items-start gap-3"
      style={{
        background: "#fef3c7",
        borderColor: "#fbbf24",
      }}
    >
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "#fbbf24" }}>
        <i className="ri-eye-line text-sm text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-amber-900">
          Preview Mode — Sample Builds Only
        </p>
        <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
          These are sample builds to demonstrate what community rigs will look like once real builders start sharing.
          {" "}
          <strong>Nothing here is from a real member yet.</strong>
          {" "}
          We&apos;ll automatically switch to live community data once{" "}
          <strong>{threshold} real builds</strong>{" "}
          are shared (currently{" "}
          <strong>{realCount}</strong>).{" "}
          All counts, badges, and builder info shown here are sample data.
        </p>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer hover:bg-amber-200/50 transition-colors"
          aria-label="Dismiss preview banner"
        >
          <i className="ri-close-line text-sm text-amber-900" />
        </button>
      )}
    </div>
  );
}