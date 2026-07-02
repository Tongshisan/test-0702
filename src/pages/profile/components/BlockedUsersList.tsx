import { useBlocks } from "@/hooks/useBlocks";
import { useAuth } from "@/contexts/AuthContext";

export default function BlockedUsersList() {
  const { user } = useAuth();
  const { blockedUsers, loading, unblockUser } = useBlocks(user?.id);

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(220,38,38,0.08)" }}>
          <i className="ri-user-forbid-line text-sm" style={{ color: "var(--color-danger)" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Blocked Users</p>
          <p className="text-[10px]" style={{ color: "#6b7c6e" }}>{blockedUsers.length} blocked</p>
        </div>
      </div>

      <div className="flex flex-col">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-danger)" }} />
          </div>
        ) : blockedUsers.length === 0 ? (
          <div className="px-5 py-6 text-center">
            <i className="ri-user-smile-line text-2xl mb-2" style={{ color: "#d0cbc0" }} />
            <p className="text-xs" style={{ color: "#9aab9d" }}>You haven&apos;t blocked anyone</p>
            <p className="text-[10px] mt-1" style={{ color: "#d0cbc0" }}>Blocked users can&apos;t message you or see your profile</p>
          </div>
        ) : (
          blockedUsers.map((b) => (
            <div key={b.id} className="flex items-center gap-3 px-5 py-3 border-b border-[var(--color-surface-border)] last:border-b-0">
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                {b.profile?.avatar_url ? (
                  <img src={b.profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                ) : (
                  (b.profile?.display_name ?? "?").charAt(0).toUpperCase()
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate" style={{ color: "#1c2b1e" }}>
                  {b.profile?.display_name ?? "Unknown user"}
                </p>
                {b.reason && <p className="text-[10px]" style={{ color: "#9aab9d" }}>{b.reason}</p>}
              </div>
              <button
                onClick={() => unblockUser(b.blocked_id)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                Unblock
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}