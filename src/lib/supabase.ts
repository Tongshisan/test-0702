import { createClient, type Session, type User } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

// ── App version — bump this to evict stale sessions on deploy ──────────────
const APP_VERSION = "3158";
const APP_VERSION_KEY = "offgrid_app_version";
const AUTH_STORAGE_KEY = "diy-offgrid-auth";

// ── Stale session eviction: wipe auth + wizard state on version mismatch ───
function evictStaleSessionIfNeeded(): void {
  try {
    const stored = localStorage.getItem(APP_VERSION_KEY);
    if (stored !== APP_VERSION) {
      // Wipe localStorage auth keys
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith("sb-") || k === AUTH_STORAGE_KEY || k.startsWith("supabase."))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem("offgrid_guest_wizard_draft");
      localStorage.removeItem("offgrid_remember_me");

      // IMPORTANT: On preview/readdy.ai domains, auth is stored in sessionStorage.
      // Never wipe sessionStorage auth keys on preview domains — it kills the session.
      const isPreview = typeof window !== "undefined" && window.location.hostname.includes("readdy.ai");
      if (!isPreview) {
        try {
          const ssKeys: string[] = [];
          for (let i = 0; i < sessionStorage.length; i++) {
            const k = sessionStorage.key(i);
            if (
              k &&
              (k.startsWith("sb-") ||
                k === AUTH_STORAGE_KEY ||
                k.startsWith("supabase.") ||
                k === "__dev_jwt_cache__")
            ) {
              ssKeys.push(k);
            }
          }
          ssKeys.forEach((k) => sessionStorage.removeItem(k));
        } catch { /* ignore */ }
      }

      localStorage.setItem(APP_VERSION_KEY, APP_VERSION);
    }
  } catch {
    // localStorage unavailable — ignore
  }
}

evictStaleSessionIfNeeded();

// ── Preview / Dev Auto-Login ────────────────────────────────────────────────
const IS_LOCALHOST =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const DEV_LOGIN_REQUESTED =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("dev_login") === "true";

const DEV_JWT_CACHE_KEY = "__dev_jwt_cache__";

