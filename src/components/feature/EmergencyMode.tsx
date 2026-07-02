import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useWatt } from "@/contexts/WattContext";
import FadeIn from "@/components/base/FadeIn";

export default function EmergencyMode() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [installer, setInstaller] = useState<{ name: string; phone: string; distance: string } | null>(null);

  const findNearestInstaller = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("location_lat, location_lon")
        .eq("id", user.id)
        .maybeSingle();

      const lat = (profile as { location_lat?: number } | null)?.location_lat;
      const lon = (profile as { location_lon?: number } | null)?.location_lon;

      if (!lat || !lon) { setLoading(false); return; }

      const { data: installers } = await supabase
        .from("community_installers")
        .select("name, phone, lat, lng")
        .not("lat", "is", null)
        .limit(10);

      if (!installers) { setLoading(false); return; }

      // Find nearest
      let nearest = null;
      let minDist = Infinity;
      installers.forEach((i) => {
        const d = Math.sqrt(Math.pow((i.lat as number - lat) * 111, 2) + Math.pow((i.lng as number - lon) * 111 * Math.cos(lat * Math.PI / 180), 2));
        if (d < minDist) {
          minDist = d;
          nearest = i;
        }
      });

      if (nearest) {
        setInstaller({
          name: nearest.name as string,
          phone: nearest.phone as string || "",
          distance: minDist < 10 ? `${Math.round(minDist)}km` : `${Math.round(minDist)}km`,
        });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user]);

  const handleOpen = () => {
    setShow(true);
    findNearestInstaller();
  };

  if (!show) {
    return (
      <button
        onClick={handleOpen}
        className="fixed bottom-24 right-4 z-[400] w-12 h-12 flex items-center justify-center rounded-full cursor-pointer transition-all"
        style={{ background: "var(--color-danger)", color: "#fff", boxShadow: "0 4px 16px rgba(239,68,68,0.4)" }}
        title="Emergency mode"
      >
        <i className="ri-alarm-warning-line text-lg" />
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center" style={{ background: "rgba(28,43,30,0.7)", backdropFilter: "blur(8px)" }}>
      <FadeIn delay={100}>
        <div className="w-full max-w-sm mx-4 rounded-3xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          {/* Header */}
          <div className="p-6 text-center" style={{ background: "linear-gradient(135deg, #ef444410 0%, #faf8f4 100%)" }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "#ef444420" }}>
              <i className="ri-alarm-warning-line text-2xl" style={{ color: "var(--color-danger)" }} />
            </div>
            <h2 className="text-lg font-black mb-1" style={{ color: "var(--color-ink)" }}>Emergency Mode</h2>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Quick access to help when your system isn't working</p>
          </div>

          {/* Actions */}
          <div className="p-4 flex flex-col gap-2">
            <button
              onClick={() => { setShow(false); navigate("/fault-codes"); }}
              className="flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-lg" style={{ background: "#ef444410" }}>
                <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Fault code lookup</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Find what your error means</p>
              </div>
            </button>

            <button
              onClick={() => { setShow(false); openWatt({ question: "My system isn't working. Help me troubleshoot urgently." }); }}
              className="flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-lg" style={{ background: "#0891b210" }}>
                <i className="ri-robot-line text-sm" style={{ color: "var(--color-info)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Ask Watt (urgent)</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>AI troubleshooting guide</p>
              </div>
            </button>

            <button
              onClick={() => { setShow(false); navigate("/community-hub?modal=create&type=sos"); }}
              className="flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-lg" style={{ background: "#e8a02010" }}>
                <i className="ri-group-line text-sm" style={{ color: "var(--color-warning-alt)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Community SOS</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Post urgent help request</p>
              </div>
            </button>

            {loading ? (
              <div className="flex items-center justify-center py-3">
                <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-danger)" }} />
              </div>
            ) : installer ? (
              <div className="p-3 rounded-xl" style={{ background: "#ef444408", border: "1px solid #ef444420" }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-danger)" }}>Nearest installer</p>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{installer.name}</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{installer.distance} away</p>
                {installer.phone && (
                  <a href={`tel:${installer.phone}`} className="mt-2 flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--color-danger)" }}>
                    <i className="ri-phone-line text-[10px]" />
                    {installer.phone}
                  </a>
                )}
              </div>
            ) : null}
          </div>

          {/* Close */}
          <div className="p-4 pt-0">
            <button
              onClick={() => setShow(false)}
              className="w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#fff" }}
            >
              Close
            </button>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}