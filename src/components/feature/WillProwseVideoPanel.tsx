import { useState } from "react";

interface WillProwseVideoPanelProps {
  videoId: string;
  videoTitle: string;
  context?: string;
}

export default function WillProwseVideoPanel({
  videoId,
  videoTitle,
  context = "New to this? Watch Will explain it",
}: WillProwseVideoPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-white/10 rounded-2xl overflow-hidden bg-[#111111] transition-all duration-300">
      {/* Trigger button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-4 px-5 py-4 cursor-pointer group hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          {/* YouTube-style icon */}
          <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#ff0000]/10 border border-[#ff0000]/20 shrink-0">
            <i className="ri-youtube-line text-[#ff4444] text-base" />
          </div>
          <div className="min-w-0 text-left">
            <p className="text-white/80 text-sm font-semibold group-hover:text-white transition-colors whitespace-nowrap">
              {context}
            </p>
            <p className="text-white/35 text-xs truncate">{videoTitle} — Will Prowse</p>
          </div>
        </div>
        <div
          className="w-7 h-7 flex items-center justify-center rounded-full shrink-0 transition-all duration-200"
          style={{ background: open ? "rgba(249,115,22,0.15)" : "rgba(255,255,255,0.06)" }}
        >
          <i
            className={`text-sm transition-transform duration-300 ${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`}
            style={{ color: open ? "#f97316" : "rgba(255,255,255,0.4)" }}
          />
        </div>
      </button>

      {/* Collapsible video area */}
      {open && (
        <div className="border-t border-white/8 px-5 pb-5 pt-4 animate-[fadeIn_0.2s_ease]">
          <div className="relative w-full rounded-xl overflow-hidden bg-black" style={{ paddingBottom: "56.25%" }}>
            <iframe
              className="absolute inset-0 w-full h-full"
              src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`}
              title={videoTitle}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <p className="text-white/30 text-xs mt-3 text-center">
            <i className="ri-external-link-line mr-1" />
            Video by{" "}
            <a
              href="https://www.youtube.com/@WillProwse"
              target="_blank"
              rel="nofollow noopener noreferrer"
              className="text-white/50 hover:text-white/80 transition-colors"
            >
              Will Prowse — DIY Solar Power
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
