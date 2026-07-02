import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface OnlineUser {
  id: string;
  display_name: string;
  avatar_url: string | null;
  last_seen_at: string;
  is_typing: boolean;
}

interface NearbyPulse {
  id: string;
  type: "event" | "checkin" | "post" | "build";
  title: string;
  location: string;
  time: string;
  user_name: string;
  detail: string;
}

const SAMPLE_PULSE: NearbyPulse[] = [
  { id: "p1", type: "checkin", title: "Checked in at Cape Otway", location: "Victoria, AU", time: "2 min ago", user_name: "Dave", detail: "Solar yield: 4.8kWh today" },
  { id: "p2", type: "event", title: "Build Day — Solar Panel Install", location: "Brisbane, QLD", time: "15 min ago", user_name: "Sarah", detail: "3 members attending this Saturday" },
  { id: "p3", type: "post", title: "Posted in Community Q&A", location: "Perth, WA", time: "32 min ago", user_name: "Mike", detail: "\"What cable size for 30A over 8m?\"" },
  { id: "p4", type: "build", title: "Logged a new build milestone", location: "Sydney, NSW", time: "1 hr ago", user_name: "Jen", detail: "Installed 300W panels + MPPT upgrade" },
  { id: "p5", type: "checkin", title: "Checked in at Flinders Ranges", location: "South Australia", time: "1 hr ago", user_name: "Tom", detail: "Running 12V fridge + inverter — SOC at 78%" },
  { id: "p6", type: "event", title: "Camping Trip — Easter Long Weekend", location: "Jervis Bay, NSW", time: "2 hrs ago", user_name: "Amy", detail: "8 people going · 3 rigs confirmed" },
];

const TYPE_META: Record<string, { icon: string; color: string; label: string }> = {
  event: { icon: "ri-calendar-event-line", color: "#0891b2", label: "Event" },
  checkin: { icon: "ri-map-pin-line", color: "var(--color-success)", label: "Check-in" },
  post: { icon: "ri-question-answer-line", color: "#e8a020", label: "Post" },
  build: { icon: "ri-hammer-line", color: "var(--color-warning)", label: "Build" },
};

function OnlineOrb() {
  return (
    <span className="relative flex h-2.5 w-2.5">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "var(--color-success)" }} />
      <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ background: "var(--color-success)" }} />
    </span>
  );
}

