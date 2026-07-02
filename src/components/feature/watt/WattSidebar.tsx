import { useState, useMemo } from "react";
import { type Thread, WATT_FOLDERS } from "./types";
import { type OffGridSystem } from "@/lib/systemData";
import { type PageContextData, type WattMemory } from "./types";

interface Props {
  threads: Thread[];
  currentThreadId: string | null;
  activeSystem: OffGridSystem | null;
  pageContext: PageContextData | null;
  memory: WattMemory;
  onSwitchThread: (id: string) => void;
  onNewThread: () => void;
  onRenameThread?: (id: string, title: string) => void;
  onDeleteThread?: (id: string) => void;
  onDeleteAllThreads?: () => void;
  onPinThread?: (id: string) => void;
  onFolderChange?: (id: string, folder: Thread["folder"]) => void;
}

function groupByDate(threads: Thread[]): Array<{ label: string; threads: Thread[] }> {
  const now = Date.now();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const lastWeek = new Date(today); lastWeek.setDate(lastWeek.getDate() - 7);

  const groups: Record<string, Thread[]> = {
    Pinned: [],
    Today: [],
    Yesterday: [],
    "Last 7 Days": [],
    Older: [],
  };

  threads.forEach((t) => {
    if (t.isPinned) { groups["Pinned"].push(t); return; }
    const d = new Date(t.updatedAt);
    if (d >= today) groups["Today"].push(t);
    else if (d >= yesterday) groups["Yesterday"].push(t);
    else if (d >= lastWeek) groups["Last 7 Days"].push(t);
    else groups["Older"].push(t);
  });

  return Object.entries(groups)
    .filter(([, ts]) => ts.length > 0)
    .map(([label, ts]) => ({ label, threads: ts }));
}

