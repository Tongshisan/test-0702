import { useMessageRequests } from "@/hooks/useMessageRequests";
import { useAuth } from "@/contexts/AuthContext";
import { useBlocks } from "@/hooks/useBlocks";
import { Link } from "react-router-dom";

export default function MessageRequestInbox() {
  const { user } = useAuth();
  const { requests, loading, acceptRequest, rejectRequest } = useMessageRequests();
  const { blockUser } = useBlocks();
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  if (!pendingCount && !loading) return null;

  return (
    <div className="rounded-2xl border border-[#e0dbd0] bg-white overflow-hidden mb-4">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[#f0ece4]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(232,160,32,0.1)" }}>
          <i className="ri-mail-open-line text-sm" style={{ color: "#e8a020" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Message Requests</p>
          <p className="text-[10px]" style={{ color: "#6b7c6e" }}>{pendingCount} pending</p>
        </div>
      </div>

      <div className="flex flex-col">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "#e8a020" }} />
          </div>
        ) : requests.filter((r) => r.status === "pending").length === 0 ? (
          <div className="px-5 py-6 text-center">
            <p className="text-xs" style={{ color: "#9aab9d" }}>No pending requests</p>
          </div>
        ) : (
          requests
            .filter((r) => r.status === "pending")
            .map((req) => (
              <div key={req.id} className="flex items-start gap-3 px-5 py-4 border-b border-[#f0ece4] last:border-b-0">
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                  {req.sender_profile?.avatar_url ? (
                    <img src={req.sender_profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                  ) : (
                    (req.sender_profile?.display_name ?? "?").charAt(0).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold truncate" style={{ color: "#1c2b1e" }}>
                      {req.sender_profile?.display_name ?? "Unknown user"}
                    </p>
                    <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                      {new Date(req.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                  <p className="text-xs mt-1 line-clamp-2" style={{ color: "#6b7c6e" }}>
                    &ldquo;{req.content_preview}&rdquo;
                  </p>
                  <div className="flex items-center gap-2 mt-3">
                    <button
                      onClick={() => acceptRequest(req.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-learn)" }}
                    >
                      <i className="ri-check-line text-xs" />
                      Accept
                    </button>
                    <button
                      onClick={() => rejectRequest(req.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                    >
                      <i className="ri-close-line text-xs" />
                      Reject
                    </button>
                    <button
                      onClick={() => blockUser(req.sender_id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "rgba(220,38,38,0.08)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.15)" }}
                    >
                      <i className="ri-user-forbid-line text-xs" />
                      Block
                    </button>
                    <Link
                      to={`/community?user=${req.sender_id}`}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                    >
                      <i className="ri-user-line text-xs" />
                      Profile
                    </Link>
                  </div>
                </div>
              </div>
            ))
        )}
      </div>
    </div>
  );
}