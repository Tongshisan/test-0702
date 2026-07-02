import { useState } from "react";
import { type MarketplaceListing } from "@/mocks/marketplace";

interface Props {
  onClose: () => void;
  onSubmit: (data: RouteDeliveryData) => void;
}

export interface RouteDeliveryData {
  fromSuburb: string;
  fromState: string;
  toSuburb: string;
  toState: string;
  departureDate: string;
  notes: string;
  listingIds: string[];
}

const AU_STATES = ["WA", "SA", "QLD", "NSW", "VIC", "TAS", "NT", "ACT"];

// Mock route listings for demo
const MOCK_ROUTE_LISTINGS: (MarketplaceListing & { _distance?: number })[] = [];

export default function RouteDeliveryModal({ onClose, onSubmit }: Props) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<RouteDeliveryData>({
    fromSuburb: "",
    fromState: "WA",
    toSuburb: "",
    toState: "NSW",
    departureDate: "",
    notes: "",
    listingIds: [],
  });
  const [submitted, setSubmitted] = useState(false);

  const update = (partial: Partial<RouteDeliveryData>) => setData((prev) => ({ ...prev, ...partial }));

  const handleSubmit = () => {
    onSubmit(data);
    setSubmitted(true);
  };

  const isStep1Valid = data.fromSuburb.trim() && data.toSuburb.trim() && data.departureDate;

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
              <i className="ri-route-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Route Delivery</h3>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>Driving somewhere? Deliver along the way</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center justify-center py-10 px-5 text-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-route-line text-3xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Route posted!</p>
            <p className="text-xs mb-3" style={{ color: "#9aab9d" }}>
              Buyers along your {data.fromSuburb} → {data.toSuburb} route will be notified about your listings.
            </p>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-xs text-[var(--color-success)]">
              <i className="ri-map-pin-line text-[var(--color-success)]" />
              {data.fromSuburb}, {data.fromState} → {data.toSuburb}, {data.toState}
            </div>
            <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              Done
            </button>
          </div>
        ) : (
          <div className="p-5 flex flex-col gap-4">
            <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
              <p className="text-[10px] leading-relaxed text-[var(--color-warning)]">
                <strong>How it works:</strong> Post your driving route and departure date. Buyers with listings along your route will be notified that you can deliver. You arrange the handover details directly.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Your route</p>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] flex-shrink-0">
                    <i className="ri-map-pin-2-line text-[var(--color-success)] text-[10px]" />
                  </div>
                  <div className="flex gap-2 flex-1">
                    <input
                      type="text"
                      value={data.fromSuburb}
                      onChange={(e) => update({ fromSuburb: e.target.value })}
                      placeholder="From suburb"
                      className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
                      style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                    />
                    <select
                      value={data.fromState}
                      onChange={(e) => update({ fromState: e.target.value })}
                      className="w-16 px-2 py-2 rounded-xl text-xs border outline-none cursor-pointer"
                      style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                    >
                      {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-3">
                  <div className="w-0.5 h-4 rounded-full" style={{ background: "#e0dbd0" }} />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] flex-shrink-0">
                    <i className="ri-map-pin-line text-[var(--color-danger)] text-[10px]" />
                  </div>
                  <div className="flex gap-2 flex-1">
                    <input
                      type="text"
                      value={data.toSuburb}
                      onChange={(e) => update({ toSuburb: e.target.value })}
                      placeholder="To suburb"
                      className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
                      style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                    />
                    <select
                      value={data.toState}
                      onChange={(e) => update({ toState: e.target.value })}
                      className="w-16 px-2 py-2 rounded-xl text-xs border outline-none cursor-pointer"
                      style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                    >
                      {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                Departure date
              </label>
              <input
                type="date"
                value={data.departureDate}
                onChange={(e) => update({ departureDate: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer"
                style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
              />
            </div>

            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                Notes <span style={{ color: "#9aab9d" }}>(optional)</span>
              </label>
              <textarea
                value={data.notes}
                onChange={(e) => update({ notes: e.target.value })}
                placeholder="e.g. Can stop in Adelaide and Melbourne. Flexible on timing."
                rows={2}
                maxLength={300}
                className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none"
                style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
              />
            </div>

            <div className="flex gap-2">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}>
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={!isStep1Valid}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                style={{ background: "var(--color-learn)" }}
              >
                Post Route
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
