import { NavigateFunction } from "react-router-dom";
import {
  saveGTDItemToCloud,
  type GTDItem,
} from "@/lib/gtdItems";
import { safeParseJson } from "@/lib/safeStorage";

export interface WattAction {
  id: string;
  label: string;
  icon: string;
  color: string;
  params?: Record<string, unknown>;
}

export interface ActionResult {
  success: boolean;
  message?: string;
}

type ActionHandler = (params: Record<string, unknown>, navigate: NavigateFunction, userId?: string | null) => Promise<ActionResult> | ActionResult;

const ACTION_REGISTRY: Record<string, { icon: string; color: string; handler: ActionHandler }> = {
  // ── Navigation ──
  navigate: {
    icon: "ri-arrow-right-line",
    color: "#6b7c6e",
    handler: (params, navigate) => {
      if (params.path) navigate(params.path as string);
      return { success: true };
    },
  },

  // ── Support ──
  open_ticket: {
    icon: "ri-ticket-line",
    color: "#e8a020",
    handler: (_, navigate) => {
      navigate("/support-tickets");
      return { success: true };
    },
  },
  create_support_ticket: {
    icon: "ri-ticket-line",
    color: "#e8a020",
    handler: (params, navigate) => {
      const query = new URLSearchParams();
      if (params.category) query.set("category", String(params.category));
      if (params.description) query.set("description", String(params.description));
      if (params.systemId) query.set("systemId", String(params.systemId));
      navigate(`/support-tickets?${query.toString()}`);
      return { success: true };
    },
  },
  explain_fault: {
    icon: "ri-error-warning-line",
    color: "#ef4444",
    handler: (params, navigate) => {
      const code = String(params.code ?? "");
      const brand = String(params.brand ?? "");
      navigate(`/fault-codes?search=${encodeURIComponent(`${brand} ${code}`)}`);
      return { success: true };
    },
  },

  // ── Community ──
  ask_community: {
    icon: "ri-question-answer-line",
    color: "#0891b2",
    handler: (_, navigate) => {
      navigate("/community?modal=ask");
      return { success: true };
    },
  },
  create_community_post: {
    icon: "ri-add-circle-line",
    color: "#e8a020",
    handler: (params, navigate) => {
      const query = new URLSearchParams();
      if (params.type) query.set("type", String(params.type));
      if (params.title) query.set("title", String(params.title));
      if (params.body) query.set("body", String(params.body));
      if (params.tags) query.set("tags", String(params.tags));
      navigate(`/community-hub?modal=create&${query.toString()}`);
      return { success: true };
    },
  },
  find_similar_questions: {
    icon: "ri-search-line",
    color: "#0891b2",
    handler: (params, navigate) => {
      const query = String(params.query ?? "");
      navigate(`/community-hub?tab=feed&search=${encodeURIComponent(query)}`);
      return { success: true };
    },
  },
  share_build_to_community: {
    icon: "ri-share-line",
    color: "#e8a020",
    handler: (params, navigate) => {
      const systemName = String(params.systemName ?? "My Build");
      const body = `Just wanted to share my ${systemName} setup with the community. Happy to answer questions about the build!`;
      navigate(`/community-hub?modal=create&type=build-update&title=${encodeURIComponent(`Build reveal: ${systemName}`)}&body=${encodeURIComponent(body)}`);
      return { success: true };
    },
  },

  // ── Build & System ──
  run_diagnosis: {
    icon: "ri-stethoscope-line",
    color: "#22c55e",
    handler: (_, navigate) => {
      navigate("/rigs?action=diagnose");
      return { success: true };
    },
  },
  add_upgrade: {
    icon: "ri-arrow-up-circle-line",
    color: "#e8a020",
    handler: (_, navigate) => {
      navigate("/upgrade-planner");
      return { success: true };
    },
  },
  suggest_upgrade: {
    icon: "ri-arrow-up-circle-line",
    color: "#f97316",
    handler: (params, navigate) => {
      const query = new URLSearchParams();
      query.set("intent", "upgrade");
      if (params.context) query.set("context", String(params.context));
      if (params.systemId) query.set("systemId", String(params.systemId));
      navigate(`/component-wizard?${query.toString()}`);
      return { success: true };
    },
  },
  log_build_milestone: {
    icon: "ri-book-open-line",
    color: "var(--color-learn)",
    handler: (params, navigate) => {
      const query = new URLSearchParams();
      if (params.milestone) query.set("milestone", String(params.milestone));
      if (params.systemId) query.set("systemId", String(params.systemId));
      navigate(`/build-journal?${query.toString()}`);
      return { success: true };
    },
  },
  run_cable_check: {
    icon: "ri-git-branch-line",
    color: "#f97316",
    handler: (_, navigate) => {
      navigate("/cable-checker");
      return { success: true };
    },
  },

  // ── Travel ──
  create_trip: {
    icon: "ri-road-map-line",
    color: "#0891b2",
    handler: (_, navigate) => {
      navigate("/trip-mode");
      return { success: true };
    },
  },
  add_trip_stop: {
    icon: "ri-map-pin-add-line",
    color: "#38bdf8",
    handler: (params, navigate) => {
      const location = String(params.location ?? "");
      const lat = String(params.lat ?? "");
      const lon = String(params.lon ?? "");
      const nights = String(params.nights ?? "3");
      navigate(`/trip-planner?addStop=${encodeURIComponent(location)}&lat=${lat}&lon=${lon}&nights=${nights}`);
      return { success: true };
    },
  },
  check_trip_viability: {
    icon: "ri-road-map-line",
    color: "#f97316",
    handler: (params, navigate) => {
      const location = String(params.location ?? "");
      navigate(`/trip-mode?destination=${encodeURIComponent(location)}`);
      return { success: true };
    },
  },
  draft_trip_plan: {
    icon: "ri-route-line",
    color: "#38bdf8",
    handler: (_, navigate) => {
      navigate("/trip-planner");
      return { success: true };
    },
  },
  compare_destinations: {
    icon: "ri-bar-chart-horizontal-line",
    color: "#f97316",
    handler: (_, navigate) => {
      navigate("/trip-mode?compare=true");
      return { success: true };
    },
  },

  // ── Learn ──
  view_learn_section: {
    icon: "ri-book-open-line",
    color: "var(--color-learn)",
    handler: (params, navigate) => {
      const section = String(params.section ?? "electrical-basics");
      navigate(`/${section}`);
      return { success: true };
    },
  },
  bookmark_learn_section: {
    icon: "ri-bookmark-line",
    color: "var(--color-learn)",
    handler: (params, navigate) => {
      const section = String(params.section ?? "");
      const page = String(params.page ?? "");
      navigate(`/${page}?bookmark=${encodeURIComponent(section)}`);
      return { success: true };
    },
  },
  ask_about_component: {
    icon: "ri-cpu-line",
    color: "#0891b2",
    handler: (params, navigate) => {
      const component = String(params.component ?? "");
      navigate(`/component-wizard?focus=${encodeURIComponent(component)}`);
      return { success: true };
    },
  },

  // ── Health & Monitoring ──
  check_in: {
    icon: "ri-battery-charge-line",
    color: "#22c55e",
    handler: (_, navigate) => {
      navigate("/rigs?action=checkin");
      return { success: true };
    },
  },
  add_load: {
    icon: "ri-plug-2-line",
    color: "#6b7c6e",
    handler: (_, navigate) => {
      navigate("/rigs");
      return { success: true };
    },
  },
  update_location: {
    icon: "ri-map-pin-line",
    color: "#0891b2",
    handler: (_, navigate) => {
      navigate("/rigs?action=location");
      return { success: true };
    },
  },
  share_build: {
    icon: "ri-share-line",
    color: "#6b7c6e",
    handler: (_, navigate) => {
      navigate("/rigs?action=share");
      return { success: true };
    },
  },
  view_health: {
    icon: "ri-heart-pulse-line",
    color: "#ef4444",
    handler: (_, navigate) => {
      navigate("/rigs");
      return { success: true };
    },
  },
  view_loads: {
    icon: "ri-plug-2-line",
    color: "#6b7c6e",
    handler: (_, navigate) => {
      navigate("/rigs");
      return { success: true };
    },
  },
  view_components: {
    icon: "ri-cpu-line",
    color: "#0891b2",
    handler: (_, navigate) => {
      navigate("/rigs");
      return { success: true };
    },
  },
  view_kb: {
    icon: "ri-book-open-line",
    color: "#6b7c6e",
    handler: (params, navigate) => {
      navigate(`/support-hub?kb=${params.id || ""}`);
      return { success: true };
    },
  },

  // ── GTD & Productivity ──
  open_gtd_inbox: {
    icon: "ri-inbox-line",
    color: "#f97316",
    handler: (_, navigate) => {
      navigate("/project-hub");
      setTimeout(() => window.dispatchEvent(new CustomEvent("offgrid:open-gtd-inbox")), 300);
      return { success: true };
    },
  },
  open_weekly_review: {
    icon: "ri-refresh-line",
    color: "var(--color-learn)",
    handler: (_, navigate) => {
      navigate("/tasks?action=weekly-review");
      return { success: true };
    },
  },
  open_focus_mode: {
    icon: "ri-focus-3-line",
    color: "#22c55e",
    handler: (_, navigate) => {
      navigate("/tasks");
      return { success: true };
    },
  },
  capture_idea: {
    icon: "ri-lightbulb-line",
    color: "#e8a020",
    handler: async (params, navigate, userId) => {
      const text = String(params.text ?? "");
      if (text) {
        const item: GTDItem = {
          id: `cap-${Date.now()}`,
          item_type: "inbox",
          text,
          capture_type: "idea",
          processed: false,
          created_at: new Date().toISOString(),
        };
        // Cloud if logged in, localStorage otherwise
        await saveGTDItemToCloud(userId ?? null, item);
        // Also maintain localStorage for immediate UI reactivity
        try {
          const raw = localStorage.getItem("offgrid_gtd_inbox");
          const items = safeParseJson(raw, [] as Array<Record<string, unknown>>);
          items.unshift({ id: item.id, text, type: "idea", processed: false, created_at: item.created_at });
          localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(items));
        } catch { /* ignore */ }
      }
      navigate("/project-hub");
      return { success: true, message: text ? `Captured: "${text}"` : "Inbox opened" };
    },
  },

  // ── Maintenance ──
  open_service_schedule: {
    icon: "ri-calendar-check-line",
    color: "#22c55e",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=service` : "/rigs");
      return { success: true };
    },
  },
  open_fuel_log: {
    icon: "ri-gas-station-line",
    color: "#f59e0b",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=fuel` : "/rigs");
      return { success: true };
    },
  },
  open_expense_log: {
    icon: "ri-receipt-line",
    color: "#6366f1",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=expenses` : "/rigs");
      return { success: true };
    },
  },
  open_warranty_tracker: {
    icon: "ri-shield-check-line",
    color: "#22c55e",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=warranty` : "/rigs");
      return { success: true };
    },
  },
  open_cost_dashboard: {
    icon: "ri-money-dollar-circle-line",
    color: "#e8a020",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=costs` : "/rigs");
      return { success: true };
    },
  },
  log_fuel: {
    icon: "ri-gas-station-line",
    color: "#f59e0b",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=fuel&action=add` : "/rigs");
      return { success: true };
    },
  },
  log_expense: {
    icon: "ri-receipt-line",
    color: "#6366f1",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      navigate(systemId ? `/rigs/${systemId}?tab=maintenance&subtab=expenses&action=add` : "/rigs");
      return { success: true };
    },
  },

  // ── GTD Capture from Watt ──
  gtd_capture_task: {
    icon: "ri-checkbox-circle-line",
    color: "#22c55e",
    handler: async (params, _navigate, userId) => {
      const item: GTDItem = {
        id: `cap_watt_task_${Date.now()}`,
        item_type: "inbox",
        text: String(params.text ?? ""),
        capture_type: "task",
        processed: false,
        created_at: new Date().toISOString(),
      };
      await saveGTDItemToCloud(userId ?? null, item);
      try {
        const raw = localStorage.getItem("offgrid_gtd_inbox");
        const items = safeParseJson(raw, [] as Array<Record<string, unknown>>);
        items.unshift({
          id: item.id,
          text: item.text,
          type: "task",
          processed: false,
          created_at: item.created_at,
        });
        localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(items));
        window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_gtd_inbox" }));
      } catch { /* ignore */ }
      return { success: true, message: "Added to your task inbox" };
    },
  },
  gtd_capture_part: {
    icon: "ri-shopping-cart-line",
    color: "#8b5cf6",
    handler: async (params, _navigate, userId) => {
      const item: GTDItem = {
        id: `cap_watt_part_${Date.now()}`,
        item_type: "inbox",
        text: String(params.text ?? ""),
        capture_type: "part",
        processed: false,
        created_at: new Date().toISOString(),
      };
      await saveGTDItemToCloud(userId ?? null, item);
      try {
        const raw = localStorage.getItem("offgrid_gtd_inbox");
        const items = safeParseJson(raw, [] as Array<Record<string, unknown>>);
        items.unshift({
          id: item.id,
          text: item.text,
          type: "part",
          processed: false,
          created_at: item.created_at,
        });
        localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(items));
        window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_gtd_inbox" }));
      } catch { /* ignore */ }
      return { success: true, message: "Added to your shopping list" };
    },
  },
  gtd_capture_decision: {
    icon: "ri-scales-3-line",
    color: "#ef4444",
    handler: async (params, _navigate, userId) => {
      const item: GTDItem = {
        id: `cap_watt_dec_${Date.now()}`,
        item_type: "inbox",
        text: String(params.text ?? ""),
        capture_type: "decision",
        processed: false,
        created_at: new Date().toISOString(),
      };
      await saveGTDItemToCloud(userId ?? null, item);
      try {
        const raw = localStorage.getItem("offgrid_gtd_inbox");
        const items = safeParseJson(raw, [] as Array<Record<string, unknown>>);
        items.unshift({
          id: item.id,
          text: item.text,
          type: "decision",
          processed: false,
          created_at: item.created_at,
        });
        localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(items));
        window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_gtd_inbox" }));
      } catch { /* ignore */ }
      return { success: true, message: "Decision captured to inbox" };
    },
  },

  // ── Feature Discovery ──
  discover_features: {
    icon: "ri-apps-2-line",
    color: "#1a5c3a",
    handler: (params, navigate) => {
      const category = String(params.category ?? "");
      const search = String(params.search ?? "");
      const query = new URLSearchParams();
      if (category) query.set("category", category);
      if (search) query.set("search", search);
      navigate(`/features${query.toString() ? "?" + query.toString() : ""}`);
      return { success: true };
    },
  },
  show_feature: {
    icon: "ri-apps-2-line",
    color: "#1a5c3a",
    handler: (params, navigate) => {
      const featureId = String(params.featureId ?? "");
      navigate(`/features?highlight=${featureId}`);
      return { success: true };
    },
  },

  // ── Auto-populate rig ──
  auto_populate_rig: {
    icon: "ri-database-2-line",
    color: "#0891b2",
    handler: (params, navigate) => {
      const systemId = String(params.systemId ?? "");
      const make = String(params.make ?? "");
      const model = String(params.model ?? "");
      const year = String(params.year ?? "");
      const inline = params.inline === true;

      if (inline) {
        // Inline mode: dispatch event to update rig without navigation
        window.dispatchEvent(new CustomEvent("watt:apply-vehicle-defaults", {
          detail: { systemId, make, model, year, defaults: params.defaults },
        }));
        return { success: true, message: "Vehicle defaults applied" };
      }

      const query = new URLSearchParams();
      if (systemId) query.set("systemId", systemId);
      if (make) query.set("make", make);
      if (model) query.set("model", model);
      if (year) query.set("year", year);
      navigate(`/rigs?action=auto-populate&${query.toString()}`);
      return { success: true, message: "Opening rig auto-populate..." };
    },
  },

  // ── Select vehicle model (conversation-only, no navigation) ──
  select_vehicle_model: {
    icon: "ri-caravan-line",
    color: "#1a5c3a",
    handler: (params) => {
      window.dispatchEvent(new CustomEvent("watt:select-vehicle-model", {
        detail: { make: params.make, model: params.model, year: params.year },
      }));
      return { success: true, message: `Selected ${params.make} ${params.model}` };
    },
  },
};

