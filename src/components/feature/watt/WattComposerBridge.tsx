import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { safeParseJson } from "@/lib/safeStorage";

interface ComposerPrefill {
  type?: string;
  title?: string;
  body?: string;
  tags?: string[];
}

const PREFILL_KEY = "watt_composer_prefill";

/** Store a composer prefill from Watt and navigate to community hub */
export function draftCommunityPost(navigate: ReturnType<typeof useNavigate>, prefill: ComposerPrefill) {
  try {
    localStorage.setItem(PREFILL_KEY, JSON.stringify({ ...prefill, timestamp: Date.now() }));
  } catch { /* ignore */ }
  navigate(`/community-hub?modal=create&type=${prefill.type ?? "build_update"}`);
}

/** Hook: reads and consumes any pending Watt composer prefill */
export function useWattComposerPrefill(): ComposerPrefill | null {
  const [prefill, setPrefill] = useState<ComposerPrefill | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFILL_KEY);
      if (!raw) return;
      const parsed = safeParseJson(raw, null) as (ComposerPrefill & { timestamp: number }) | null;
      if (!parsed) return;
      const age = Date.now() - (parsed.timestamp ?? 0);
      if (age > 5 * 60 * 1000) {
        localStorage.removeItem(PREFILL_KEY);
        return;
      }
      setPrefill({ type: parsed.type, title: parsed.title, body: parsed.body, tags: parsed.tags });
      localStorage.removeItem(PREFILL_KEY);
    } catch { /* ignore */ }
  }, []);

  return prefill;
}

/** Watt action handler for create_community_post — bridges to composer */
export function useWattComposerBridge() {
  const navigate = useNavigate();
  const { closeWatt } = useWatt();

  const openComposer = (prefill: ComposerPrefill) => {
    closeWatt();
    draftCommunityPost(navigate, prefill);
  };

  return { openComposer };
}