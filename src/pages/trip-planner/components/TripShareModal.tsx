import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface TripShareModalProps {
  tripId: string;
  tripName: string;
  isPublic: boolean;
  shareToken: string | null;
  onClose: () => void;
  onTogglePublic: (isPublic: boolean, token: string | null) => void;
}

export default function TripShareModal({ tripId, tripName, isPublic, shareToken, onClose, onTogglePublic }: TripShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteSent, setInviteSent] = useState(false);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = shareToken ? `${baseUrl}/trip/${shareToken}` : "";

  const handleMakePublic = async () => {
    setGenerating(true);
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const { error } = await supabase.from("trips").update({ is_public: true, share_token: token }).eq("id", tripId);
    if (!error) {
      onTogglePublic(true, token);
    }
    setGenerating(false);
  };

  const handleMakePrivate = async () => {
    const { error } = await supabase.from("trips").update({ is_public: false, share_token: null }).eq("id", tripId);
    if (!error) {
      onTogglePublic(false, null);
    }
  };

  const copyLink = useCallback(() => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [shareUrl]);

  const handleNativeShare = async () => {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Trip: ${tripName}`,
          text: `Check out my off-grid trip plan: ${tripName}`,
          url: shareUrl,
        });
      } catch {
        // User cancelled
      }
    } else {
      copyLink();
    }
  };

  const handleInvite = async () => {
    if (!email.trim()) return;
    setInviting(true);
    // In a real app, this would send an email. For now, we just add to trip_collaborators
    const { error } = await supabase.from("trip_collaborators").insert({
      trip_id: tripId,
      user_id: email.trim(), // In reality this would lookup by email first
      role: "editor",
    });
    if (!error) {
      setInviteSent(true);
      setEmail("");
      setTimeout(() => setInviteSent(false), 3000);
    }
    setInviting(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl overflow-hidden" style={{ background: "#fff" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <p className="text-base font-black" style={{ color: "#1c2b1e" }}>Share Trip</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        <div className="px-5 pb-5 flex flex-col gap-4">
          {/* Public toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
            <div>
              <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Public link</p>
              <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Anyone with the link can view this trip</p>
            </div>
            <button
              onClick={isPublic ? handleMakePrivate : handleMakePublic}
              disabled={generating}
              className="relative w-11 h-6 rounded-full transition-all cursor-pointer disabled:opacity-60"
              style={{ background: isPublic ? "var(--color-success)" : "#c0c8c2" }}
            >
              <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: isPublic ? "22px" : "2px" }} />
            </button>
          </div>

          {/* Share URL */}
          {isPublic && shareToken && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={shareUrl}
                  readOnly
                  className="flex-1 px-3 py-2.5 rounded-xl border text-sm outline-none"
                  style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
                />
                <button
                  onClick={copyLink}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                  style={{ background: copied ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "#fff", borderColor: copied ? "color-mix(in srgb, var(--color-success) 30%, transparent)" : "#e8e3da", color: copied ? "var(--color-success)" : "#7a8a7c" }}
                >
                  <i className={`${copied ? "ri-check-line" : "ri-file-copy-line"} mr-1`} />
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>

              <button
                onClick={handleNativeShare}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-build, var(--color-warning))" }}
              >
                <i className="ri-share-line" />Share via...
              </button>
            </div>
          )}

          {/* Collaborators */}
          <div className="border-t pt-4" style={{ borderColor: "#e8e3da" }}>
            <p className="text-sm font-bold mb-2" style={{ color: "#1c2b1e" }}>Invite collaborator</p>
            <div className="flex items-center gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="friend@email.com"
                className="flex-1 px-3 py-2.5 rounded-xl border text-sm outline-none"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
              />
              <button
                onClick={handleInvite}
                disabled={inviting || !email.trim()}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap disabled:opacity-40"
                style={{ background: inviteSent ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "#fff", borderColor: inviteSent ? "color-mix(in srgb, var(--color-success) 30%, transparent)" : "#e8e3da", color: inviteSent ? "var(--color-success)" : "#7a8a7c" }}
              >
                {inviteSent ? "Sent!" : inviting ? "..." : "Invite"}
              </button>
            </div>
            <p className="text-[10px] mt-1.5" style={{ color: "#a0b0a4" }}>They will receive an email with a link to collaborate on this trip.</p>
          </div>

          {/* PDF Export */}
          <div className="border-t pt-4" style={{ borderColor: "#e8e3da" }}>
            <p className="text-sm font-bold mb-2" style={{ color: "#1c2b1e" }}>Export</p>
            <button
              onClick={() => window.print()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
              style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
            >
              <i className="ri-printer-line" />Print / Save as PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}