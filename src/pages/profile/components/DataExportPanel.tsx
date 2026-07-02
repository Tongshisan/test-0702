import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface ExportRequest {
  id: string;
  status: "pending" | "processing" | "ready" | "downloaded" | "expired";
  export_format: string;
  created_at: string;
  expires_at: string | null;
  download_url: string | null;
}

export default function DataExportPanel() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<ExportRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [includes, setIncludes] = useState({
    profile: true,
    rigs: true,
    locations: true,
    loads: true,
    journal: true,
    photos: false,
    messages: false,
  });

  useEffect(() => {
    if (!user) return;
    loadRequests();
  }, [user]);

  const loadRequests = async () => {
    const { data } = await supabase
      .from("data_export_requests")
      .select("*")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(10);
    setRequests((data as ExportRequest[]) ?? []);
  };

  const requestExport = async () => {
    if (!user) return;
    setLoading(true);
    await supabase.from("data_export_requests").insert({
      user_id: user.id,
      export_format: format,
      includes,
    });
    await loadRequests();
    setLoading(false);
  };

  const toggleInclude = (key: keyof typeof includes) => {
    setIncludes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
          Data Export
        </p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Download all your data in a portable format. GDPR-compliant.
        </p>
      </div>

      {/* Format selector */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
        {(["json", "csv"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFormat(f)}
            className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
            style={format === f
              ? { background: "#fff", color: "var(--color-learn)" }
              : { background: "transparent", color: "var(--color-ink-muted)" }
            }
          >
            {f.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Include options */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
          Include
        </p>
        <div className="flex flex-col gap-2">
          {[
            { key: "profile" as const, label: "Profile & Settings", icon: "ri-user-line" },
            { key: "rigs" as const, label: "Rig Configurations", icon: "ri-tools-line" },
            { key: "locations" as const, label: "Location Profiles", icon: "ri-map-pin-line" },
            { key: "loads" as const, label: "Load Profiles", icon: "ri-plug-2-line" },
            { key: "journal" as const, label: "Build Journal", icon: "ri-book-open-line" },
            { key: "photos" as const, label: "Photos", icon: "ri-image-line" },
            { key: "messages" as const, label: "Watt Messages", icon: "ri-chat-3-line" },
          ].map((item) => (
            <label key={item.key} className="flex items-center gap-3 cursor-pointer">
              <div className="relative flex items-center">
                <input
                  type="checkbox"
                  checked={includes[item.key]}
                  onChange={() => toggleInclude(item.key)}
                  className="sr-only"
                />
                <div
                  className="w-4 h-4 rounded border flex items-center justify-center transition-all"
                  style={{
                    borderColor: includes[item.key] ? "var(--color-learn)" : "var(--color-surface-border)",
                    background: includes[item.key] ? "var(--color-learn)" : "transparent",
                  }}
                >
                  {includes[item.key] && <i className="ri-check-line text-[10px] text-white" />}
                </div>
              </div>
              <i className={`${item.icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Request button */}
      <button
        onClick={requestExport}
        disabled={loading || !Object.values(includes).some(Boolean)}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
        style={{ background: "var(--color-learn)" }}
      >
        <i className={`${loading ? "ri-loader-4-line animate-spin" : "ri-download-line"} text-sm`} />
        {loading ? "Preparing export..." : "Request Data Export"}
      </button>

      {/* Previous requests */}
      {requests.length > 0 && (
        <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
              Previous Exports
            </p>
          </div>
          <div className="flex flex-col">
            {requests.map((req) => {
              const statusColors: Record<string, { bg: string; color: string }> = {
                ready: { bg: "rgba(34,197,94,0.08)", color: "#16a34a" },
                processing: { bg: "rgba(56,189,248,0.08)", color: "#38bdf8" },
                pending: { bg: "rgba(232,160,32,0.08)", color: "#d97706" },
                downloaded: { bg: "rgba(107,124,110,0.08)", color: "#6b7c6e" },
                expired: { bg: "rgba(239,68,68,0.08)", color: "#ef4444" },
              };
              const sc = statusColors[req.status] ?? statusColors.pending;
              return (
                <div key={req.id} className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                  <div className="flex items-center gap-3">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: sc.bg, color: sc.color }}>
                      {req.status}
                    </span>
                    <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {req.export_format.toUpperCase()}
                    </span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {new Date(req.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                  {req.status === "ready" && req.download_url && (
                    <a
                      href={req.download_url}
                      className="flex items-center gap-1 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ color: "var(--color-learn)" }}
                    >
                      <i className="ri-download-line text-[10px]" />Download
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}