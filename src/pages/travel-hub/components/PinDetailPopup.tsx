import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import PinCommentsPanel from "./PinCommentsPanel";
import PinPhotoGallery from "./PinPhotoGallery";
import PinIntelPanel from "./PinIntelPanel";

interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  lat: number;
  lng: number;
  country: string | null;
  region: string | null;
  visit_date: string | null;
  notes: string | null;
  mood: string | null;
  photo_url: string | null;
  soc_on_arrival: number | null;
  soc_on_departure: number | null;
  avg_sun_hours: number | null;
  days_stayed: number | null;
  user_id?: string;
}

interface Props {
  pin: AdventurePin;
  onClose: () => void;
  onDelete?: (id: string) => void;
}

const MOOD_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  epic: { icon: "ri-fire-line", color: "var(--color-danger)", label: "Epic" },
  peaceful: { icon: "ri-leaf-line", color: "var(--color-success)", label: "Peaceful" },
  adventurous: { icon: "ri-compass-3-line", color: "var(--color-warning)", label: "Adventurous" },
  challenging: { icon: "ri-flashlight-line", color: "#8b5cf6", label: "Challenging" },
  relaxing: { icon: "ri-sun-line", color: "var(--color-warning)", label: "Relaxing" },
};

type DetailTab = "info" | "photos" | "intel" | "comments";

