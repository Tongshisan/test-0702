import { useNavigate } from "react-router-dom";
import { OffGridSystem, SYSTEM_TYPE_META, getDisplayName, getDisplaySubtitle } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW, systemHasDcdc } from "@/lib/componentsBridge";
import { useIsMobile } from "@/hooks/useMediaQuery";

interface Props {
  open: boolean;
  onClose: () => void;
  systems: OffGridSystem[];
  selectedSystemId: string | null;
  onSelect: (id: string) => void;
  isDemoMode?: boolean;
  onSelectDemo?: () => void;
  accentColor?: string;
}

export default function RigSelectorModal({
  open,
  onClose,
  systems,
  selectedSystemId,
  onSelect,
  isDemoMode = false,
  onSelectDemo,
  accentColor = "var(--color-warning)",
}: Props) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  if (!open) return null;

  const handleSelect = (id: string) => {
    onSelect(id);
    onClose();
  };

  const handleSelectDemo = () => {
    onSelectDemo?.();
    onClose();
  };

  const handleAddNew = () => {
    onClose();
    navigate("/rigs");
  };

  return (
    <div
      className="fixed inset-0 z-[300]"
      style={{ background: "rgba(28,43,30,0.55)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Side drawer on desktop, bottom sheet on mobile */}
      <div
        className={`fixed z-[300] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile
            ? "bottom-0 left-0 right-0 max-h-[85vh] rounded-t-2xl"
            : "top-0 right-0 h-full w-full max-w-md"
        }`}
        style={{ background: "#fff", border: `1px solid #e0dbd0`, borderWidth: isMobile ? "1px 0 0 0" : "0 0 0 1px" }}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "#e0dbd0" }} />
          </div>
        )}
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg"
              style={{ background: `${accentColor}12`, border: `1px solid ${accentColor}25` }}
            >
              <i className="ri-settings-3-line text-sm" style={{ color: accentColor }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Choose a Rig</p>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Select which system to check this trip against</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.color = "#1c2b1e"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* System list */}
        <div className="p-4 flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
          {systems.map((sys) => {
            const meta = SYSTEM_TYPE_META[sys.type];
            const isSelected = !isDemoMode && selectedSystemId === sys.id;
            const displayName = getDisplayName(sys);
            const subtitle = getDisplaySubtitle(sys);

            const panelWatts = systemTotalSolarW(sys);
            const batteryAh = systemTotalBatteryAh(sys);
            const hasDcdc = systemHasDcdc(sys);

            return (
              <button
                key={sys.id}
                onClick={() => handleSelect(sys.id)}
                className="flex items-center gap-3 px-4 py-3.5 rounded-xl border transition-all cursor-pointer text-left w-full"
                style={isSelected
                  ? { background: `${meta.color}08`, borderColor: `${meta.color}35` }
                  : { background: "#f8f6f1", borderColor: "#e8e3da" }
                }
                onMouseEnter={(e) => { if (!isSelected) { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#d8d3ca"; } }}
                onMouseLeave={(e) => { if (!isSelected) { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; (e.currentTarget as HTMLElement).style.borderColor = "#e8e3da"; } }}
              >
                {/* Icon */}
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ background: `${meta.color}18`, border: `1px solid ${meta.color}28` }}
                >
                  <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
                </div>

                {/* Name + specs */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{displayName}</p>
                    {isSelected && (
                      <span
                        className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                        style={{ background: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}25` }}
                      >
                        ACTIVE
                      </span>
                    )}
                  </div>
                  {subtitle && (
                    <p className="text-[10px] mt-0.5" style={{ color: "#a0b0a4" }}>{subtitle}</p>
                  )}
                  {/* Spec pills */}
                  <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                      {sys.voltage}V
                    </span>
                    {panelWatts > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                        {panelWatts}W solar
                      </span>
                    )}
                    {batteryAh > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                        {batteryAh}Ah
                      </span>
                    )}
                    {hasDcdc && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                        DC-DC
                      </span>
                    )}
                  </div>
                </div>

                {/* Check indicator */}
                {isSelected ? (
                  <div
                    className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                    style={{ background: meta.color }}
                  >
                    <i className="ri-check-line text-[10px] text-white" />
                  </div>
                ) : (
                  <div
                    className="w-5 h-5 rounded-full border-2 flex-shrink-0"
                    style={{ borderColor: "#d8d3ca" }}
                  />
                )}
              </button>
            );
          })}

          {/* Demo mode option — only shown if no real systems */}
          {systems.length === 0 && onSelectDemo && (
            <button
              onClick={handleSelectDemo}
              className="flex items-center gap-3 px-4 py-3.5 rounded-xl border transition-all cursor-pointer text-left w-full"
              style={isDemoMode
                ? { background: "rgba(249,115,22,0.08)", borderColor: "rgba(249,115,22,0.3)" }
                : { background: "#f8f6f1", borderColor: "#e8e3da" }
              }
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#f9731618", border: "1px solid #f9731628" }}>
                <i className="ri-car-line text-base" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Demo Van Rig</p>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#f9731615", color: "var(--color-warning)", border: "1px solid #f9731625" }}>DEMO</span>
                </div>
                <p className="text-[10px] mt-0.5" style={{ color: "#a0b0a4" }}>12V · 400W solar · 200Ah LiFePO4 — sample rig</p>
              </div>
              {isDemoMode ? (
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "var(--color-warning)" }}>
                  <i className="ri-check-line text-[10px] text-white" />
                </div>
              ) : (
                <div className="w-5 h-5 rounded-full border-2 flex-shrink-0" style={{ borderColor: "#d8d3ca" }} />
              )}
            </button>
          )}
        </div>

        {/* Footer — Add new rig */}
        <div
          className="px-4 py-3 border-t flex items-center justify-between gap-3"
          style={{ borderColor: "#e0dbd0", background: "#faf8f4" }}
        >
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
            {systems.length} rig{systems.length !== 1 ? "s" : ""} in your account
          </p>
          <button
            onClick={handleAddNew}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
            style={{ background: accentColor, color: "#fff" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.9"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
          >
            <i className="ri-add-line text-xs" />
            Add New Rig
          </button>
        </div>
      </div>
    </div>
  );
}
