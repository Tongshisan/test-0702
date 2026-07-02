import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";

interface ShortcutGroup {
  label: string;
  icon: string;
  color: string;
  shortcuts: { keys: string[]; description: string; context?: string }[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    label: "Global Navigation",
    icon: "ri-compass-3-line",
    color: "var(--color-learn)",
    shortcuts: [
      { keys: ["⌘", "K"], description: "Open Command Palette", context: "Anywhere" },
      { keys: ["?"], description: "Show keyboard shortcuts", context: "Anywhere" },
      { keys: ["Esc"], description: "Close modal / cancel action", context: "Anywhere" },
      { keys: ["G", "A"], description: "Go to Admin Hub", context: "Admin users" },
      { keys: ["G", "M"], description: "Go to Moderation Hub", context: "Moderators" },
      { keys: ["G", "F"], description: "Go to Fact Check Hub", context: "Fact checkers" },
      { keys: ["G", "T"], description: "Go to Testing Hub", context: "Testers" },
    ],
  },
  {
    label: "Command Palette",
    icon: "ri-terminal-box-line",
    color: "#f97316",
    shortcuts: [
      { keys: ["↑", "↓"], description: "Navigate results", context: "Palette open" },
      { keys: ["↵"], description: "Execute selected command", context: "Palette open" },
      { keys: ["Esc"], description: "Close palette", context: "Palette open" },
      { keys: ["⌘", "K"], description: "Toggle palette", context: "Anywhere" },
    ],
  },
  {
    label: "My Systems Dashboard",
    icon: "ri-dashboard-3-line",
    color: "var(--color-success)",
    shortcuts: [
      { keys: ["Double-click"], description: "Rename system (inline edit)", context: "System tab" },
      { keys: ["↵"], description: "Confirm rename", context: "Inline edit active" },
      { keys: ["Esc"], description: "Cancel rename", context: "Inline edit active" },
    ],
  },
  {
    label: "Community Feed",
    icon: "ri-discuss-line",
    color: "#e8a020",
    shortcuts: [
      { keys: ["B"], description: "Bookmark / unbookmark post", context: "Feed (coming soon)" },
      { keys: ["R"], description: "React to post", context: "Feed (coming soon)" },
    ],
  },
  {
    label: "Loads Calculator",
    icon: "ri-plug-2-line",
    color: "#38bdf8",
    shortcuts: [
      { keys: ["↵"], description: "Add load (when input focused)", context: "Add Load modal" },
      { keys: ["Esc"], description: "Close modal", context: "Any modal" },
    ],
  },
  {
    label: "Build Journal",
    icon: "ri-book-open-line",
    color: "#f59e0b",
    shortcuts: [
      { keys: ["N"], description: "New journal entry (coming soon)", context: "Journal page" },
      { keys: ["Esc"], description: "Close entry modal", context: "Entry modal" },
    ],
  },
];

function KeyBadge({ k }: { k: string }) {
  const isSpecial = k.length > 1 || ["↑", "↓", "↵", "⌘"].includes(k);
  return (
    <kbd
      className="inline-flex items-center justify-center px-2 py-1 rounded-lg text-[11px] font-mono font-bold min-w-[28px]"
      style={{
        background: "#ffffff",
        border: "1px solid #e0dbd0",
        color: "#1c2b1e",
        boxShadow: "0 1px 0 #d0c9bc",
      }}
    >
      {k}
    </kbd>
  );
}

export default function ShortcutsPage() {
  return (
    <PageShell
      seoTitle="Keyboard Shortcuts | DIY Off-Grid Advisor"
      seoDescription="Full list of keyboard shortcuts for the DIY Off-Grid Advisor platform. Navigate faster with the Command Palette, system shortcuts, and more."
      seoKeywords="keyboard shortcuts, off-grid advisor shortcuts, command palette"
      canonical="/shortcuts"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Shortcuts" }]}
          title="Keyboard Shortcuts"
          subtitle="Navigate the platform faster with keyboard shortcuts. Press ? anywhere to toggle this reference."
          badge={{ label: "Power User", color: "var(--color-learn)", icon: "ri-keyboard-line" }}
        />
      }
    >
      <div className="max-w-4xl mx-auto py-10">
        {/* Quick tip */}
        <div className="mb-8 flex items-center gap-3 p-4 rounded-2xl" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
            <i className="ri-terminal-box-line text-sm" style={{ color: "#f97316" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Start with the Command Palette</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Press <kbd className="px-1.5 py-0.5 rounded text-xs font-mono" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>⌘K</kbd> (or <kbd className="px-1.5 py-0.5 rounded text-xs font-mono" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>Ctrl+K</kbd> on Windows) to open the Command Palette — search for any tool, page, or action.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div
              key={group.label}
              className="rounded-2xl overflow-hidden"
              style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
            >
              {/* Group header */}
              <div
                className="flex items-center gap-2.5 px-5 py-3.5 border-b"
                style={{ borderColor: "#e0dbd0", background: `${group.color}06` }}
              >
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `${group.color}15` }}
                >
                  <i className={`${group.icon} text-sm`} style={{ color: group.color }} />
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{group.label}</p>
              </div>

              {/* Shortcuts */}
              <div className="divide-y" style={{ borderColor: "#f0ece4" }}>
                {group.shortcuts.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{s.description}</p>
                      {s.context && (
                        <p className="text-[10px] mt-0.5" style={{ color: "#a0b0a4" }}>{s.context}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {s.keys.map((k, ki) => (
                        <span key={ki} className="flex items-center gap-1">
                          {ki > 0 && s.keys.length > 1 && ki === s.keys.length - 1 && s.keys[0] === "G" && (
                            <span className="text-[9px] font-semibold" style={{ color: "#a0b0a4" }}>then</span>
                          )}
                          {ki > 0 && !(s.keys[0] === "G") && (
                            <span className="text-[9px]" style={{ color: "#d1cfc8" }}>+</span>
                          )}
                          <KeyBadge k={k} />
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer note */}
        <div className="mt-8 p-5 rounded-2xl text-center" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
          <i className="ri-information-line text-sm mb-2 block" style={{ color: "#a0b0a4" }} />
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Shortcuts are disabled when typing in input fields or text areas.
            More shortcuts are being added — check back regularly.
          </p>
        </div>
      </div>
    </PageShell>
  );
}
