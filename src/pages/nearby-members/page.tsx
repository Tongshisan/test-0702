import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { useNearbyRigOwners, type NearbyRigOwner as NearbyBuilder } from "@/hooks/useNearbyRigOwners";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";

// ─── Builder Card ────────────────────────────────────────────────────────────
function BuilderCard({ builder, systemType, onMessage }: { builder: NearbyBuilder; systemType?: string; onMessage: (userId: string) => void }) {
  const meta = builder.system_type ? (SYSTEM_TYPE_META[builder.system_type] ?? SYSTEM_TYPE_META.van) : null;
  const isMatch = systemType && builder.system_type === systemType;

  return (
    <div className="rounded-2xl border p-4 flex flex-col gap-3" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#f0ece4" }}>
          {builder.avatar_url ? (
            <img src={builder.avatar_url} alt={builder.display_name} className="w-full h-full rounded-xl object-cover object-top" loading="lazy" />
          ) : (
            <i className="ri-user-line text-lg" style={{ color: "#a0b0a4" }} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{builder.display_name}</p>
            {isMatch && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#22c55e12", color: "var(--color-success)", border: "1px solid #22c55e25" }}>
                Same rig type
              </span>
            )}
            {builder.reputation_score != null && builder.reputation_score >= 80 && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#eab30812", color: "#eab308", border: "1px solid #eab30825" }}>
                <i className="ri-star-fill text-[8px] mr-0.5" />{builder.reputation_score}
              </span>
            )}
          </div>
          <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
            {builder.location_name ?? "Location unknown"} · {builder.distance_km} km away
          </p>
        </div>
      </div>

      {/* System info */}
      {meta && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}12` }}>
            <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
          </div>
          <div>
            <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>
              {meta.label} · {builder.voltage}V {builder.chemistry ? `· ${builder.chemistry.toUpperCase()}` : ""}
            </p>
          </div>
        </div>
      )}

      {/* Skills */}
      {builder.skills.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {builder.skills.slice(0, 4).map((skill) => (
            <span key={skill} className="text-[9px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#f5f2ec", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
              {skill}
            </span>
          ))}
        </div>
      )}

      {/* Last active */}
      {builder.last_active && (
        <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
          Last active {new Date(builder.last_active).toLocaleDateString("en", { day: "numeric", month: "short" })}
        </p>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-2 border-t" style={{ borderColor: "#f0ece4" }}>
        <button onClick={() => onMessage(builder.user_id)} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)", color: "#fff" }}>
          <i className="ri-message-3-line text-xs" />Message
        </button>
        <Link to="/community-rigs" className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "#f5f2ec", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
          <i className="ri-stack-line text-xs" />View Build
        </Link>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────
export default function NearbyBuildersPage() {
  const navigate = useNavigate();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [radiusKm, setRadiusKm] = useState(100);
  const [matchSystemType, setMatchSystemType] = useState<string | undefined>();
  const [activeSystem, setActiveSystem] = useState<OffGridSystem | null>(null);

  const { owners: builders, loading, error, refresh } = useNearbyRigOwners(
    userLocation?.lat ?? null,
    userLocation?.lng ?? null,
    radiusKm,
    matchSystemType,
    activeSystem?.voltage
  );

  useEffect(() => {
    loadAllSystemsAsync().then((systems) => {
      const activeId = getActiveSystemId();
      const sys = systems.find((s) => s.id === activeId) ?? systems[0] ?? null;
      setActiveSystem(sys);
      if (sys) setMatchSystemType(sys.type);
    });
  }, []);

  const handleLocate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 8000 }
    );
  };

  const matchedCount = builders.filter((b) => b.system_type === activeSystem?.type).length;

  return (
    <PageShell
      seoTitle="Members Near You — Find Off-Grid Help Nearby | DIY Off-Grid Advisor"
      seoDescription="Find members with similar rigs near you. Connect, share knowledge, and get hands-on help with your off-grid build."
      seoKeywords="off-grid members near me, van life community, solar members nearby, off-grid help"
      canonical="/nearby-members"
    >
      <div className="max-w-4xl mx-auto">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
          <ContentHero
            breadcrumbs={[{ label: "Home", to: "/" }, { label: "Community Hub", to: "/community-hub" }, { label: "Nearby Rig Owners" }]}
            title="Members Near You"
            subtitle="Find members with similar rigs in your area. Connect, share knowledge, and get hands-on help."
            badge={{ label: "Builder Network", color: "var(--color-success)", icon: "ri-group-line" }}
          />
          <button
            onClick={handleLocate}
            disabled={locating}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            style={{ background: userLocation ? "var(--color-success)" : "var(--color-warning)", color: "#fff" }}
          >
            <i className={`${locating ? "ri-loader-4-line animate-spin" : userLocation ? "ri-map-pin-user-line" : "ri-map-pin-line"} text-sm`} />
            {locating ? "Locating..." : userLocation ? "Location Set ✓" : "Set My Location"}
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-3 mb-6 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Radius</span>
            <input
              type="range"
              min={10}
              max={500}
              step={10}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-32"
              style={{ accentColor: "var(--color-warning)" }}
            />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{radiusKm}km</span>
          </div>
          <button
            onClick={() => setMatchSystemType(matchSystemType ? undefined : activeSystem?.type)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
            style={matchSystemType
              ? { background: "var(--color-success)", color: "#fff" }
              : { background: "#fff", border: "1px solid #e0dbd0", color: "#6b7c6e" }
            }
          >
            <i className="ri-stack-line text-[10px]" />
            {matchSystemType ? `Matching ${activeSystem?.type ?? "rig"}` : "Any rig type"}
          </button>
          <button
            onClick={refresh}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "#fff", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
          >
            <i className="ri-refresh-line text-[10px]" />Refresh
          </button>
        </div>

        {/* Content */}
        <div className="py-8">
          {!userLocation ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                <i className="ri-map-pin-line text-2xl" style={{ color: "#c0c8c2" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Set your location first</p>
              <p className="text-xs mb-4 max-w-xs" style={{ color: "#9a9a8a" }}>We need your location to find builders near you. Your location is only used for this search.</p>
              <button
                onClick={handleLocate}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-warning)" }}
              >
                <i className="ri-map-pin-line mr-1" />Set Location
              </button>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <i className="ri-loader-4-line text-3xl animate-spin mb-3" style={{ color: "#a0b0a4" }} />
              <p className="text-sm" style={{ color: "#7a8a7c" }}>Finding builders near you...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <i className="ri-error-warning-line text-3xl mb-3" style={{ color: "#f43f5e" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Couldn&apos;t load builders</p>
              <p className="text-xs" style={{ color: "#9a9a8a" }}>{error}</p>
            </div>
          ) : builders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                <i className="ri-group-line text-2xl" style={{ color: "#c0c8c2" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No members found nearby</p>
              <p className="text-xs mb-4 max-w-xs" style={{ color: "#9a9a8a" }}>
                Try increasing your search radius or removing the rig type filter.
              </p>
              <button
                onClick={() => { setRadiusKm(500); setMatchSystemType(undefined); }}
                className="px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#fff", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
              >
                Search wider area
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Results header */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {builders.length} member{builders.length !== 1 ? "s" : ""} within {radiusKm}km
                </p>
                {matchedCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "#22c55e12", color: "var(--color-success)", border: "1px solid #22c55e25" }}>
                    {matchedCount} with same rig type
                  </span>
                )}
              </div>

              {/* Builder grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {builders.map((builder) => (
                  <BuilderCard key={builder.id} builder={builder} systemType={activeSystem?.type} onMessage={(uid) => navigate(`/messages?user=${uid}`)} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}