function PulseCard({ pulse }: { pulse: NearbyPulse }) {
  const meta = TYPE_META[pulse.type];
  return (
    <div className="rounded-xl border p-4 flex items-start gap-3" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}12` }}>
        <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color, border: `1px solid ${meta.color}25` }}>
            {meta.label}
          </span>
          <span className="text-[10px]" style={{ color: "#a0b0a4" }}>{pulse.time}</span>
        </div>
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{pulse.title}</p>
        <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
          {pulse.user_name} · {pulse.location}
        </p>
        <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-muted)" }}>{pulse.detail}</p>
      </div>
    </div>
  );
}

export default function SocialDiscoveryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    const load = async () => {
      // Load recently active users from chat_presence (last 15 min = "online")
      const cutoff = new Date(Date.now() - 15 * 60000).toISOString();
      const { data } = await supabase
        .from("chat_presence")
        .select("user_id, last_seen_at, display_name, avatar_url, typing_at")
        .gte("last_seen_at", cutoff)
        .order("last_seen_at", { ascending: false })
        .limit(20);

      if (data) {
        const users: OnlineUser[] = data.map((u) => ({
          id: u.user_id,
          display_name: u.display_name ?? "Builder",
          avatar_url: u.avatar_url,
          last_seen_at: u.last_seen_at,
          is_typing: u.typing_at && new Date(u.typing_at).getTime() > Date.now() - 30000,
        }));
        setOnlineUsers(users);
      }
      setLoading(false);
    };
    load();
  }, []);

  const handleLocate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { timeout: 8000 }
    );
  };

  const filteredPulse = filter === "all" ? SAMPLE_PULSE : SAMPLE_PULSE.filter((p) => p.type === filter);

  return (
    <PageShell
      seoTitle="Who's Near Me? — Real-Time Community Discovery"
      seoDescription="See who's camping nearby, what events are happening, and what the community is doing right now."
      seoKeywords="off-grid community nearby, van life meetup, who's camping near me, real time builder discovery"
      canonical="/social-discovery"
    >
      <div className="max-w-4xl mx-auto">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
          <ContentHero
            breadcrumbs={[{ label: "Home", to: "/" }, { label: "Community Hub", to: "/community-hub" }, { label: "Who's Near Me" }]}
            title="Who's Near Me?"
            subtitle="See who's online, what events are happening nearby, and what the community pulse is right now."
            badge={{ label: "Live", color: "var(--color-success)", icon: "ri-wifi-line" }}
          />
          <button
            onClick={handleLocate}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
            style={{ background: userLocation ? "var(--color-success)" : "var(--color-warning)", color: "#fff" }}
          >
            <i className={`${userLocation ? "ri-map-pin-user-line" : "ri-map-pin-line"} text-sm`} />
            {userLocation ? "Location Set" : "Set My Location"}
          </button>
        </div>

        <div className="py-8">
          {/* Online now */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>Online Now</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#22c55e12", color: "var(--color-success)", border: "1px solid #22c55e25" }}>
                <OnlineOrb /> {onlineUsers.length} active
              </span>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "#a0b0a4" }} />
              </div>
            ) : onlineUsers.length === 0 ? (
              <div className="rounded-xl p-6 text-center" style={{ background: "#fff", border: "1px dashed #e0dbd0" }}>
                <i className="ri-wifi-off-line text-2xl mb-2 block" style={{ color: "#c0c8c2" }} />
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No one online right now</p>
                <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>Check back later — the community is most active in evenings.</p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {onlineUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => navigate(`/messages?user=${u.id}`)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition-all whitespace-nowrap"
                    style={{ background: "#fff", borderColor: "#e0dbd0" }}
                  >
                    <div className="relative">
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#f0ece4" }}>
                        {u.avatar_url ? (
                          <img src={u.avatar_url} alt={u.display_name} className="w-full h-full rounded-lg object-cover object-top" loading="lazy" />
                        ) : (
                          <i className="ri-user-line text-xs" style={{ color: "#a0b0a4" }} />
                        )}
                      </div>
                      <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ background: "var(--color-success)" }} />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{u.display_name}</p>
                      {u.is_typing ? (
                        <p className="text-[9px]" style={{ color: "var(--color-success)" }}>typing...</p>
                      ) : (
                        <p className="text-[9px]" style={{ color: "#a0b0a4" }}>Online now</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Nearby pulse */}
          <div>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>Community Pulse</h2>
              <div className="flex gap-1.5 p-1 rounded-xl" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
                {(["all", "event", "checkin", "post", "build"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={filter === f ? { background: "var(--color-success)", color: "#fff" } : { color: "#6b7c6e" }}
                  >
                    {f === "all" ? "All" : TYPE_META[f]?.label ?? f}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredPulse.map((pulse) => (
                <PulseCard key={pulse.id} pulse={pulse} />
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link to="/events" className="flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: "rgba(8,145,178,0.1)" }}>
                <i className="ri-calendar-event-line text-lg" style={{ color: "#0891b2" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Browse Events</p>
                <p className="text-[10px]" style={{ color: "#9aab9d" }}>Find meetups and workshops</p>
              </div>
            </Link>
            <Link to="/nearby-members" className="flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
                <i className="ri-user-location-line text-lg" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Find Builders</p>
                <p className="text-[10px]" style={{ color: "#9aab9d" }}>Connect with locals</p>
              </div>
            </Link>
            <Link to="/create-event" className="flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)" }}>
                <i className="ri-add-circle-line text-lg" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Host Something</p>
                <p className="text-[10px]" style={{ color: "#9aab9d" }}>Create a build day or meetup</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}