export function getActionMeta(actionId: string): { icon: string; color: string } {
  return ACTION_REGISTRY[actionId] ?? { icon: "ri-arrow-right-line", color: "#6b7c6e" };
}

export async function executeAction(
  actionId: string,
  params: Record<string, unknown>,
  navigate: NavigateFunction,
  userId?: string | null
): Promise<ActionResult> {
  const entry = ACTION_REGISTRY[actionId];
  if (!entry) return { success: false, message: `Unknown action: ${actionId}` };
  try {
    return await entry.handler(params, navigate, userId);
  } catch (err) {
    return { success: false, message: String(err) };
  }
}

// ── Cross-domain action helpers ────────────────────────────────────────────

/** Quick handoff: from any domain to community post creation */
export function handoffToCommunity(navigate: NavigateFunction, opts: {
  type?: string;
  title?: string;
  body?: string;
  tags?: string;
}) {
  return executeAction("create_community_post", opts, navigate);
}

/** Quick handoff: from any domain to trip viability check */
export function handoffToTripMode(navigate: NavigateFunction, destination: string) {
  return executeAction("check_trip_viability", { location: destination }, navigate);
}

/** Quick handoff: from any domain to learn section */
export function handoffToLearn(navigate: NavigateFunction, section: string) {
  return executeAction("view_learn_section", { section }, navigate);
}

/** Quick handoff: from any domain to support ticket */
export function handoffToSupport(navigate: NavigateFunction, opts: {
  category?: string;
  description?: string;
  systemId?: string;
}) {
  return executeAction("create_support_ticket", opts, navigate);
}

/** Quick handoff: trigger auto-populate for a rig from manufacturer data */
export function handoffToAutoPopulate(navigate: NavigateFunction, opts: {
  systemId: string;
  make?: string;
  model?: string;
  year?: string;
}) {
  return executeAction("auto_populate_rig", opts, navigate);
}
