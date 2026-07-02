/**
 * WattThreadList — Redesigned conversation sidebar
 *
 * Principles:
 * - 260px width, not 208px crammed
 * - Proper date grouping (Today / Yesterday / 7 Days / Older)
 * - Pin + folder support
 * - Search with real-time filter
 * - Clean context menu
 * - No 9px micro-text
 */

import { useState, useMemo } from "react";
import { type Thread, WATT_FOLDERS } from "./types";

interface Props {
  threads: Thread[];
  currentThreadId: string | null;
  activeSystem: import("@/lib/systemData").OffGridSystem | null;
  onSwitchThread: (id: string) => void;
  onNewThread: () => void;
  onRenameThread?: (id: string, title: string) => void;
  onDeleteThread?: (id: string) => void;
  onPinThread?: (id: string) => void;
  onFolderChange?: (id: string, folder: Thread["folder"]) => void;
  onDeleteAllThreads?: () => void;
}

function groupByDate(threads: Thread[]): Array<{ label: string; threads: Thread[] }> {
  const now = Date.now();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const lastWeek = new Date(today); lastWeek.setDate(lastWeek.getDate() - 7);

  const groups: Record<string, Thread[]> = { Pinned: [], Today: [], Yesterday: [], "Last 7 Days": [], Older: [] };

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

export default function WattThreadList({
  threads, currentThreadId, activeSystem,
  onSwitchThread, onNewThread,
  onRenameThread, onDeleteThread, onPinThread, onFolderChange, onDeleteAllThreads,
}: Props) {
  const [search, setSearch] = useState("");
  const [activeFolder, setActiveFolder] = useState<string>("all");
  const [contextMenu, setContextMenu] = useState<{ threadId: string; x: number; y: number } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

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

  return (
    <div
      className="w-[260px] flex-shrink-0 flex flex-col border-r"
      style={{ borderColor: "var(--color-watt-border)", background: "var(--color-watt-surface)" }}
    >
      {/* Search */}
      <div className="px-3 pt-3 pb-2 flex-shrink-0">
        <div className="relative">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none"
            style={{
              background: "var(--color-watt-bg)",
              border: "1px solid var(--color-watt-border)",
              color: "var(--color-ink)",
            }}
          />
        </div>
      </div>

      {/* Folder tabs */}
      <div className="px-3 pb-2 flex-shrink-0">
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => setActiveFolder("all")}
            className="px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
            style={{
              background: activeFolder === "all" ? "var(--color-build)" : "transparent",
              color: activeFolder === "all" ? "#fff" : "var(--color-ink-muted)",
            }}
          >
            All
          </button>
          {WATT_FOLDERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setActiveFolder(f.id)}
              className="px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              style={{
                background: activeFolder === f.id ? "var(--color-build)" : "transparent",
                color: activeFolder === f.id ? "#fff" : "var(--color-ink-muted)",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* New thread */}
      <div className="px-3 mb-2 flex-shrink-0">
        <button
          onClick={onNewThread}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-colors"
          style={{
            background: "var(--color-watt-bg)",
            border: "1px solid var(--color-watt-border)",
            color: "var(--color-ink-muted)",
          }}
        >
          <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: "var(--color-build)" }}>
            <i className="ri-add-line text-[10px] text-white" />
          </div>
          <span className="text-xs font-bold">New conversation</span>
        </button>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto watt-scroll min-h-0">
        {filtered.length === 0 && (
          <div className="px-6 py-8 text-center">
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
              {search ? "No matching conversations" : "No conversations yet"}
            </p>
          </div>
        )}

        {groups.map(({ label, threads: groupThreads }) => (
          <div key={label}>
            <p className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              {label}
            </p>
            {groupThreads.map((thread) => (
              <div key={thread.id} className="relative">
                {renamingId === thread.id ? (
                  <div className="px-3 py-2">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { onRenameThread?.(thread.id, renameValue); setRenamingId(null); }
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      onBlur={() => { onRenameThread?.(thread.id, renameValue); setRenamingId(null); }}
                      autoFocus
                      className="w-full px-2 py-1.5 rounded-lg text-xs focus:outline-none"
                      style={{
                        background: "var(--color-watt-bg)",
                        border: "1px solid var(--color-build)",
                        color: "var(--color-ink)",
                      }}
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => onSwitchThread(thread.id)}
                    onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setContextMenu({ threadId: thread.id, x: e.clientX, y: e.clientY }); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left cursor-pointer transition-colors"
                    style={{
                      background: thread.id === currentThreadId ? "var(--color-watt-bg)" : "transparent",
                      borderLeft: thread.id === currentThreadId ? "3px solid var(--color-build)" : "3px solid transparent",
                    }}
                  >
                    <div
                      className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                      style={{
                        background: thread.id === currentThreadId ? "var(--color-build)" : "var(--color-watt-bg)",
                      }}
                    >
                      {thread.isPinned ? (
                        <i className="ri-pushpin-fill text-[10px]" style={{ color: thread.id === currentThreadId ? "#fff" : "var(--color-build)" }} />
                      ) : (
                        <i className="ri-chat-3-line text-[10px]" style={{ color: thread.id === currentThreadId ? "#fff" : "var(--color-ink-faint)" }} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate leading-tight" style={{ color: thread.id === currentThreadId ? "var(--color-ink)" : "var(--color-ink-muted)" }}>
                        {thread.title}
                      </p>
                      <p className="text-[10px] truncate mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                        {new Date(thread.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                        {thread.messages.length > 0 && ` \u00b7 ${thread.messages.filter((m) => m.role === "user").length} msgs`}
                      </p>
                    </div>
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Active rig context */}
      {activeSystem && (
        <div className="px-3 py-3 border-t flex-shrink-0" style={{ borderColor: "var(--color-watt-border)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Your Rig</p>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "var(--color-build)" }}>
              <i className="ri-car-line text-[10px] text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{activeSystem.name}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{activeSystem.voltage}V \u00b7 {activeSystem.type}</p>
            </div>
          </div>
        </div>
      )}

      {/* Context menu */}
      {contextMenu && (
        <div
          className="fixed z-[600] rounded-xl overflow-hidden py-1"
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
            background: "var(--color-watt-surface)",
            border: "1px solid var(--color-watt-border)",
            boxShadow: "0 8px 32px color-mix(in srgb, #000 25%, transparent)",
            minWidth: 180,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {[
            { icon: "ri-edit-line", label: "Rename", action: () => {
              const t = threads.find((x) => x.id === contextMenu.threadId);
              if (t) { setRenamingId(t.id); setRenameValue(t.title); }
              setContextMenu(null);
            }},
            { icon: "ri-pushpin-line", label: thread => thread?.isPinned ? "Unpin" : "Pin", action: () => { onPinThread?.(contextMenu.threadId); setContextMenu(null); } },
            ...WATT_FOLDERS.map((f) => ({
              icon: f.icon,
              label: () => `Move to ${f.label}`,
              action: () => { onFolderChange?.(contextMenu.threadId, f.id as Thread["folder"]); setContextMenu(null); },
            })),
            { icon: "ri-delete-bin-line", label: () => "Delete", action: () => { onDeleteThread?.(contextMenu.threadId); setContextMenu(null); }, danger: true },
          ].map((item, i) => (
            <button
              key={i}
              onClick={item.action}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-colors"
              style={{ color: (item as { danger?: boolean }).danger ? "#ef4444" : "var(--color-ink-muted)" }}
            >
              <i className={`${item.icon} text-xs`} />
              <span className="text-xs font-semibold">
                {typeof item.label === "function" ? item.label(threads.find((t) => t.id === contextMenu!.threadId)) : item.label}
              </span>
            </button>
          ))}
          {onDeleteAllThreads && (
            <>
              <div className="my-1" style={{ borderTop: "1px solid var(--color-watt-border)" }} />
              <button
                onClick={() => { onDeleteAllThreads(); setContextMenu(null); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-colors"
                style={{ color: "#ef4444" }}
              >
                <i className="ri-delete-bin-line text-xs" />
                <span className="text-xs font-semibold">Delete all history</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}