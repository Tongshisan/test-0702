import { useState } from "react";
import { useMessageRequests } from "@/hooks/useMessageRequests";

interface MessageRequestGateProps {
  targetUserId: string;
  targetUserName: string;
  onMessageSent?: () => void;
  children: React.ReactNode;
}

export default function MessageRequestGate({ targetUserId, targetUserName, onMessageSent, children }: MessageRequestGateProps) {
  const { canMessageUser, sendRequest } = useMessageRequests();
  const [checking, setChecking] = useState(false);
  const [canMessage, setCanMessage] = useState<boolean | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestContent, setRequestContent] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleClick = async () => {
    if (canMessage === null) {
      setChecking(true);
      const allowed = await canMessageUser(targetUserId);
      setCanMessage(allowed);
      setChecking(false);
      if (!allowed) {
        setShowRequestForm(true);
      }
    } else if (canMessage) {
      onMessageSent?.();
    } else {
      setShowRequestForm(true);
    }
  };

  const handleSendRequest = async () => {
    if (!requestContent.trim()) return;
    setSending(true);
    const success = await sendRequest(targetUserId, requestContent);
    setSending(false);
    if (success) {
      setSent(true);
      setTimeout(() => {
        setShowRequestForm(false);
        setSent(false);
        setRequestContent("");
      }, 2000);
    }
  };

  if (showRequestForm) {
    return (
      <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        {sent ? (
          <div className="text-center py-4">
            <i className="ri-check-line text-2xl mb-2" style={{ color: "#16a34a" }} />
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Request sent!</p>
            <p className="text-xs mt-1" style={{ color: "#9aab9d" }}>You can message {targetUserName} once they accept.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-mail-send-line text-sm" style={{ color: "#2563eb" }} />
              <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Message request to {targetUserName}</p>
            </div>
            <p className="text-xs mb-3" style={{ color: "#6b7c6e" }}>
              {targetUserName} only accepts messages from connections. Send a request with a brief intro.
            </p>
            <textarea
              value={requestContent}
              onChange={(e) => setRequestContent(e.target.value.slice(0, 200))}
              placeholder={`Hi ${targetUserName}, I'd like to ask about...`}
              className="w-full p-3 rounded-lg border text-xs resize-none"
              style={{ borderColor: "#e0dbd0", background: "#faf8f4", minHeight: 80 }}
              maxLength={200}
            />
            <div className="flex items-center justify-between mt-3">
              <span className="text-[10px]" style={{ color: "#a0b0a4" }}>{requestContent.length}/200</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowRequestForm(false)}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
                  style={{ background: "#f3f4f6", color: "#6b7280" }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendRequest}
                  disabled={!requestContent.trim() || sending}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap text-white"
                  style={{ background: "#2563eb", opacity: !requestContent.trim() || sending ? 0.5 : 1 }}
                >
                  {sending ? "Sending..." : "Send Request"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div onClick={handleClick} className="cursor-pointer">
      {checking ? (
        <div className="flex items-center justify-center py-2">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(26,92,58,0.3)", borderTopColor: "#1a5c3a" }} />
        </div>
      ) : (
        children
      )}
    </div>
  );
}