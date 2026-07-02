import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";

export interface AppNotification {
  id: string;
  type: "answer" | "follow" | "build" | "system" | "upgrade" | "community" | "learn" | "travel" | "support";
  title: string;
  body: string;
  link?: string;
  deepLink?: {
    page: string;
    tab?: string;
    section?: string;
    query?: Record<string, string>;
  };
  avatar?: string;
  avatarInitial?: string;
  avatarColor?: string;
  isRead: boolean;
  createdAt: Date;
  isDemo?: boolean;
}

// Global notification store (simple pub/sub)
type Listener = (notifications: AppNotification[]) => void;
const listeners: Listener[] = [];
let globalNotifications: AppNotification[] = [];

export function pushNotification(n: Omit<AppNotification, "id" | "isRead" | "createdAt">) {
  const notif: AppNotification = {
    ...n,
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    isRead: false,
    createdAt: new Date(),
  };
  globalNotifications = [notif, ...globalNotifications].slice(0, 50);
  listeners.forEach((l) => l([...globalNotifications]));
  return notif.id;
}

export function markAllRead() {
  globalNotifications = globalNotifications.map((n) => ({ ...n, isRead: true }));
  listeners.forEach((l) => l([...globalNotifications]));
}

export function markRead(id: string) {
  globalNotifications = globalNotifications.map((n) => n.id === id ? { ...n, isRead: true } : n);
  listeners.forEach((l) => l([...globalNotifications]));
}

export function cancelDemoTimers() {
  demoTimerIds.forEach((id) => clearTimeout(id));
  demoTimerIds = [];
  demoSeederStarted = false;
  demoSeederKilled = true;
}

export function clearDemoNotifications() {
  globalNotifications = globalNotifications.filter((n) => !n.isDemo);
  listeners.forEach((l) => l([...globalNotifications]));
  cancelDemoTimers();
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([...globalNotifications]);
  useEffect(() => {
    listeners.push(setNotifications);
    return () => {
      const idx = listeners.indexOf(setNotifications);
      if (idx > -1) listeners.splice(idx, 1);
    };
  }, []);
  return notifications;
}

// ── Demo notification seeder ──────────────────────────────────────────────

let demoSeederStarted = false;
let demoSeederSessionKey = "offgrid_demo_notif_count";
let demoSeederKilled = false;

export function resetDemoKillSwitch() {
  demoSeederKilled = false;
  demoSeederStarted = false;
}

let demoTimerIds: ReturnType<typeof setTimeout>[] = [];

const DEMO_NOTIFICATION_POOL: Omit<AppNotification, "id" | "isRead" | "createdAt">[] = [
  {
    type: "answer",
    title: "Sarah K. answered your question",
    body: "\"Technically yes, but you really shouldn't mix different capacity batteries in parallel...\"",
    deepLink: { page: "/community-hub", tab: "feed" },
    avatarInitial: "S",
    avatarColor: "#059669",
    isDemo: true,
  },
  {
    type: "community",
    title: "New question in Battery tag",
    body: "Matt_VanLife_QLD asked: \"Victron SmartSolar 100/30 vs 100/50 — worth the upgrade?\"",
    deepLink: { page: "/community-hub", tab: "feed" },
    avatarInitial: "M",
    avatarColor: "#b45309",
    isDemo: true,
  },
  {
    type: "build",
    title: "ConvoyFleet_WA shared a new build",
    body: "6-vehicle Pilbara convoy setup — Victron Cerbo GX fleet monitoring",
    deepLink: { page: "/community-hub", tab: "builds" },
    avatarInitial: "C",
    avatarColor: "#e8a020",
    isDemo: true,
  },
  {
    type: "learn",
    title: "New guide: MPPT Sizing Deep Dive",
    body: "Learn how to size your MPPT controller for any panel configuration — with worked examples.",
    deepLink: { page: "/learn-hub", tab: "modules" },
    avatarInitial: "L",
    avatarColor: "var(--color-learn)",
    isDemo: true,
  },
  {
    type: "travel",
    title: "Trip check: Byron Bay in December",
    body: "Your system would generate 112% of daily needs at Byron Bay in December. Great destination!",
    deepLink: { page: "/trip-mode", query: { destination: "Byron Bay, NSW" } },
    avatarInitial: "T",
    avatarColor: "#f97316",
    isDemo: true,
  },
  {
    type: "support",
    title: "Fault code match: Error 38",
    body: "Your Victron MPPT reported Error 38. We found 3 likely causes and fix steps.",
    deepLink: { page: "/support-hub", tab: "faults" },
    avatarInitial: "S",
    avatarColor: "var(--color-build)",
    isDemo: true,
  },
  {
    type: "answer",
    title: "Rob D. answered a question you follow",
    body: "\"Go the 100/50. At 400W you're right on the edge of the 30A's capacity — you'll want headroom.\"",
    deepLink: { page: "/community-hub", tab: "feed" },
    avatarInitial: "R",
    avatarColor: "#7c3aed",
    isDemo: true,
  },
  {
    type: "community",
    title: "New question: AGM vs LiFePO4 in cold climates",
    body: "CabinBuilder asked about battery chemistry for a Snowy Mountains cabin at -10°C.",
    deepLink: { page: "/community-hub", tab: "feed" },
    avatarInitial: "C",
    avatarColor: "#b45309",
    isDemo: true,
  },
];