export default function WattSidebar({
  threads, currentThreadId, activeSystem, pageContext, memory,
  onSwitchThread, onNewThread, onRenameThread, onDeleteThread, onDeleteAllThreads, onPinThread, onFolderChange,
}: Props) {
  const [search, setSearch] = useState("");
  const [activeFolder, setActiveFolder] = useState<string>("all");
  const [contextMenu, setContextMenu] = useState<{ threadId: string; x: number; y: number } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [showMoreActions, setShowMoreActions] = useState(false);

  const filtered = useMemo(() => {
    let result = [...threads].sort((a, b) => b.updatedAt - a.updatedAt);
    if (activeFolder !== "all") result = result.filter((t) => t.folder === activeFolder);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    }
    return result;
  }, [threads, activeFolder, search]);

  const groups = useMemo(() => groupByDate(filtered), [filtered]);

  const closeContextMenu = () => setContextMenu(null);

  return (
    <div
      className="w-52 flex-shrink-0 flex flex-col border-r"
      style={{ borderColor: "rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)" }}
      onClick={closeContextMenu}
    >
      {/* Search */}
      <div className="px-2 pt-3 pb-1.5 flex-shrink-0">
        <div className="relative">
          <i className="ri-search-line absolute left-2 top-1/2 -translate-y-1/2 text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full pl-6 pr-2 py-1.5 rounded-lg text-[11px] focus:outline-none"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)" }}
          />
        </div>
      </div>

      {/* Folder tabs */}
      <div className="px-2 pb-1.5 flex-shrink-0">
        <div className="flex gap-0.5 flex-wrap">
          <button
            onClick={() => setActiveFolder("all")}
            className="px-1.5 py-0.5 rounded-md text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: activeFolder === "all" ? "var(--color-build-20)" : "transparent", color: activeFolder === "all" ? "var(--color-build)" : "rgba(255,255,255,0.25)" }}
          >
            All
          </button>
          {WATT_FOLDERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setActiveFolder(f.id)}
              className="px-1.5 py-0.5 rounded-md text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: activeFolder === f.id ? "var(--color-build-20)" : "transparent", color: activeFolder === f.id ? "var(--color-build)" : "rgba(255,255,255,0.25)" }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* New thread + more */}
      <div className="px-2 mb-2 flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={onNewThread}
          className="flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left cursor-pointer transition-all"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
        >
          <div className="w-4 h-4 flex items-center justify-center rounded-md" style={{ background: "var(--color-build-20)" }}>
            <i className="ri-add-line text-[9px]" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-[11px] font-bold text-white/50 truncate">New chat</span>
        </button>
        <div className="relative">
          <button
            onClick={() => setShowMoreActions((v) => !v)}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ color: "rgba(255,255,255,0.2)" }}
          >
            <i className="ri-more-line text-xs" />
          </button>
          {showMoreActions && (
            <div
              className="absolute right-0 top-full mt-1 rounded-xl overflow-hidden py-1 z-50"
              style={{ background: "#1a1a1e", border: "1px solid color-mix(in srgb, #fff 8%, transparent)", minWidth: 160, boxShadow: "0 8px 32px color-mix(in srgb, #000 50%, transparent)" }}
            >
              {onDeleteAllThreads && (
                <button
                  onClick={() => { onDeleteAllThreads(); setShowMoreActions(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-all"
                  style={{ color: "#ef4444" }}
                >
                  <i className="ri-delete-bin-line text-xs" />
                  <span className="text-[11px] font-semibold">Delete all history</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 && (
          <p className="text-[10px] text-center py-6" style={{ color: "rgba(255,255,255,0.15)" }}>
            {search ? "No results" : "No conversations yet"}
          </p>
        )}

        {groups.map(({ label, threads: groupThreads }) => (
          <div key={label}>
            <p className="px-4 py-1.5 text-[8px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.15)" }}>
              {label}
            </p>
            {groupThreads.map((thread) => (
              <div key={thread.id} className="relative">
                {renamingId === thread.id ? (
                  <div className="px-3 py-1.5">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { onRenameThread?.(thread.id, renameValue); setRenamingId(null); }
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      onBlur={() => { onRenameThread?.(thread.id, renameValue); setRenamingId(null); }}
                      autoFocus
                      className="w-full px-2 py-1 rounded-md text-[11px] focus:outline-none"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid var(--color-build)", color: "white" }}
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => onSwitchThread(thread.id)}
                    onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setContextMenu({ threadId: thread.id, x: e.clientX, y: e.clientY }); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-all"
                    style={{
                      background: thread.id === currentThreadId ? "rgba(255,255,255,0.05)" : "transparent",
                      borderLeft: thread.id === currentThreadId ? "2px solid var(--color-build)" : "2px solid transparent",
                    }}
                    onMouseEnter={(e) => { if (thread.id !== currentThreadId) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
                    onMouseLeave={(e) => { if (thread.id !== currentThreadId) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                  >
                    <div
                      className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                      style={{ background: thread.id === currentThreadId ? "var(--color-build-20)" : "rgba(255,255,255,0.03)" }}
                    >
                      {thread.isPinned
                        ? <i className="ri-pushpin-fill text-[9px]" style={{ color: "var(--color-build)" }} />
                        : <i className="ri-chat-3-line text-[9px]" style={{ color: thread.id === currentThreadId ? "var(--color-build)" : "rgba(255,255,255,0.2)" }} />
                      }
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className="text-[11px] font-semibold truncate leading-tight"
                        style={{ color: thread.id === currentThreadId ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.45)" }}
                      >
                        {thread.title === "New conversation" ? "New conversation" : thread.title}
                      </p>
                      <p className="text-[9px] truncate mt-0.5" style={{ color: "rgba(255,255,255,0.18)" }}>
                        {new Date(thread.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                        {thread.messages.length > 0 && ` · ${thread.messages.filter((m) => m.role === "user").length} msgs`}
                      </p>
                    </div>
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Build context */}
      {activeSystem && (
        <div className="px-3 py-3 border-t flex-shrink-0" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
          <p className="text-[8px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.15)" }}>Your Rig</p>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "var(--color-build-20)" }}>
              <i className="ri-car-line text-[9px]" style={{ color: "var(--color-build)" }} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold truncate text-white/50">{activeSystem.name}</p>
              <p className="text-[9px] text-white/25">{activeSystem.voltage}V · {activeSystem.type}</p>
            </div>
          </div>
        </div>
      )}

      {/* Context menu */}
      {contextMenu && (
        <div
          className="fixed z-[600] rounded-xl overflow-hidden py-1"
          style={{ left: contextMenu.x, top: contextMenu.y, background: "#1a1a1e", border: "1px solid color-mix(in srgb, #fff 8%, transparent)", boxShadow: "0 8px 32px color-mix(in srgb, #000 50%, transparent)", minWidth: 160 }}
          onClick={(e) => e.stopPropagation()}
        >
          {[
            { icon: "ri-edit-line", label: "Rename", action: () => { const t = threads.find((x) => x.id === contextMenu.threadId); if (t) { setRenamingId(t.id); setRenameValue(t.title); } closeContextMenu(); } },
            { icon: "ri-pushpin-line", label: "Pin / Unpin", action: () => { onPinThread?.(contextMenu.threadId); closeContextMenu(); } },
            ...WATT_FOLDERS.map((f) => ({ icon: f.icon, label: `Move to ${f.label}`, action: () => { onFolderChange?.(contextMenu.threadId, f.id as Thread["folder"]); closeContextMenu(); } })),
            { icon: "ri-delete-bin-line", label: "Delete", action: () => { onDeleteThread?.(contextMenu.threadId); closeContextMenu(); }, danger: true },
          ].map((item, i) => (
            <button
              key={i}
              onClick={item.action}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-all"
              style={{ color: (item as { danger?: boolean }).danger ? "#ef4444" : "rgba(255,255,255,0.55)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <i className={`${item.icon} text-xs`} />
              <span className="text-[11px] font-semibold">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
