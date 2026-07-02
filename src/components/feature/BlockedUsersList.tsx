import { useBlocks } from "@/hooks/useBlocks";

export default function BlockedUsersList() {
  const { blockedUsers, loading, unblockUser } = useBlocks();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(26,92,58,0.3)", borderTopColor: "#1a5c3a" }} />
      </div>
    );
  }

  if (blockedUsers.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "#f0fdf4" }}>
          <i className="ri-shield-check-line text-xl" style={{ color: "var(--color-success)" }} />
        </div>
        <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>No blocked users</p>
        <p className="text-xs mt-1" style={{ color: "#9aab9d" }}>Your block list is empty. Good vibes only.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {blockedUsers.map((user) => (
        <div
          key={user.id}
          className="flex items-center gap-3 p-3 rounded-xl border"
          style={{ background: "#fff", borderColor: "#e0dbd0" }}
        >
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 overflow-hidden"
            style={{ background: "#f0ece4" }}
          >
            {user.profile?.avatar_url ? (
              <img src={user.profile.avatar_url} alt="" className="w-full h-full object-cover" loading="lazy" />
            ) : (
              <i className="ri-user-line text-sm" style={{ color: "#a0b0a4" }} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: "#1c2b1e" }}>
              {user.profile?.display_name ?? "Unknown User"}
            </p>
            {user.reason && (
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>{user.reason}</p>
            )}
          </div>
          <button
            onClick={() => unblockUser(user.id)}
            className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap"
            style={{ background: "#fee2e2", color: "var(--color-danger)" }}
          >
            Unblock
          </button>
        </div>
      ))}
    </div>
  );
}