import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { useEventCheckIn, type CheckInRecord } from "@/hooks/useEventCheckIn";

// ─── Types ───────────────────────────────────────────────────────────────────
interface CommunityEvent {
  id: string;
  title: string;
  description: string | null;
  location_name: string;
  lat: number | null;
  lng: number | null;
  start_date: string;
  end_date: string | null;
  max_capacity: number | null;
  rsvp_count: number | null;
  event_type: string;
  photo_url: string | null;
}

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function timeUntil(d: string): string {
  const diff = new Date(d).getTime() - Date.now();
  if (diff < 0) return "Started";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  if (days > 0) return `${days} day${days !== 1 ? "s" : ""}`;
  return `${hours} hour${hours !== 1 ? "s" : ""}`;
}

// ─── QR Code Display ─────────────────────────────────────────────────────────
function QRCodeDisplay({ eventId, eventName }: { eventId: string; eventName: string }) {
  const qrUrl = `${window.location.origin}/event-check-in?event=${eventId}`;
  return (
    <div className="flex flex-col items-center gap-4 p-6 rounded-2xl border" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Event Check-In QR</p>
      <p className="text-xs text-center max-w-xs" style={{ color: "#7a8a7c" }}>Scan this QR code to check in to &quot;{eventName}&quot;</p>
      <div className="p-4 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
        {/* Simple visual QR representation using a grid pattern */}
        <div className="w-48 h-48 grid grid-cols-12 gap-px" style={{ background: "#1c2b1e" }}>
          {Array.from({ length: 144 }).map((_, i) => {
            const isCorner = (i < 36 && (i % 12 < 4 || i % 12 > 7)) || (i > 107 && (i % 12 < 4 || i % 12 > 7)) || (i % 12 === 0 || i % 12 === 11 || Math.floor(i / 12) === 0 || Math.floor(i / 12) === 11);
            const isData = Math.random() > 0.5;
            return (
              <div
                key={i}
                className="w-full h-full"
                style={{ background: isCorner || isData ? "#1c2b1e" : "#fff" }}
              />
            );
          })}
        </div>
      </div>
      <p className="text-[10px] font-mono break-all max-w-xs text-center" style={{ color: "#a0b0a4" }}>{qrUrl}</p>
      <button
        onClick={() => navigator.clipboard.writeText(qrUrl)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
        style={{ background: "#f5f2ec", border: "1px solid #e8e3da", color: "#7a8a7c" }}
      >
        <i className="ri-clipboard-line text-xs" />Copy Link
      </button>
    </div>
  );
}

// ─── Check-in List ───────────────────────────────────────────────────────────
function CheckInList({ checkIns }: { checkIns: CheckInRecord[] }) {
  return (
    <div className="flex flex-col gap-2">
      {checkIns.length === 0 ? (
        <p className="text-xs text-center py-4" style={{ color: "#9a9a8a" }}>No one has checked in yet</p>
      ) : (
        checkIns.map((c) => (
          <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "#22c55e12" }}>
              <i className="ri-check-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{c.display_name}</p>
              <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                Checked in {new Date(c.checked_in_at).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}
              </p>
            </div>
            {c.notes && (
              <span className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "#f0ece4", color: "#7a8a7c" }}>{c.notes}</span>
            )}
          </div>
        ))
      )}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function EventCheckInPage() {
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get("event");

  const [event, setEvent] = useState<CommunityEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [showQR, setShowQR] = useState(false);
  const [checkInNotes, setCheckInNotes] = useState("");
  const [justCheckedIn, setJustCheckedIn] = useState(false);

  const { checkIns, myCheckIn, loading: checkInLoading, checkIn } = useEventCheckIn(eventId);

  useEffect(() => {
    if (!eventId) { setLoading(false); return; }
    supabase.from("community_events").select("*").eq("id", eventId).maybeSingle().then(({ data, error }) => {
      if (!error && data) setEvent(data as CommunityEvent);
      setLoading(false);
    });
  }, [eventId]);

  const handleCheckIn = async () => {
    if (!user || !eventId) return;
    const displayName = profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous";
    await checkIn(user.id, displayName, checkInNotes || undefined);
    setJustCheckedIn(true);
    setTimeout(() => setJustCheckedIn(false), 3000);
  };

  const isEventActive = event ? new Date(event.start_date).getTime() - Date.now() < 86400000 : false;
  const isEventPast = event ? new Date(event.end_date ?? event.start_date).getTime() < Date.now() : false;

  return (
    <PageShell
      seoTitle="Event Check-In — Off-Grid Builder Meetups | DIY Off-Grid Advisor"
      seoDescription="Check in to off-grid builder events, meetups, and workshops. QR code check-in for easy attendance tracking."
      seoKeywords="off-grid event check in, builder meetup, van life event, solar workshop"
      canonical="/event-check-in"
    >
      <div className="max-w-lg mx-auto">
        {!eventId ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <i className="ri-qr-code-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No event specified</p>
            <p className="text-xs mb-4" style={{ color: "#9a9a8a" }}>Scan a QR code or use an event link to check in.</p>
            <Link to="/community-hub?tab=events" className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}>
              Browse Events
            </Link>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <i className="ri-loader-4-line text-3xl animate-spin mb-3" style={{ color: "#a0b0a4" }} />
            <p className="text-sm" style={{ color: "#7a8a7c" }}>Loading event...</p>
          </div>
        ) : !event ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <i className="ri-error-warning-line text-3xl mb-3" style={{ color: "#f43f5e" }} />
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Event not found</p>
            <p className="text-xs" style={{ color: "#9a9a8a" }}>This event may have been removed or the link is invalid.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Event card */}
            <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              {event.photo_url && (
                <div className="h-40 overflow-hidden">
                  <img src={event.photo_url} alt={event.title} className="w-full h-full object-cover object-top" loading="lazy" />
                </div>
              )}
              <div className="p-5">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "#f9731612", color: "var(--color-warning)", border: "1px solid #f9731625" }}>
                    {event.event_type}
                  </span>
                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: isEventPast ? "#94a3b812" : isEventActive ? "#22c55e12" : "#eab30812", color: isEventPast ? "#94a3b8" : isEventActive ? "var(--color-success)" : "var(--color-warning-alt)", border: `1px solid ${isEventPast ? "#94a3b825" : isEventActive ? "#22c55e25" : "#eab30825"}` }}>
                    {isEventPast ? "Ended" : isEventActive ? "Happening now" : `${timeUntil(event.start_date)} away`}
                  </span>
                </div>
                <h1 className="text-lg font-black mb-1" style={{ color: "var(--color-ink)" }}>{event.title}</h1>
                <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>{event.description}</p>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <i className="ri-map-pin-line text-xs" style={{ color: "#a0b0a4" }} />
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{event.location_name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <i className="ri-calendar-line text-xs" style={{ color: "#a0b0a4" }} />
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{formatDate(event.start_date)}</span>
                  </div>
                  {event.max_capacity && (
                    <div className="flex items-center gap-2">
                      <i className="ri-group-line text-xs" style={{ color: "#a0b0a4" }} />
                      <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                        {event.rsvp_count ?? 0} / {event.max_capacity} attending
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Check-in section */}
            {!user ? (
              <div className="rounded-xl p-5 border text-center" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <i className="ri-login-box-line text-2xl mb-2 block" style={{ color: "#c0c8c2" }} />
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to check in</p>
                <p className="text-xs mb-3" style={{ color: "#9a9a8a" }}>You need an account to check in to events.</p>
                <Link to="/auth" className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}>
                  Sign In
                </Link>
              </div>
            ) : myCheckIn ? (
              <div className="rounded-xl p-5 border text-center" style={{ background: "#22c55e08", border: "1px solid #22c55e25" }}>
                <div className="w-12 h-12 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "#22c55e12" }}>
                  <i className="ri-check-double-line text-xl" style={{ color: "var(--color-success)" }} />
                </div>
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-success)" }}>You&apos;re checked in!</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Checked in at {new Date(myCheckIn.checked_in_at).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
            ) : isEventPast ? (
              <div className="rounded-xl p-5 border text-center" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>This event has ended</p>
                <p className="text-xs" style={{ color: "#9a9a8a" }}>Check-in is no longer available.</p>
              </div>
            ) : (
              <div className="rounded-xl p-5 border" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>Check In</p>
                <textarea
                  value={checkInNotes}
                  onChange={(e) => setCheckInNotes(e.target.value)}
                  placeholder="Optional note (e.g. 'Running 15 min late')"
                  maxLength={200}
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none mb-3"
                  style={{ background: "#f8f6f1", borderColor: "#e8e3da", color: "#1c2b1e", minHeight: 60 }}
                />
                <button
                  onClick={handleCheckIn}
                  disabled={checkInLoading}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  style={{ background: "var(--color-success)" }}
                >
                  {checkInLoading ? (
                    <><i className="ri-loader-4-line animate-spin" />Checking in...</>
                  ) : (
                    <><i className="ri-check-line" />Check In Now</>
                  )}
                </button>
                {justCheckedIn && (
                  <p className="text-xs text-center mt-2" style={{ color: "var(--color-success)" }}>Checked in successfully!</p>
                )}
              </div>
            )}

            {/* QR Code toggle */}
            {user && (
              <button
                onClick={() => setShowQR(!showQR)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#f5f2ec", border: "1px solid #e8e3da", color: "#7a8a7c" }}
              >
                <i className={`ri-${showQR ? "close" : "qr-code"}-line text-xs`} />
                {showQR ? "Hide QR Code" : "Show Check-In QR"}
              </button>
            )}
            {showQR && event && <QRCodeDisplay eventId={event.id} eventName={event.title} />}

            {/* Attendance list */}
            <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Who&apos;s Here</p>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
                  {checkIns.length} checked in
                </span>
              </div>
              <CheckInList checkIns={checkIns} />
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}