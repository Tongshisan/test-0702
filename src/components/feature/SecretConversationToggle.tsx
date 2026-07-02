import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { generateKeyPair, deriveSharedSecret, encryptMessage, decryptMessage, storePrivateKey, getPrivateKey } from "@/lib/e2ee";

interface SecretConversationToggleProps {
  recipientId: string;
  isActive: boolean;
  onToggle: (active: boolean) => void;
}

export default function SecretConversationToggle({ recipientId, isActive, onToggle }: SecretConversationToggleProps) {
  const { user, session } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasKeys, setHasKeys] = useState(false);

  useEffect(() => {
    if (!user) return;
    checkKeys();
  }, [user]);

  const checkKeys = async () => {
    if (!user) return;

    const privateKey = await getPrivateKey(user.id);
    const { data: publicKeyData } = await supabase
      .from("e2ee_keys")
      .select("public_key")
      .eq("user_id", user.id)
      .maybeSingle();

    setHasKeys(!!privateKey && !!publicKeyData?.public_key);
  };

  const enableE2EE = async () => {
    if (!user || !session) {
      setError("Not authenticated");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Generate key pair
      const { publicKey, privateKey } = await generateKeyPair();

      // Store private key in IndexedDB
      await storePrivateKey(user.id, privateKey);

      // Register public key with server
      const res = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/e2ee-key-exchange`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ action: "register", public_key: publicKey }),
        }
      );

      if (!res.ok) {
        setError("Failed to register encryption keys");
        return;
      }

      // Check if recipient has keys
      const recipientRes = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/e2ee-key-exchange`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ action: "get_public_key", recipient_id: recipientId }),
        }
      );

      const recipientData = await recipientRes.json();
      if (!recipientData.public_key) {
        setError("Other user hasn't enabled secret conversations yet. They need to enable it first.");
        return;
      }

      setHasKeys(true);
      onToggle(true);
    } catch {
      setError("Failed to enable secret conversation");
    } finally {
      setLoading(false);
    }
  };

  const disableE2EE = () => {
    onToggle(false);
  };

  return (
    <div className="flex items-center gap-2">
      {error && (
        <span className="text-[10px] text-[var(--color-danger)] mr-1">{error}</span>
      )}
      <button
        onClick={isActive ? disableE2EE : enableE2EE}
        disabled={loading}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
        style={
          isActive
            ? { background: "#dcfce7", color: "#166534", border: "1px solid #bbf7d0" }
            : { background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }
        }
        title={isActive ? "Messages are end-to-end encrypted" : "Enable end-to-end encryption"}
      >
        {loading ? (
          <i className="ri-loader-4-line animate-spin" />
        ) : (
          <i className={isActive ? "ri-lock-line" : "ri-lock-unlock-line"} />
        )}
        {isActive ? "Secret" : "Secret Mode"}
      </button>
    </div>
  );
}

// Helper to encrypt a message for sending
export async function encryptChatMessage(
  senderId: string,
  recipientId: string,
  plaintext: string
): Promise<{ ciphertext: string; iv: string } | null> {
  try {
    const privateKey = await getPrivateKey(senderId);
    if (!privateKey) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const res = await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/e2ee-key-exchange`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "get_public_key", recipient_id: recipientId }),
      }
    );

    const { public_key } = await res.json();
    if (!public_key) return null;

    const sharedSecret = await deriveSharedSecret(privateKey, public_key);
    return encryptMessage(sharedSecret, plaintext);
  } catch {
    return null;
  }
}

// Helper to decrypt a received message
export async function decryptChatMessage(
  recipientId: string,
  senderId: string,
  ciphertext: string,
  iv: string
): Promise<string | null> {
  try {
    const privateKey = await getPrivateKey(recipientId);
    if (!privateKey) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const res = await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/e2ee-key-exchange`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "get_public_key", recipient_id: senderId }),
      }
    );

    const { public_key } = await res.json();
    if (!public_key) return null;

    const sharedSecret = await deriveSharedSecret(privateKey, public_key);
    return decryptMessage(sharedSecret, ciphertext, iv);
  } catch {
    return null;
  }
}