import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { UserSystem, PaletteProps, formatRelative, formatDate } from "./types";

interface MarketplaceListing {
  id: string;
  title: string;
  price: number;
  currency: string;
  status: string;
  category: string | null;
  created_at: string;
  view_count: number;
  offer_count: number;
}

interface RigDevice {
  id: string;
  type: string;
  brand: string | null;
  model: string | null;
  qty: number;
  primary_category: string | null;
  status: string | null;
}

interface MonitoringConn {
  id: string;
  provider: string;
  is_active: boolean;
  last_sync_at: string | null;
  display_name: string | null;
}

const BUILD_STATUS_META: Record<string, { label: string; color: string }> = {
  planning:      { label: "Planning",     color: "var(--color-ink-muted)" },
  "in-progress": { label: "In Progress",  color: "#f59e0b" },
  complete:      { label: "Complete",     color: "#16a34a" },
  upgrading:     { label: "Upgrading",    color: "#0ea5e9" },
};

const DEVICE_CATEGORY_ICON: Record<string, string> = {
  battery:    "ri-battery-2-charge-line",
  solar:      "ri-sun-line",
  mppt:       "ri-cpu-line",
  inverter:   "ri-plug-line",
  alternator: "ri-car-line",
  charger:    "ri-flashlight-line",
  monitor:    "ri-dashboard-line",
};

interface Props extends PaletteProps {
  userId: string;
  systems: UserSystem[];
  loadingSystems: boolean;
}