export default function PinDetailPopup({ pin, onClose, onDelete }: Props) {
  const { user } = useAuth();
  const [showDelete, setShowDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>("info");
  const moodCfg = pin.mood ? MOOD_CONFIG[pin.mood] : null;
  const isBeen = pin.pin_type === "been_there";
  const isOwner = !!user && (pin.user_id === user.id || !pin.user_id);

  const socDelta = pin.soc_on_arrival != null && pin.soc_on_departure != null
    ? pin.soc_on_departure - pin.soc_on_arrival
    : null;

  const TABS: { id: DetailTab; label: string; icon: string }[] = [
    { id: "info", label: "Info", icon: "ri-information-line" },
    { id: "photos", label: "Photos", icon: "ri-image-line" },
    { id: "intel", label: "Intel", icon: "ri-shield-check-line" },
    { id: "comments", label: "Comments", icon: "ri-chat-3-line" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" className="bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col"
        style={{ background: "var(--color-card)", maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Photo header */}
        {pin.photo_url ? (
          <div className="h-44 overflow-hidden flex-shrink-0 relative">
            <img src={pin.photo_url} alt={pin.location_name} className="w-full h-full object-cover object-top" loading="lazy" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 50%, rgba(0,0,0,0.5))" }} />
            <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "rgba(0,0,0,0.5)" }}>
              <i className="ri-close-line text-white text-sm" />
            </button>
            <div className="absolute bottom-3 left-4 right-4">
              <p className="text-base font-bold text-white">{pin.location_name}</p>
              <p className="text-xs text-white opacity-80">{[pin.region, pin.country].filter(Boolean).join(", ")}</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ background: isBeen ? "color-mix(in srgb, var(--color-connect) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)", borderBottom: "1px solid var(--color-surface-border)" }}>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{pin.location_name}</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{[pin.region, pin.country].filter(Boolean).join(", ")}</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-close-line text-sm" style={{ color: "var(--color-ink)" }} />
            </button>
          </div>
        )}

        {/* Tab bar */}
        <div className="flex border-b flex-shrink-0" style={{ borderColor: "var(--color-surface-border)" }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={activeTab === t.id
                ? { color: "var(--color-connect)", borderBottom: "2px solid var(--color-connect)" }
                : { color: "var(--color-ink-faint)", borderBottom: "2px solid transparent" }
              }
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${t.icon} text-xs`} />
              </div>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* INFO TAB */}
          {activeTab === "info" && (
            <div className="flex flex-col gap-3">
              {/* Badges */}
              <div className="flex items-center gap-2 flex-wrap">
                {moodCfg && (
                  <span className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold" style={{ background: `${moodCfg.color}15`, color: moodCfg.color }}>
                    <div className="w-4 h-4 flex items-center justify-center"><i className={`${moodCfg.icon} text-[10px]`} /></div>
                    {moodCfg.label}
                  </span>
                )}
                {!isBeen && (
                  <span className="px-2 py-1 rounded-full text-[10px] font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>Wishlist</span>
                )}
                <span className="text-[10px] font-mono ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                  {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
                </span>
              </div>

              {/* Date + days */}
              {isBeen && (pin.visit_date || pin.days_stayed) && (
                <div className="flex items-center gap-4 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
                  {pin.visit_date && (
                    <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--color-ink)" }}>
                      <div className="w-4 h-4 flex items-center justify-center"><i className="ri-calendar-line text-xs" style={{ color: "var(--color-connect)" }} /></div>
                      {new Date(pin.visit_date).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}
                    </span>
                  )}
                  {pin.days_stayed && pin.days_stayed > 0 && (
                    <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--color-ink)" }}>
                      <div className="w-4 h-4 flex items-center justify-center"><i className="ri-moon-line text-xs" style={{ color: "var(--color-connect)" }} /></div>
                      {pin.days_stayed} night{pin.days_stayed !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              )}

              {/* Rig stats */}
              {isBeen && (pin.soc_on_arrival != null || pin.avg_sun_hours != null) && (
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
                  {pin.soc_on_arrival != null && (
                    <div className="text-center">
                      <p className="text-[9px] mb-0.5" style={{ color: "var(--color-ink-faint)" }}>SOC Arrival</p>
                      <p className="text-sm font-bold" style={{ color: "var(--color-connect)" }}>{pin.soc_on_arrival}%</p>
                    </div>
                  )}
                  {pin.soc_on_departure != null && (
                    <div className="text-center">
                      <p className="text-[9px] mb-0.5" style={{ color: "var(--color-ink-faint)" }}>SOC Depart</p>
                      <p className="text-sm font-bold" style={{ color: "var(--color-connect)" }}>{pin.soc_on_departure}%</p>
                      {socDelta !== null && (
                        <p className="text-[9px]" style={{ color: socDelta >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>{socDelta >= 0 ? "+" : ""}{socDelta}%</p>
                      )}
                    </div>
                  )}
                  {pin.avg_sun_hours != null && (
                    <div className="text-center">
                      <p className="text-[9px] mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Avg Sun</p>
                      <p className="text-sm font-bold" style={{ color: "var(--color-warning)" }}>{pin.avg_sun_hours}h</p>
                    </div>
                  )}
                </div>
              )}

              {/* Notes */}
              {pin.notes && (
                <div className="p-3 rounded-xl" style={{ background: "var(--color-surface)" }}>
                  <p className="text-xs leading-relaxed italic" style={{ color: "var(--color-ink-muted)" }}>&ldquo;{pin.notes}&rdquo;</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-connect-10)", color: "var(--color-connect)" }}
                >
                  <div className="w-4 h-4 flex items-center justify-center"><i className="ri-map-2-line text-xs" /></div>
                  Open in Maps
                </a>
                {onDelete && (
                  showDelete ? (
                    <div className="flex gap-2 flex-1">
                      <button onClick={() => setShowDelete(false)} className="flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>Keep</button>
                      <button onClick={() => { onDelete(pin.id); onClose(); }} className="flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}>Delete</button>
                    </div>
                  ) : (
                    <button onClick={() => setShowDelete(true)} className="ml-auto flex items-center gap-1 px-3 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap" style={{ color: "var(--color-danger)" }}>
                      <div className="w-4 h-4 flex items-center justify-center"><i className="ri-delete-bin-line text-xs" /></div>
                      Remove
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* PHOTOS TAB */}
          {activeTab === "photos" && (
            <PinPhotoGallery pinId={pin.id} coverPhoto={pin.photo_url} isOwner={isOwner} />
          )}

          {/* INTEL TAB */}
          {activeTab === "intel" && (
            <PinIntelPanel pinId={pin.id} isOwner={isOwner} />
          )}

          {/* COMMENTS TAB */}
          {activeTab === "comments" && (
            <PinCommentsPanel pinId={pin.id} isOwner={isOwner} />
          )}
        </div>
      </div>
    </div>
  );
}