import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0,O,I,1
  let code = "WATT-";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export interface ReferralState {
  code: string | null;
  shareUrl: string | null;
  copied: boolean;
  copy: () => Promise<void>;
  share: () => Promise<void>;
}

export function useReferral(): ReferralState {
  const { user, profile } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("referral_code")
        .eq("id", user.id)
        .maybeSingle();

      if (data?.referral_code) {
        setCode(data.referral_code);
      } else {
        // Generate and save
        const newCode = generateCode();
        await supabase.from("profiles").update({ referral_code: newCode }).eq("id", user.id);
        setCode(newCode);
      }
    };
    load();
  }, [user]);

  const shareUrl = code ? `${window.location.origin}/signup?ref=${code}` : null;

  const copy = useCallback(async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, [shareUrl]);

  const share = useCallback(async () => {
    if (!shareUrl) return;
    const text = `Join me on DIY Off-Grid Advisor — the best platform for van life electrical systems. Sign up free and start sizing your system: ${shareUrl}`;
    if (navigator.share) {
      await navigator.share({ title: "DIY Off-Grid Advisor", text, url: shareUrl });
    } else {
      await copy();
    }
  }, [shareUrl, copy]);

  return { code, shareUrl, copied, copy, share };
}
