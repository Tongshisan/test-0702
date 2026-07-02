import { useState } from "react";
import { useMessageRequests } from "@/hooks/useMessageRequests";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  receiverId: string;
  receiverName: string;
  isOpen: boolean;
  onClose: () => void;
  onSent?: () => void;
}

export default function MessageRequestModal({ receiverId, receiverName, isOpen, onClose, onSent }: Props) {
  const { user } = useAuth();
  const { sendRequest } = useMessageRequests(user?.id);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (!isOpen) return null;

  const handleSend = async () => {
    if (!message.trim()) return;
    setSending(true);
    const { error } = await sendRequest(receiverId, message.trim());
    setSending(false);
    if (!error) {
      setSent(true);
      onSent?.();
      setTimeout(() => {
        setSent(false);
        setMessage("");
        onClose();
      }, 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
      <div className="w-full max-w-md rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(56,189,248,0.1)" }}>
            <i className="ri-mail-send-line text-[var(--color-info)]" />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Message Request</p>
            <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>Send a request to message {receiverName}</p>
          </div>
        </div>

        {sent ? (
          <div className="flex items-center gap-2 px-3 py-3 rounded-xl" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-check-line text-[var(--color-success)]" />
            <p className="text-sm font-semibold" style={{ color: "#16a34a" }}>Request sent! They&apos;ll be notified.</p>
          </div>
        ) : (
          <>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Hi ${receiverName}, I'd like to ask about...`}
              maxLength={500}
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl text-sm resize-none focus:outline-none"
              style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
            />
            <p className="text-[10px] mt-1 text-right" style={{ color: "#9aab9d" }}>{message.length}/500</p>

            <div className="flex items-start gap-2 mt-3 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
              <i className="ri-information-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#9aab9d" }} />
              <p className="text-[10px]" style={{ color: "#6b7c6e" }}>
                {receiverName} will see this preview before deciding to accept. Be respectful and relevant to off-grid builds.
              </p>
            </div>

            <div className="flex gap-3 mt-4">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSend}
                disabled={sending || !message.trim()}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                {sending ? "Sending..." : "Send Request"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}