export default function RigTab({ userId, systems, loadingSystems, accent, border, text, textMuted, textFaint, cardBg }: Props) {
  const [devices, setDevices] = useState<RigDevice[]>([]);
  const [monitoring, setMonitoring] = useState<MonitoringConn[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [tripCount, setTripCount] = useState(0);
  const [photoCount, setPhotoCount] = useState(0);
  const [pendingUpgrades, setPendingUpgrades] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [devRes, monRes, tripRes, photoRes, upgradeRes, listRes] = await Promise.all([
        supabase.from("build_devices").select("id, type, brand, model, qty, primary_category, status").eq("user_id", userId),
        supabase.from("monitoring_connections").select("id, provider, is_active, last_sync_at, display_name").eq("user_id", userId),
        supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("build_photos").select("id", { count: "exact", head: true }).eq("user_id", userId), // rig photos
        supabase.from("pending_upgrades").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "pending"),
        supabase.from("marketplace_listings").select("id, title, price, currency, status, category, created_at, view_count, offer_count").eq("seller_id", userId).order("created_at", { ascending: false }).limit(5),
      ]);
      setDevices((devRes.data ?? []) as RigDevice[]);
      setMonitoring((monRes.data ?? []) as MonitoringConn[]);
      setListings((listRes.data ?? []) as MarketplaceListing[]);
      setTripCount(tripRes.count ?? 0);
      setPhotoCount(photoRes.count ?? 0);
      setPendingUpgrades(upgradeRes.count ?? 0);
      if (systems.length > 0) setSelectedSystem(systems[0].id);
      setLoading(false);
    };
    load();
  }, [userId, systems]);

  const activeSys = systems.find((s) => s.id === selectedSystem) ?? systems[0];

  if (loadingSystems || loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (systems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}10` }}>
          <i className="ri-car-line text-xl" style={{ color: accent }} />
        </div>
        <p className="text-sm font-semibold" style={{ color: textMuted }}>No rigs set up yet</p>
        <p className="text-xs text-center max-w-[200px]" style={{ color: textFaint }}>This user hasn&apos;t set up a system yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* System selector */}
      {systems.length > 1 && (
        <div className="flex gap-1.5 flex-wrap">
          {systems.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedSystem(s.id)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap"
              style={selectedSystem === s.id
                ? { background: `${accent}12`, color: accent, border: `1px solid ${accent}30` }
                : { border: `1px solid ${border}`, color: textMuted }
              }
            >
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: s.system_color }} />
              {s.name}
            </button>
          ))}
        </div>
      )}

      {/* Vehicle identity */}
      {activeSys && (
        <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Vehicle</p>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${activeSys.system_color}18` }}>
              <i className="ri-car-line text-lg" style={{ color: activeSys.system_color }} />
            </div>
            <div className="flex-1 min-w-0">
              {(activeSys.vehicle_make || activeSys.vehicle_model) ? (
                <p className="text-sm font-bold" style={{ color: text }}>
                  {[activeSys.vehicle_year, activeSys.vehicle_make, activeSys.vehicle_model].filter(Boolean).join(" ")}
                </p>
              ) : (
                <p className="text-sm font-semibold" style={{ color: textMuted }}>{activeSys.name}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-1.5">
                {activeSys.build_status && (() => {
                  const bm = BUILD_STATUS_META[activeSys.build_status ?? ""] ?? { label: activeSys.build_status, color: textMuted };
                  return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${bm.color}12`, color: bm.color, border: `1px solid ${bm.color}25` }}>
                      {bm.label}
                    </span>
                  );
                })()}
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}20` }}>
                  {activeSys.voltage}
                </span>
                {activeSys.system_type && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000 4%, transparent)", color: textMuted, border: `1px solid ${border}` }}>
                    {activeSys.system_type}
                  </span>
                )}
              </div>
              {activeSys.location_name && (
                <p className="text-[10px] mt-1.5 flex items-center gap-1" style={{ color: textFaint }}>
                  <i className="ri-map-pin-line text-[10px]" />{activeSys.location_name}
                </p>
              )}
              {activeSys.primary_use && (
                <p className="text-[10px] mt-0.5 flex items-center gap-1" style={{ color: textFaint }}>
                  <i className="ri-compass-3-line text-[10px]" />{activeSys.primary_use}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick stats */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: "Devices",  value: devices.length,   icon: "ri-cpu-line",             color: accent },
          { label: "Trips",    value: tripCount,         icon: "ri-map-2-line",           color: "#f59e0b" },
          { label: "Photos",   value: photoCount,        icon: "ri-image-line",           color: "#0ea5e9" },
          { label: "Upgrades", value: pendingUpgrades,   icon: "ri-arrow-up-circle-line", color: "#16a34a" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-2.5 text-center" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg mx-auto mb-1" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-[11px]`} style={{ color: s.color }} />
            </div>
            <p className="text-sm font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[9px]" style={{ color: textFaint }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Devices */}
      {devices.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: textFaint }}>Components ({devices.length})</p>
          <div className="flex flex-col gap-1.5">
            {devices.slice(0, 8).map((d) => {
              const cat = (d.primary_category ?? d.type ?? "").toLowerCase();
              const icon = Object.entries(DEVICE_CATEGORY_ICON).find(([k]) => cat.includes(k))?.[1] ?? "ri-settings-3-line";
              return (
                <div key={d.id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${accent}10` }}>
                    <i className={`${icon} text-[10px]`} style={{ color: accent }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: text }}>
                      {[d.brand, d.model].filter(Boolean).join(" ") || d.type}
                    </p>
                    <p className="text-[9px]" style={{ color: textFaint }}>
                      {d.primary_category ?? d.type}{d.qty > 1 ? ` × ${d.qty}` : ""}
                    </p>
                  </div>
                  {d.status && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: d.status === "installed" ? "rgba(22,163,74,0.1)" : "rgba(245,158,11,0.1)", color: d.status === "installed" ? "#16a34a" : "#d97706" }}>
                      {d.status}
                    </span>
                  )}
                </div>
              );
            })}
            {devices.length > 8 && (
              <p className="text-[10px] text-center py-1" style={{ color: textFaint }}>+{devices.length - 8} more components</p>
            )}
          </div>
        </div>
      )}

      {/* Marketplace listings */}
      {listings.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: textFaint }}>Marketplace ({listings.length} listings)</p>
          <div className="flex flex-col gap-1.5">
            {listings.map((l) => {
              const STATUS_COLOR: Record<string, string> = { active: "#16a34a", sold: "#6b7c6e", expired: "#d97706", draft: "#a0b0a4" };
              const sc = STATUS_COLOR[l.status] ?? "#6b7c6e";
              return (
                <div key={l.id} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${sc}12` }}>
                    <i className="ri-price-tag-3-line text-[10px]" style={{ color: sc }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: text }}>{l.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[9px] font-bold" style={{ color: sc }}>{l.status}</span>
                      <span className="text-[9px]" style={{ color: textFaint }}>{l.currency}{l.price}</span>
                      <span className="text-[9px]" style={{ color: textFaint }}>{l.view_count ?? 0} views · {l.offer_count ?? 0} offers</span>
                    </div>
                  </div>
                  <span className="text-[9px] flex-shrink-0" style={{ color: textFaint }}>{formatDate(l.created_at)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Monitoring */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: textFaint }}>Monitoring</p>
        {monitoring.length === 0 ? (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
            <i className="ri-wifi-off-line text-sm" style={{ color: textFaint }} />
            <p className="text-xs" style={{ color: textFaint }}>No monitoring connected</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {monitoring.map((m) => (
              <div key={m.id} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: m.is_active ? "#16a34a" : "#d1d5db" }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: text }}>{m.display_name ?? m.provider}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>
                    {m.is_active ? "Active" : "Inactive"} · Last sync {formatRelative(m.last_sync_at)}
                  </p>
                </div>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full capitalize flex-shrink-0"
                  style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}20` }}>
                  {m.provider}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