export function seedDemoNotifications() {
  if (demoSeederStarted || demoSeederKilled) return;
  demoSeederStarted = true;

  const maxPerSession = 4;
  let fired = 0;
  const pool = [...DEMO_NOTIFICATION_POOL].sort(() => Math.random() - 0.5);

  function fireNext() {
    if (demoSeederKilled) return;
    const sessionCount = parseInt(sessionStorage.getItem(demoSeederSessionKey) ?? "0", 10);
    if (fired >= maxPerSession || sessionCount >= maxPerSession) return;

    const notif = pool[fired % pool.length];
    pushNotification(notif);
    fired++;
    sessionStorage.setItem(demoSeederSessionKey, String(sessionCount + 1));

    const delay = 180_000 + Math.random() * 180_000;
    const timerId = setTimeout(fireNext, delay);
    demoTimerIds.push(timerId);
  }

  const firstDelay = 60_000 + Math.random() * 60_000;
  const firstTimerId = setTimeout(fireNext, firstDelay);
  demoTimerIds.push(firstTimerId);
}

// ── Toast component ───────────────────────────────────────────────────────
interface ToastItem extends AppNotification { visible: boolean }

const TYPE_ICONS: Record<AppNotification["type"], string> = {
  answer: "ri-chat-check-line",
  follow: "ri-user-follow-line",
  build: "ri-tools-line",
  system: "ri-error-warning-line",
  upgrade: "ri-arrow-up-circle-line",
  community: "ri-question-answer-line",
  learn: "ri-book-open-line",
  travel: "ri-route-line",
  support: "ri-customer-service-2-line",
};

const TYPE_COLORS: Record<AppNotification["type"], string> = {
  answer: "bg-primary-500",
  follow: "bg-secondary-500",
  build: "bg-secondary-500",
  system: "bg-accent-500",
  upgrade: "bg-primary-500",
  community: "bg-accent-500",
  learn: "bg-primary-400",
  travel: "bg-accent-500",
  support: "bg-accent-500",
};

