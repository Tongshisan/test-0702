import { useEffect, useState } from "react";

export default function ScrollNudge() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const handler = () => {
      if (window.scrollY > 80) setVisible(false);
    };
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const handleClick = () => {
    const pulse = document.getElementById("community-pulse");
    if (pulse) {
      pulse.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollBy({ top: window.innerHeight * 0.6, behavior: "smooth" });
    }
  };

  if (!visible) return null;

  return (
    <div className="w-full bg-[#0d0d0d] flex flex-col items-center py-4 gap-2">
      <p className="text-[11px] text-white/25 uppercase tracking-widest font-semibold">
        See what the community is building
      </p>
      <button
        onClick={handleClick}
        className="flex flex-col items-center gap-1 cursor-pointer group"
        aria-label="Scroll down"
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-full border border-white/12 bg-white/4 group-hover:bg-white/10 group-hover:border-white/25 transition-all">
          <i
            className="ri-arrow-down-line text-white/40 group-hover:text-white/70 text-sm transition-colors"
            style={{ animation: "bounce 1.8s infinite" }}
          />
        </div>
      </button>
      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(4px); }
        }
      `}</style>
    </div>
  );
}
