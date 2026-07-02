export default function CommunityHealthBadge() {
  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
          </div>
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Community Health</span>
        </div>
      </div>

      <div className="p-4 text-center">
        <div className="w-10 h-10 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-shield-check-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
          Community health scores coming soon
        </p>
        <p className="text-[10px] px-2" style={{ color: "var(--color-ink-muted)" }}>
          Once the community reaches regular activity, we'll start surfacing constructive-conversation rates, expert-verified answer metrics, and daily participation stats.
        </p>
      </div>
    </div>
  );
}