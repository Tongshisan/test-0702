import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SafetyModeEntry {
  id: string;
  user_id: string;
  activated_at: string;
  deactivated_at: string | null;
  trigger_reason: string | null;
  auto_reported: boolean;
  profile?: { display_name: string | null; avatar_url: string | null };
}

export default function SafetyModeLogTab() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<SafetyModeEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadEntries();
  }, [user]);

  const loadEntries = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("safety_mode_log")
      .select("id, user_id, activated_at, deactivated_at, trigger_reason, auto_reported, profiles:user_id(display_name, avatar_url)")
      .order("activated_at", { ascending: false })
      .limit(100);

    if (data) {
      setEntries(data.map((e) => ({
        id: e.id,
        user_id: e.user_id,
        activated_at: e.activated_at,
        deactivated_at: e.deactivated_at,
        trigger_reason: e.trigger_reason,
        auto_reported: e.auto_reported,
        profile: e.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
      })));
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  return (
    <div>
      {entries.length === 0 ? (
        <div className="text-center py-12">
          <i className="ri-shield-check-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
          <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No Safety Mode activations</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => (
            <div key={entry.id} className="rounded-2xl border p-4" style={{ borderColor: "#e0dbd0", background: "#fff" }}>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(220,38,38,0.08)" }}>
                  <i className="ri-shield-flash-line text-sm" style={{ color: "#dc2626" }} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                      {entry.profile?.display_name ?? "Unknown user"}
                    </span>
                    {entry.auto_reported && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#9aab9d" }}>
                        Auto-reported
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] mt-1" style={{ color: "#6b7c6e" }}>
                    Activated: {new Date(entry.activated_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                  {entry.deactivated_at && (
                    <p className="text-[10px]" style={{ color: "#9aab9d" }}>
                      Deactivated: {new Date(entry.deactivated_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  )}
                  {entry.trigger_reason && (
                    <p className="text-[10px] mt-1" style={{ color: "#9aab9d" }}>
                      Reason: {entry.trigger_reason}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}