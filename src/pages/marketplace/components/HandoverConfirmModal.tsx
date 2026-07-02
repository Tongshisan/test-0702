import { useState } from "react";

interface Props {
  listingTitle: string;
  role: "buyer" | "seller";
  otherPartyName: string;
  onClose: () => void;
  onConfirm: (meetingSpot: string) => void;
}

const SAFE_SPOTS = [
  "Bunnings car park",
  "Coles / Woolworths car park",
  "Petrol station forecourt",
  "McDonald's / fast food car park",
  "Shopping centre car park",
  "Police station car park",
  "Post office",
];

export default function HandoverConfirmModal({ listingTitle, role, otherPartyName, onClose, onConfirm }: Props) {
  const [meetingSpot, setMeetingSpot] = useState("");
  const [customSpot, setCustomSpot] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const finalSpot = meetingSpot === "custom" ? customSpot : meetingSpot;

  const handleConfirm = () => {
    if (!finalSpot.trim()) return;
    onConfirm(finalSpot.trim());
    setConfirmed(true);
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
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]">
              <i className="ri-shake-hands-line text-[var(--color-success)] text-sm" />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Confirm Handover</h3>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>
                {role === "buyer" ? "You received" : "You handed over"}: {listingTitle}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {confirmed ? (
          <div className="flex flex-col items-center justify-center py-10 px-5 text-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]">
              <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-3xl" />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Handover confirmed!</p>
            <p className="text-xs mb-3" style={{ color: "#9aab9d" }}>
              Waiting for {otherPartyName} to confirm their side. Once both parties confirm, the transaction is complete.
            </p>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-xs text-[var(--color-warning)]">
              <i className="ri-time-line text-[var(--color-warning)]" />
              Pending {otherPartyName}&apos;s confirmation
            </div>
            <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              Done
            </button>
          </div>
        ) : (
          <div className="p-5 flex flex-col gap-4">
            <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
              <p className="text-[10px] leading-relaxed text-[var(--color-success)]">
                <strong>Both parties must confirm.</strong> This creates a transaction record and builds your reputation.
                It also unlocks the optional post-handover feedback.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>
                Where did the handover happen?
              </p>
              <div className="flex flex-col gap-1.5">
                {SAFE_SPOTS.map((spot) => (
                  <button
                    key={spot}
                    onClick={() => setMeetingSpot(spot)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left"
                    style={{
                      borderColor: meetingSpot === spot ? "var(--color-learn)" : "#e0dbd0",
                      background: meetingSpot === spot ? "var(--color-learn-08)" : "#fff",
                      color: meetingSpot === spot ? "var(--color-learn)" : "var(--color-ink)",
                    }}
                  >
                    <i className="ri-map-pin-line text-xs flex-shrink-0" />
                    {spot}
                  </button>
                ))}
                <button
                  onClick={() => setMeetingSpot("custom")}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left"
                  style={{
                    borderColor: meetingSpot === "custom" ? "var(--color-learn)" : "#e0dbd0",
                    background: meetingSpot === "custom" ? "var(--color-learn-08)" : "#fff",
                    color: meetingSpot === "custom" ? "var(--color-learn)" : "var(--color-ink)",
                  }}
                >
                  <i className="ri-edit-line text-xs flex-shrink-0" />
                  Other location
                </button>
              </div>
              {meetingSpot === "custom" && (
                <input
                  type="text"
                  value={customSpot}
                  onChange={(e) => setCustomSpot(e.target.value)}
                  placeholder="e.g. Fremantle Markets car park"
                  className="mt-2 w-full px-3 py-2.5 rounded-xl text-xs border outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                />
              )}
            </div>

            <button
              onClick={handleConfirm}
              disabled={!finalSpot.trim()}
              className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-check-double-line mr-2" />
              Confirm Handover Complete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