export function NotificationToastContainer() {
  const navigate = useNavigate();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const shownIds = useState<Set<string>>(() => new Set())[0];

  const toastsRef = useRef<ToastItem[]>([]);
  useEffect(() => { toastsRef.current = toasts; }, [toasts]);

  const notifications = useNotifications();

  useEffect(() => {
    const newest = notifications.filter((n) => !n.isRead && !shownIds.has(n.id)).slice(0, 1);
    newest.forEach((n) => {
      shownIds.add(n.id);
      const toast: ToastItem = { ...n, visible: false };
      setToasts((prev) => [...prev, toast]);
      setTimeout(() => {
        setToasts((prev) => prev.map((t) => t.id === n.id ? { ...t, visible: true } : t));
      }, 50);
      setTimeout(() => {
        setToasts((prev) => prev.map((t) => t.id === n.id ? { ...t, visible: false } : t));
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== n.id));
        }, 400);
      }, 6000);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications]);

  useEffect(() => {
    const idsInStore = new Set(notifications.map((n) => n.id));
    const hasMissing = toastsRef.current.some((t) => !idsInStore.has(t.id));
    if (!hasMissing) return;

    setToasts((prev) => {
      const toRemove = prev.filter((t) => !idsInStore.has(t.id));
      if (toRemove.length === 0) return prev;
      return prev.map((t) => toRemove.some((r) => r.id === t.id) ? { ...t, visible: false } : t);
    });

    const timer = setTimeout(() => {
      setToasts((prev) => {
        const currentIds = new Set(notifications.map((n) => n.id));
        return prev.filter((t) => currentIds.has(t.id));
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [notifications]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.map((t) => t.id === id ? { ...t, visible: false } : t));
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 400);
    markRead(id);
  }, []);

  const handleClick = useCallback((toast: ToastItem) => {
    dismiss(toast.id);
    markRead(toast.id);
    if (toast.deepLink) {
      const { page, tab, section, query } = toast.deepLink;
      const params = new URLSearchParams();
      if (tab) params.set("tab", tab);
      if (section) params.set("section", section);
      if (query) Object.entries(query).forEach(([k, v]) => params.set(k, v));
      const qs = params.toString();
      navigate(`${page}${qs ? `?${qs}` : ""}`);
    } else if (toast.link) {
      navigate(toast.link);
    }
  }, [dismiss, navigate]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[99999] flex flex-col gap-3 pointer-events-none" style={{ isolation: "isolate" }}>
      {toasts.map((toast) => {
        const typeColor = TYPE_COLORS[toast.type] ?? "bg-foreground-500";
        const typeIcon = TYPE_ICONS[toast.type] ?? "ri-information-line";
        return (
          <div
            key={toast.id}
            className="pointer-events-auto w-[340px] rounded-2xl overflow-hidden cursor-pointer border border-white/10 shadow-xl"
            style={{
              background: "#1a1a1e",
              boxShadow: "0 8px 40px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.35)",
              transform: toast.visible ? "translateX(0) scale(1)" : "translateX(24px) scale(0.97)",
              opacity: toast.visible ? 1 : 0,
              transition: "transform 0.35s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s ease",
            }}
            onClick={() => handleClick(toast)}
          >
            {toast.isDemo && (
              <div className="px-4 pt-2 pb-0 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-accent-500" />
                <span className="text-[9px] font-bold uppercase tracking-widest text-accent-500/60">Demo notification</span>
              </div>
            )}
            <div className="flex items-start gap-3 p-4">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black text-white flex-shrink-0 ${typeColor}`}
              >
                {toast.avatarInitial ?? <i className={typeIcon} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-white leading-tight">{toast.title}</p>
                  <button
                    onClick={(e) => { e.stopPropagation(); dismiss(toast.id); }}
                    className="text-white/60 hover:text-white transition-colors cursor-pointer flex-shrink-0 mt-0.5"
                  >
                    <i className="ri-close-line text-sm" />
                  </button>
                </div>
                <p className="text-[11px] text-white/60 mt-1 leading-relaxed line-clamp-2">{toast.body}</p>
                {toast.link && (
                  <div className="flex items-center gap-1 mt-2">
                    <span className="text-[10px] font-semibold text-white/70">View</span>
                    <i className="ri-arrow-right-line text-[10px] text-white/70" />
                  </div>
                )}
              </div>
            </div>
            <div className="h-0.5 w-full bg-white/10">
              <div
                className={`h-full ${typeColor}`}
                style={{
                  width: toast.visible ? "0%" : "100%",
                  transition: toast.visible ? "width 6s linear" : "none",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}