async function fetchDevJWT(): Promise<string | null> {
  try {
    const cached = sessionStorage.getItem(DEV_JWT_CACHE_KEY);
    if (cached) {
      const payload = JSON.parse(atob(cached.split(".")[1]));
      if (payload.exp && payload.exp * 1000 > Date.now() + 5 * 60 * 1000) {
        return cached;
      }
    }
    const res = await fetch(`${supabaseUrl}/functions/v1/dev-signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) return null;
    const { token } = await res.json();
    if (token) sessionStorage.setItem(DEV_JWT_CACHE_KEY, token);
    return token ?? null;
  } catch {
    return null;
  }
}

async function ensureDevSession(client: ReturnType<typeof createClient>) {
  const {
    data: { session },
  } = await client.auth.getSession();
  if (session) return;

  const token = await fetchDevJWT();
  if (!token) return;

  await client.auth.setSession({ access_token: token, refresh_token: token });
}

// ── Determine storage backend: sessionStorage on preview, localStorage on prod
const IS_PREVIEW_DOMAIN =
  typeof window !== "undefined" && window.location.hostname.includes("readdy.ai");

const authStorage = IS_PREVIEW_DOMAIN
  ? {
      getItem: (key: string) => sessionStorage.getItem(key),
      setItem: (key: string, value: string) => sessionStorage.setItem(key, value),
      removeItem: (key: string) => sessionStorage.removeItem(key),
    }
  : undefined; // undefined = default localStorage

// ── Safe client creation ────────────────────────────────────────────────────
// Wrap in try-catch so a preview-sandbox or dependency failure does not
// hard-crash the entire module graph. If creation fails we export a minimal
// safe stub so the app can still render (even if data features are broken).
let supabaseInstance: ReturnType<typeof createClient>;

try {
  supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
      storageKey: AUTH_STORAGE_KEY,
      flowType: "pkce",
      ...(authStorage ? { storage: authStorage } : {}),
    },
  });
} catch (err) {
  // eslint-disable-next-line no-console
  console.error("[Supabase] Client creation failed — using safe stub:", err);

  // Minimal stub so imports do not crash downstream components
  const noop = () => Promise.resolve({ data: null, error: null });
  const chain = () => ({
    select: chain,
    eq: chain,
    neq: chain,
    gt: chain,
    gte: chain,
    lt: chain,
    lte: chain,
    like: chain,
    ilike: chain,
    in: chain,
    is: chain,
    not: chain,
    or: chain,
    and: chain,
    order: chain,
    limit: chain,
    range: chain,
    maybeSingle: noop,
    single: noop,
    insert: noop,
    upsert: noop,
    update: noop,
    delete: noop,
  });

  supabaseInstance = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
      signOut: async () => ({ error: null }),
      signInWithOAuth: async () => ({
        error: new Error("Supabase unavailable in preview sandbox"),
        data: { url: "" },
      }),
      signInWithPassword: async () => ({
        error: new Error("Supabase unavailable in preview sandbox"),
        data: { user: null, session: null },
      }),
      signUp: async () => ({
        error: new Error("Supabase unavailable in preview sandbox"),
        data: { user: null, session: null },
      }),
      resetPasswordForEmail: async () => ({
        error: new Error("Supabase unavailable in preview sandbox"),
        data: {},
      }),
    },
    from: chain,
    rpc: async () => ({ data: null, error: null }),
    storage: {
      from: () => ({
        upload: noop,
        download: noop,
        getPublicUrl: () => ({ data: { publicUrl: "" } }),
        list: noop,
        remove: noop,
      }),
    },
    channel: () => ({
      on: () => ({ subscribe: () => ({ unsubscribe: () => {} }) }),
      subscribe: () => {},
      unsubscribe: () => {},
    }),
    removeChannel: () => {},
    removeAllChannels: () => {},
  } as unknown as ReturnType<typeof createClient>;
}

export const supabase = supabaseInstance;

// ── Safe session wrapper — catches the infamous 'hasAuth' crash in Supabase JS client
// when the auth module is in a transient state (e.g. during init or race conditions).
export async function safeGetSession(): Promise<{ data: { session: Session | null }; error: null }> {
  try {
    const result = await supabase.auth.getSession();
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("hasAuth") || msg.includes("undefined")) {
      console.warn("[safeGetSession] Supabase auth transient error — returning null session:", msg);
    } else {
      console.warn("[safeGetSession] Supabase auth error:", msg);
    }
    return { data: { session: null }, error: null };
  }
}

// ── Safe user validation — catches the same 'hasAuth' crash on getUser()
export async function safeGetUser(): Promise<{ data: { user: User | null }; error: null }> {
  try {
    const result = await supabase.auth.getUser();
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("hasAuth") || msg.includes("undefined")) {
      console.warn("[safeGetUser] Supabase auth transient error — returning null user:", msg);
    } else {
      console.warn("[safeGetUser] Supabase auth error:", msg);
    }
    return { data: { user: null }, error: null };
  }
}

// Only auto-login when explicitly requested via ?dev_login=true AND on localhost only
if (IS_LOCALHOST && !IS_PREVIEW_DOMAIN && DEV_LOGIN_REQUESTED) {
  ensureDevSession(supabase);
}

export type UserRole = "admin" | "pro" | "free" | "convoy";

export type FunctionalRole = "mod_community" | "qa" | "tester" | "fact_checker" | "spec_reviewer";

export type ModRole = FunctionalRole;

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  roles: FunctionalRole[];
  created_at: string;
  updated_at: string;
  onboarding_completed: boolean | null;
  community_points_total?: number | null;
  contributor_level?: string | null;
  warning_count?: number | null;
  is_suspended?: boolean | null;
  muted_until?: string | null;
  tester_available?: boolean | null;
}

export function hasModRole(profile: Profile | null, role: FunctionalRole): boolean {
  if (!profile) return false;
  if (profile.role === "admin") return true;
  return (profile.roles ?? []).includes(role);
}

export function isAnyMod(profile: Profile | null): boolean {
  if (!profile) return false;
  if (profile.role === "admin") return true;
  return (profile.roles ?? []).length > 0;
}

export function isCommunityMod(profile: Profile | null): boolean {
  return hasModRole(profile, "mod_community");
}

export function isQAReviewer(profile: Profile | null): boolean {
  return hasModRole(profile, "qa");
}

export function isTester(profile: Profile | null): boolean {
  return hasModRole(profile, "tester");
}