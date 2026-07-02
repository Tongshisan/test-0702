import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import UnifiedLocationPicker, { type LocationResult } from "@/components/feature/UnifiedLocationPicker";
import PhotoUploadField from "./PhotoUploadField";
import TripSelector from "./TripSelector";

interface AddAdventurePinModalProps {
  onClose: () => void;
  onSaved: () => void;
  defaultType?: "been_there" | "want_to_go";
  prefillLat?: number;
  prefillLng?: number;
}

const MOODS = [
  { value: "epic", label: "Epic", icon: "ri-fire-line" },
  { value: "peaceful", label: "Peaceful", icon: "ri-leaf-line" },
  { value: "adventurous", label: "Adventurous", icon: "ri-compass-3-line" },
  { value: "challenging", label: "Challenging", icon: "ri-flashlight-line" },
  { value: "relaxing", label: "Relaxing", icon: "ri-sun-line" },
];

export default function AddAdventurePinModal({
  onClose,
  onSaved,
  defaultType = "been_there",
  prefillLat,
  prefillLng,
}: AddAdventurePinModalProps) {
  const { user } = useAuth();
  const [pinType, setPinType] = useState<"been_there" | "want_to_go">(defaultType);
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(null);
  const [lat, setLat] = useState(prefillLat?.toString() ?? "");
  const [lng, setLng] = useState(prefillLng?.toString() ?? "");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [notes, setNotes] = useState("");
  const [mood, setMood] = useState("epic");
  const [socArrival, setSocArrival] = useState("");
  const [socDeparture, setSocDeparture] = useState("");
  const [avgSunHours, setAvgSunHours] = useState("");
  const [daysStayed, setDaysStayed] = useState("1");
  const [isPublic, setIsPublic] = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const [tripId, setTripId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  function handleLocationSelect(result: LocationResult) {
    setSelectedLocation(result);
    setLat(result.lat.toString());
    setLng(result.lon.toString());
    setCountry(result.country ?? "");
    setRegion(result.state ?? "");
  }

  function handleClearLocation() {
    setSelectedLocation(null);
    setLat("");
    setLng("");
    setCountry("");
    setRegion("");
  }

  async function handleSave() {
    if (!user) return;
    const locationName = selectedLocation?.name?.trim();
    if (!locationName) { setError("Please search and select a location"); return; }

    setSaving(true);
    setError("");

    const { error: err } = await supabase.from("adventure_pins").insert({
      user_id: user.id,
      pin_type: pinType,
      location_name: locationName,
      lat: lat ? parseFloat(lat) : null,
      lng: lng ? parseFloat(lng) : null,
      country: country || null,
      region: region || null,
      visit_date: visitDate || null,
      notes: notes.trim() || null,
      mood: pinType === "been_there" ? mood : null,
      photo_url: photoUrl.trim() || null,
      soc_on_arrival: socArrival ? parseInt(socArrival) : null,
      soc_on_departure: socDeparture ? parseInt(socDeparture) : null,
      avg_sun_hours: avgSunHours ? parseFloat(avgSunHours) : null,
      days_stayed: parseInt(daysStayed) || 1,
      is_public: isPublic,
      trip_id: tripId,
    });

    setSaving(false);
    if (err) { setError(err.message); return; }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col max-h-[90vh] modal-content"
        style={{ background: "var(--color-card)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Add Adventure Pin</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Mark a place on your map</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-muted)" }}>
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
            </div>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Pin type toggle */}
          <div className="flex gap-2 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
            {(["been_there", "want_to_go"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setPinType(t)}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                style={pinType === t
                  ? { background: "var(--color-card)", color: t === "been_there" ? "var(--color-connect)" : "var(--color-warning)", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }
                  : { color: "var(--color-ink-faint)" }
                }
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className={t === "been_there" ? "ri-map-pin-fill text-xs" : "ri-map-pin-line text-xs"} />
                </div>
                {t === "been_there" ? "Been There" : "Want to Go"}
              </button>
            ))}
          </div>

          {/* Location search — real places via Nominatim (caravan parks, campsites, towns, etc.) */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Location *</label>
            <UnifiedLocationPicker
              mode="inline"
              value={selectedLocation}
              onSelect={handleLocationSelect}
              onClear={handleClearLocation}
              placeholder="Search for a place — caravan park, campsite, town, beach..."
              accentColor="var(--color-connect)"
              hideScopeToggle
            />
          </div>

          {/* Photo upload */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Photo</label>
            <PhotoUploadField value={photoUrl} onChange={setPhotoUrl} />
          </div>

          {/* Date + Days (been_there only) */}
          {pinType === "been_there" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Visit Date</label>
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none cursor-pointer"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Days Stayed</label>
                <input
                  type="number"
                  min="1"
                  value={daysStayed}
                  onChange={(e) => setDaysStayed(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                />
              </div>
            </div>
          )}

          {/* Mood (been_there only) */}
          {pinType === "been_there" && (
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Vibe</label>
              <div className="flex gap-2 flex-wrap">
                {MOODS.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setMood(m.value)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                    style={mood === m.value
                      ? { background: "color-mix(in srgb, var(--color-connect) 12%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 20%, transparent)" }
                      : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid transparent" }
                    }
                  >
                    <div className="w-4 h-4 flex items-center justify-center">
                      <i className={`${m.icon} text-xs`} />
                    </div>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Trip selector */}
          <TripSelector value={tripId} onChange={setTripId} />

          {/* Notes */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
              {pinType === "been_there" ? "Memory / Notes" : "Why You Want to Go"}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 500))}
              placeholder={pinType === "been_there" ? "What made this place special..." : "What draws you to this place..."}
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none resize-none"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
            />
            <p className="text-[10px] text-right mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{notes.length}/500</p>
          </div>

          {/* Advanced section toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
            style={{ color: "var(--color-ink-muted)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className={`ri-${showAdvanced ? "subtract" : "add"}-line text-xs`} />
            </div>
            {showAdvanced ? "Hide" : "Show"} Advanced — Coordinates &amp; Rig Stats
          </button>

          {/* Collapsible Advanced Section */}
          {showAdvanced && (
            <div className="flex flex-col gap-4 p-4 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
              {/* Coordinates */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Coordinates (auto-filled from search)</label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="Lat (-22.1234)"
                    className="w-full px-3 py-2 rounded-lg text-xs focus:outline-none"
                    style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  />
                  <input
                    type="number"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    placeholder="Lng (114.1234)"
                    className="w-full px-3 py-2 rounded-lg text-xs focus:outline-none"
                    style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  />
                </div>
                {country && (
                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{country}{region ? ` · ${region}` : ""}</p>
                )}
              </div>

              {/* Rig stats (been_there only) */}
              {pinType === "been_there" && (
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Rig Stats (optional)</label>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[9px] mb-1 block" style={{ color: "var(--color-ink-faint)" }}>SOC Arrival %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={socArrival}
                        onChange={(e) => setSocArrival(e.target.value)}
                        placeholder="78"
                        className="w-full px-2 py-2 rounded-lg text-xs focus:outline-none"
                        style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                    </div>
                    <div>
                      <label className="text-[9px] mb-1 block" style={{ color: "var(--color-ink-faint)" }}>SOC Depart %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={socDeparture}
                        onChange={(e) => setSocDeparture(e.target.value)}
                        placeholder="92"
                        className="w-full px-2 py-2 rounded-lg text-xs focus:outline-none"
                        style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                    </div>
                    <div>
                      <label className="text-[9px] mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Avg Sun Hours</label>
                      <input
                        type="number"
                        min="0"
                        max="12"
                        step="0.1"
                        value={avgSunHours}
                        onChange={(e) => setAvgSunHours(e.target.value)}
                        placeholder="6.5"
                        className="w-full px-2 py-2 rounded-lg text-xs focus:outline-none"
                        style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Public toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
            <div>
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>Share with community</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Other members can see this pin on the community map</p>
            </div>
            <button
              onClick={() => setIsPublic(!isPublic)}
              className="relative w-10 h-5 rounded-full transition-all cursor-pointer flex-shrink-0"
              style={{ background: isPublic ? "var(--color-connect)" : "var(--color-surface-border)" }}
            >
              <span
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                style={{ left: isPublic ? "calc(100% - 18px)" : "2px" }}
              />
            </button>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-xl text-xs" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <div className="w-4 h-4 flex items-center justify-center inline-block">
                <i className="ri-error-warning-line text-xs" />
              </div>
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: saving ? "var(--color-ink-faint)" : "var(--color-connect)" }}
          >
            {saving ? "Saving..." : pinType === "been_there" ? "Add Memory" : "Add to Wishlist"}
          </button>
        </div>
      </div>
    </div>
  );
}