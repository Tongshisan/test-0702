import { useState } from "react";

interface Props {
  listingTitle: string;
  onClose: () => void;
  onLink: (journalEntryId: string, journalTitle: string) => void;
}

// Mock journal entries for demo
const MOCK_JOURNAL_ENTRIES = [
  { id: "je-001", title: "Installed Victron MPPT and wired solar panels", date: "2024-03-15", excerpt: "Finally got the SmartSolar 100/30 mounted and wired up. Took about 4 hours..." },
  { id: "je-002", title: "Battery bank upgrade — 100Ah to 200Ah", date: "2024-06-20", excerpt: "Swapped out the AGM for a LiFePO4 setup. Night and day difference..." },
  { id: "je-003", title: "Added DC-DC charger for alternator charging", date: "2024-08-10", excerpt: "Installed the Redarc BCDC1225D. Now charging from the alternator while driving..." },
  { id: "je-004", title: "Full system wiring audit and upgrade", date: "2025-01-05", excerpt: "Replaced all the undersized cable runs and added proper fusing throughout..." },
];

export default function BuildJournalLinkModal({ listingTitle, onClose, onLink }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [linked, setLinked] = useState(false);

  const handleLink = () => {
    if (!selected) return;
    const entry = MOCK_JOURNAL_ENTRIES.find((e) => e.id === selected);
    if (entry) {
      onLink(entry.id, entry.title);
      setLinked(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-book-open-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Link Build Journal</h3>
              <p className="text-[10px] truncate max-w-[200px]" style={{ color: "#9aab9d" }}>{listingTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {linked ? (
          <div className="flex flex-col items-center justify-center py-10 px-5 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-link text-2xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Journal linked!</p>
            <p className="text-xs" style={{ color: "#9aab9d" }}>
              Buyers can now see the build journal entry that this item came from. This is powerful provenance.
            </p>
            <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              Done
            </button>
          </div>
        ) : (
          <div className="p-5 flex flex-col gap-4">
            <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
              <p className="text-[10px] leading-relaxed text-[var(--color-success)]">
                <strong>Provenance matters.</strong> Linking a build journal entry shows buyers exactly where this item came from — your real build, your real story. No other marketplace can do this.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>
                Select a journal entry
              </p>
              <div className="flex flex-col gap-2">
                {MOCK_JOURNAL_ENTRIES.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => setSelected(entry.id)}
                    className="flex flex-col gap-1 px-3 py-3 rounded-xl border transition-all cursor-pointer text-left"
                    style={{
                      borderColor: selected === entry.id ? "var(--color-learn)" : "#e0dbd0",
                      background: selected === entry.id ? "var(--color-learn-08)" : "#fff",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0"
                        style={{ borderColor: selected === entry.id ? "var(--color-learn)" : "#c8c0b0" }}
                      >
                        {selected === entry.id && <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-learn)" }} />}
                      </div>
                      <p className="text-xs font-bold" style={{ color: selected === entry.id ? "var(--color-learn)" : "var(--color-ink)" }}>
                        {entry.title}
                      </p>
                    </div>
                    <p className="text-[9px] ml-6 line-clamp-1" style={{ color: "#9aab9d" }}>
                      {new Date(entry.date).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })} · {entry.excerpt}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}>
                Skip
              </button>
              <button
                onClick={handleLink}
                disabled={!selected}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                style={{ background: "var(--color-learn)" }}
              >
                Link Journal Entry
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
