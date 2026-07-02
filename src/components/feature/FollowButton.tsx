import { useState } from "react";
import { useConnections } from "@/hooks/useConnections";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  targetUserId: string;
  showCount?: boolean;
  size?: "sm" | "md";
  onFollow?: () => void;
  onUnfollow?: () => void;
}

export default function FollowButton({ targetUserId, showCount, size = "sm", onFollow, onUnfollow }: Props) {
  const { user } = useAuth();
  const { isFollowing, followUser, unfollowUser } = useConnections(user?.id);
  const [loading, setLoading] = useState(false);

  const following = isFollowing(targetUserId);

  const handleFollow = async () => {
    setLoading(true);
    await followUser(targetUserId);
    setLoading(false);
    onFollow?.();
  };

  const handleUnfollow = async () => {
    setLoading(true);
    await unfollowUser(targetUserId);
    setLoading(false);
    onUnfollow?.();
  };

  const sizeClasses = size === "sm" ? "text-xs px-2.5 py-1.5" : "text-sm px-3 py-2";

  if (following) {
    return (
      <button
        onClick={handleUnfollow}
        disabled={loading}
        className={`flex items-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${sizeClasses}`}
        style={{ background: "rgba(34,197,94,0.08)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.2)" }}
      >
        <i className="ri-user-follow-line text-xs" />
        Following
        {showCount && <span className="text-[9px] opacity-60">(connected)</span>}
      </button>
    );
  }

  return (
    <button
      onClick={handleFollow}
      disabled={loading}
      className={`flex items-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${sizeClasses}`}
      style={{ background: "var(--color-learn)", color: "#fff" }}
    >
      <i className="ri-user-add-line text-xs" />
      {loading ? "..." : "Follow"}
    </button>
  );
}