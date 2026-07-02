import { useState } from "react";
import { useBlocks } from "@/hooks/useBlocks";

interface BlockButtonProps {
  targetUserId: string;
  variant?: "icon" | "text" | "icon-text";
  size?: "sm" | "md";
}

export default function BlockButton({ targetUserId, variant = "icon-text", size = "sm" }: BlockButtonProps) {
  const { isBlocked, blockUser, unblockUser } = useBlocks();
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const checkStatus = async () => {
    if (blocked === null) {
      const status = await isBlocked(targetUserId);
      setBlocked(status);
    }
  };

  const handleClick = async () => {
    await checkStatus();
    if (!blocked) {
      setConfirming(true);
    } else {
      setBusy(true);
      const success = await unblockUser(targetUserId);
      if (success) setBlocked(false);
      setBusy(false);
    }
  };

  const confirmBlock = async () => {
    setBusy(true);
    const success = await blockUser(targetUserId);
    if (success) setBlocked(true);
    setConfirming(false);
    setBusy(false);
  };

  const isSm = size === "sm";

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className={`${isSm ? "text-[10px]" : "text-xs"}`} style={{ color: "var(--color-danger)" }}>Block this user?</span>
        <button
          onClick={confirmBlock}
          disabled={busy}
          className={`font-bold rounded-lg cursor-pointer whitespace-nowrap ${isSm ? "text-[9px] px-2 py-1" : "text-xs px-3 py-1.5"}`}
          style={{ background: "var(--color-danger)", color: "#fff" }}
        >
          {busy ? "..." : "Block"}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className={`font-bold rounded-lg cursor-pointer whitespace-nowrap ${isSm ? "text-[9px] px-2 py-1" : "text-xs px-3 py-1.5"}`}
          style={{ background: "#f3f4f6", color: "#6b7280" }}
        >
          Cancel
        </button>
      </div>
    );
  }

  const baseClasses = `inline-flex items-center gap-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${isSm ? "text-[10px] px-2 py-1" : "text-xs px-3 py-1.5"}`;

  if (blocked) {
    return (
      <button
        onClick={handleClick}
        disabled={busy}
        className={baseClasses}
        style={{ background: "#fee2e2", color: "var(--color-danger)" }}
      >
        <i className="ri-user-unfollow-line" />
        {variant !== "icon" && "Blocked"}
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={busy}
      className={baseClasses}
      style={{ background: "#f3f4f6", color: "#6b7280" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#fee2e2"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#f3f4f6"; (e.currentTarget as HTMLElement).style.color = "#6b7280"; }}
    >
      <i className="ri-user-forbid-line" />
      {variant !== "icon" && "Block"}
    </button>
  );
}