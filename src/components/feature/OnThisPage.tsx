import { useEffect, useState } from "react";

interface Section {
  id: string;
  label: string;
  icon?: string;
}

interface Props {
  sections: Section[];
  accentColor?: string;
}

export default function OnThisPage({ sections, accentColor = "#f97316" }: Props) {
  const [activeId, setActiveId] = useState<string>("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Show after 300px scroll
      setVisible(window.scrollY > 300);

      // Track active section
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i].id);
        if (el && el.getBoundingClientRect().top <= 140) {
          setActiveId(sections[i].id);
          return;
        }
      }
      setActiveId(sections[0]?.id ?? "");
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sections]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
    }
  };

  if (!visible || sections.length === 0) return null;

  return (
    <div className="fixed right-6 top-1/2 -translate-y-1/2 z-30 hidden xl:flex flex-col items-end gap-1">
      {/* Label */}
      <p className="text-[9px] font-bold uppercase tracking-widest text-white/20 mb-1 mr-1">On this page</p>

      {sections.map((sec) => {
        const isActive = activeId === sec.id;
        return (
          <button
            key={sec.id}
            onClick={() => scrollTo(sec.id)}
            title={sec.label}
            className="group flex items-center gap-2 cursor-pointer"
          >
            {/* Label tooltip on hover */}
            <span
              className={`text-[10px] font-medium whitespace-nowrap transition-all duration-200 ${
                isActive ? "opacity-100 text-white/70" : "opacity-0 group-hover:opacity-100 text-white/40"
              }`}
            >
              {sec.label}
            </span>

            {/* Dot */}
            <div
              className={`rounded-full transition-all duration-200 flex-shrink-0 ${
                isActive ? "w-2.5 h-2.5" : "w-1.5 h-1.5 group-hover:w-2 group-hover:h-2"
              }`}
              style={{
                backgroundColor: isActive ? accentColor : "rgba(255,255,255,0.2)",
              }}
            />
          </button>
        );
      })}
    </div>
  );
}
