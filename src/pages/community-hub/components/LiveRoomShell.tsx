import { Link } from "react-router-dom";

export default function LiveRoomShell() {
  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-mic-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
          </div>
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Live Rooms</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
            Coming soon
          </span>
        </div>
        <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
          Voice AMAs and open chats with community members — launching soon.
        </p>
      </div>

      <div className="p-4 text-center">
        <div className="w-10 h-10 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-headphone-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
          Live rooms aren't open yet
        </p>
        <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
          Want to host an AMA or open chat when they launch? Let us know.
        </p>
        <a
          href="mailto:community@diyoffgridadvisor.com?subject=I want to host a Live Room"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)", border: "1px solid var(--color-border)" }}
        >
          <i className="ri-mail-send-line" /> Express Interest
        </a>
      </div>
    </div>
  );
}