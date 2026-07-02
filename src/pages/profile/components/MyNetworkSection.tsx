import { useConnections } from "@/hooks/useConnections";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";

export default function MyNetworkSection() {
  const { user } = useAuth();
  const { followers, following, pendingRequests, loading, acceptConnection, rejectConnection } = useConnections(user?.id);

  const totalConnections = followers.length + following.length;

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-5 h-5 rounded-full animate-pulse" style={{ background: "var(--color-border)" }} />
          <div className="h-4 w-24 rounded animate-pulse" style={{ background: "var(--color-border)" }} />
        </div>
        <div className="flex gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="w-10 h-10 rounded-full animate-pulse" style={{ background: "var(--color-border)" }} />
          ))}
        </div>
      </div>
    );
  }

  if (totalConnections === 0 && pendingRequests.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(56,189,248,0.1)" }}>
            <i className="ri-group-line text-sm" style={{ color: "#38bdf8" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>My Network</p>
            <p className="text-[10px]" style={{ color: "#6b7c6e" }}>Connect with other members</p>
          </div>
        </div>
        <div className="text-center py-4">
          <i className="ri-user-add-line text-2xl mb-2" style={{ color: "#d0cbc0" }} />
          <p className="text-xs" style={{ color: "#9aab9d" }}>No connections yet</p>
          <Link
            to="/nearby-members"
            className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-map-pin-user-line text-xs" />
            Find Members
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(56,189,248,0.1)" }}>
          <i className="ri-group-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>My Network</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {followers.length} follower{followers.length !== 1 ? "s" : ""} · {following.length} following
          </p>
        </div>
        {pendingRequests.length > 0 && (
          <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
            {pendingRequests.length} pending
          </span>
        )}
      </div>

      {/* Pending requests */}
      {pendingRequests.length > 0 && (
        <div className="px-5 py-3 border-b border-[var(--color-surface-border)]">
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-warning)" }}>Pending Requests</p>
          <div className="flex flex-col gap-2">
            {pendingRequests.map((req) => (
              <div key={req.id} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold" style={{ background: "var(--color-surface)", color: "var(--color-ink-muted)" }}>
                  {req.profile?.avatar_url ? (
                    <img src={req.profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                  ) : (
                    (req.profile?.display_name ?? "?").charAt(0).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: "#1c2b1e" }}>
                    {req.profile?.display_name ?? "Unknown user"}
                  </p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Wants to connect</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => acceptConnection(req.id)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-learn)" }}
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => rejectConnection(req.id)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Build Buddies */}
      {following.filter((c) => c.connection_type === "build_buddy").length > 0 && (
        <div className="px-5 py-3 border-b border-[var(--color-surface-border)]">
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-muted)" }}>Build Buddies</p>
          <div className="flex flex-wrap gap-2">
            {following
              .filter((c) => c.connection_type === "build_buddy")
              .slice(0, 5)
              .map((c) => (
                <Link
                  key={c.id}
                  to={`/community?user=${c.following_id}`}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer"
                  style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}
                >
                  <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[8px] font-bold" style={{ background: "#e0dbd0", color: "#6b7c6e" }}>
                    {c.profile?.avatar_url ? (
                      <img src={c.profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      (c.profile?.display_name ?? "?").charAt(0).toUpperCase()
                    )}
                  </div>
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>{c.profile?.display_name ?? "Member"}</span>
                </Link>
              ))}
            {following.filter((c) => c.connection_type === "build_buddy").length > 5 && (
              <span className="text-[10px] px-2 py-1.5" style={{ color: "#9aab9d" }}>
                +{following.filter((c) => c.connection_type === "build_buddy").length - 5} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Following avatars */}
      {following.length > 0 && (
        <div className="px-5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-muted)" }}>Following</p>
          <div className="flex items-center gap-2">
            {following.slice(0, 8).map((c) => (
              <Link
                key={c.id}
                to={`/community?user=${c.following_id}`}
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold cursor-pointer"
                style={{ background: "var(--color-surface)", color: "var(--color-ink-muted)" }}
                title={c.profile?.display_name ?? "Member"}
              >
                {c.profile?.avatar_url ? (
                  <img src={c.profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
                ) : (
                  (c.profile?.display_name ?? "?").charAt(0).toUpperCase()
                )}
              </Link>
            ))}
            {following.length > 8 && (
              <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                +{following.length - 8}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}