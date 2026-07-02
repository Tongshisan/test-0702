import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase, safeGetSession, safeGetUser } from "@/lib/supabase";
import type { Profile } from "@/lib/supabase";
import { migrateLocalStorageToSupabase } from "@/lib/systemData";
import { migrateLoadProfilesToSupabase } from "@/pages/rig-hub/loads/data";
import { backfillLoadProfilesForUser } from "@/lib/loadProfileBackfill";
import { useToast } from "@/contexts/ToastContext";
import { savePalette, PALETTES, applyPalette, loadSavedPaletteId, resolvePaletteById } from "@/lib/palette";
import { REGIONAL_THEMES } from "@/lib/themeLocale";
import { ga4Login } from "@/lib/ga4";
import { safeParseJson } from "@/lib/safeStorage";
import { refreshSnapshot } from "@/lib/wattSnapshot";

const GUEST_PREVIEW_KEY = "watt_preview_data";
const GUEST_REGION_KEY = "guest_region";
const GUEST_RIG_MIGRATION_KEY = "offgrid_guest_rig_needs_migration";

async function migrateGuestPreviewToSupabase(userId: string, sessionUser: User) {
  try {
    const raw = sessionStorage.getItem(GUEST_PREVIEW_KEY);
    if (!raw) return;
    const preview = safeParseJson(raw, null) as Record<string, unknown> | null;
    if (!preview?.name || !preview?.type) return;

    const { name, type, region, season, loads, sizing } = preview as {
      name: string; type: string;
      region: { label: string; country: string; lat: number; lon: number; sunHours: number } | null;
      season: string[]; loads: Array<{ id: string; label: string; watts: number; hours: number; isAc: boolean }>;
      sizing: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
    };

    const { data: existingSystems } = await supabase
      .from("saved_systems")
      .select("id")
      .eq("user_id", userId)
      .limit(1);
    if (existingSystems && existingSystems.length > 0) {
      sessionStorage.removeItem(GUEST_PREVIEW_KEY);
      sessionStorage.removeItem(GUEST_REGION_KEY);
      return;
    }

    const now = new Date().toISOString();
    const systemId = crypto.randomUUID();
    const locId = crypto.randomUUID();

    const { SYSTEM_TYPE_META } = await import("@/lib/systemData");
    const meta = SYSTEM_TYPE_META[type] ?? SYSTEM_TYPE_META.van;

    const system = {
      id: systemId,
      user_id: userId,
      name,
      type,
      color: meta.color ?? "#1a5c3a",
      voltage: 12,
      power_mode: "ac-dc",
      vehicle_make: null,
      vehicle_model: null,
      vehicle_year: null,
      vehicle_color: null,
      alternator: null,
      existing_components: {
        battery: { brand: "Recommended", model: `${sizing.batteryAh}Ah LiFePO4`, ah: sizing.batteryAh, qty: 1, chemistry: "lifepo4", voltage_v: 12 },
        panels: { brand: "Recommended", model: `${sizing.solarW}W Array`, watts: sizing.solarW, qty: 1, voc: null, isc: null },
        inverter: null,
        mppt: null,
        dcdc: null,
      },
      location_profile_ids: [locId],
      active_location_profile_id: locId,
      photo_url: null,
      sort_order: 0,
      build_status: "planning",
      primary_use: "weekend",
      location_hint: null,
      autonomy_days: 2,
      created_at: now,
      updated_at: now,
      vehicle_length_cm: null,
      vehicle_height_cm: null,
      vehicle_width_cm: null,
      vehicle_weight_kg: null,
      manufacturer_brand: null,
      manufacturer_model: null,
      manufacturer_model_id: null,
      manufacturer_year: null,
      rig_origin: null,
      motto: null,
    };

    const location = {
      id: locId,
      system_id: systemId,
      user_id: userId,
      name: "Home Base",
      location_name: region?.label ?? "My Location",
      lat: region?.lat ?? null,
      lon: region?.lon ?? null,
      country: region?.country ?? "AU",
      selected_seasons: season?.length ? season : ["summer", "autumn", "winter", "spring"],
      avg_sun_hours: sizing.sunHours,
      tilt: 15,
      roof_direction: 0,
      shade_risk: "medium",
      selected_mount: "roof_fixed",
      selected_charging: ["solar"],
      installation_zones: [],
      autonomy_days: 2,
      created_at: now,
      updated_at: now,
    };

    await supabase.from("saved_systems").insert(system);
    await supabase.from("location_profiles").insert(location);
    // Canonical source: load_profiles table (system_loads is deprecated)
    await supabase.from("load_profiles").upsert({
      id: crypto.randomUUID(),
      user_id: userId,
      system_id: systemId,
      name: "Guest preview loads",
      dc_loads: loads.filter((l) => !l.isAc).map((l) => ({
        id: crypto.randomUUID(),
        presetId: l.id,
        label: l.label,
        icon: "ri-plug-line",
        watts: l.watts,
        hoursPerDay: l.hours,
        qty: 1,
        type: "dc",
        category: "DC",
        enabled: true,
      })),
      ac_loads: loads.filter((l) => l.isAc).map((l) => ({
        id: crypto.randomUUID(),
        presetId: l.id,
        label: l.label,
        icon: "ri-plug-line",
        watts: l.watts,
        hoursPerDay: l.hours,
        qty: 1,
        type: "ac",
        category: "AC",
        enabled: true,
      })),
      created_at: now,
      updated_at: now,
    }, { onConflict: "id" });

    sessionStorage.removeItem(GUEST_PREVIEW_KEY);
    sessionStorage.removeItem(GUEST_REGION_KEY);
    sessionStorage.setItem("offgrid_preview_migrated", "1");
  } catch (err) {
    console.error("Failed to migrate guest preview:", err);
  }
}

async function migrateGuestWizardRig(userId: string): Promise<number> {
  try {
    const needsMigration = localStorage.getItem(GUEST_RIG_MIGRATION_KEY) === "1";
    if (!needsMigration) return 0;

    const count = await migrateLocalStorageToSupabase(userId);
    if (count > 0) {
      localStorage.removeItem(GUEST_RIG_MIGRATION_KEY);
      window.dispatchEvent(new CustomEvent("offgrid:rig-migration-complete", { detail: { count, userId } }));
    }
    return count;
  } catch (err) {
    console.error("Guest wizard rig migration failed:", err);
    return 0;
  }
}

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  /** True once auth is stable — safe to run RLS-gated queries */
  authReady: boolean;
  /** True when user is anonymous (guest auto-signed-in) */
  isAnonymous: boolean;
  signInWithOtpCode: (email: string, options?: { shouldCreateUser?: boolean }) => Promise<{ error: string | null }>;
  checkEmailRegistered: (email: string) => Promise<{ exists: boolean; error: string | null }>;
  verifyOtpCode: (email: string, token: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signInAnonymously: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const { showToast } = useToast();
  const lastWelcomedUserId = useRef<string | null>(null);
  const sessionValidatingRef = useRef(false);
  const initCompleteRef = useRef(false);

  const isValidUser = useCallback((u: User | null | undefined): u is User => {
    if (!u) return false;
    if (typeof u.id !== "string" || u.id.length < 10) return false;
    return true;
  }, []);

  const fetchProfile = useCallback(async (uid: string, userEmail?: string, userMeta?: Record<string, unknown>): Promise<Profile | null> => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", uid)
      .maybeSingle();

    // If the auth token itself is invalid, the query will return an auth error.
    // This is a STALE session — return a sentinel so the caller can force sign-out.
    if (error && (error.message?.includes("JWT") || error.message?.includes("auth") || error.code === "PGRST301")) {
      console.warn("[auth] Profile fetch failed with auth error — stale session:", error.message);
      return "__STALE_SESSION__" as unknown as Profile;
    }

    if (data) {
      const now = new Date();
      const bannedUntil = data.banned_until ? new Date(data.banned_until) : null;
      const suspendedUntil = data.suspended_until ? new Date(data.suspended_until) : null;

      if (bannedUntil && bannedUntil > now) {
        await supabase.auth.signOut({ scope: "global" });
        showToast("Your account has been suspended. Contact support if you believe this is an error.", "error", "Account suspended");
        setUser(null);
        setProfile(null);
        setSession(null);
        return null;
      }

      if (suspendedUntil && suspendedUntil > now) {
        await supabase.auth.signOut({ scope: "global" });
        const daysLeft = Math.ceil((suspendedUntil.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        showToast(`Your account is suspended for ${daysLeft} more day${daysLeft !== 1 ? "s" : ""}. Contact support if you believe this is an error.`, "error", "Account suspended");
        setUser(null);
        setProfile(null);
        setSession(null);
        return null;
      }
    }

    const googleAvatar = (userMeta?.avatar_url ?? userMeta?.picture ?? null) as string | null;

    // Extract real name from Google OAuth metadata — never use raw email prefix for Google users
    const googleName = (userMeta?.full_name as string)
                    || (userMeta?.name as string)
                    || (userMeta?.given_name as string)
                    || null;

    if (data) {
      // Check if we should sync display_name from Google (only if current name looks auto-generated)
      const currentName = (data as Profile).display_name ?? "";
      const emailPrefix = (userEmail ?? "").split("@")[0] ?? "";
      const isAutoGenerated = !currentName || currentName === emailPrefix;

      const updates: Record<string, unknown> = {};

      if (googleAvatar && googleAvatar !== (data as Profile).avatar_url) {
        updates.avatar_url = googleAvatar;
      }

      if (googleName && isAutoGenerated) {
        updates.display_name = googleName;
      }

      if (Object.keys(updates).length > 0) {
        const { data: updated } = await supabase
          .from("profiles")
          .update(updates)
          .eq("id", uid)
          .select()
          .maybeSingle();
        if (updated) {
          setProfile(updated as Profile);
          const remotePalette = (updated as Profile & { theme_palette?: string }).theme_palette;
          if (remotePalette && remotePalette !== loadSavedPaletteId()) {
            const resolvedPal = resolvePaletteById(remotePalette);
            if (resolvedPal) {
              savePalette(remotePalette);
              applyPalette(resolvedPal);
            }
            const matchingTheme = REGIONAL_THEMES.find((t) => t.paletteId === remotePalette);
            if (matchingTheme) localStorage.setItem("offgrid-theme-concept", matchingTheme.id);
          }
          return updated as Profile;
        }
      }

      const remotePalette = (data as Profile & { theme_palette?: string }).theme_palette;
      if (remotePalette && remotePalette !== loadSavedPaletteId()) {
        const resolvedPal = resolvePaletteById(remotePalette) ?? PALETTES[0];
        savePalette(remotePalette);
        applyPalette(resolvedPal);
        const matchingTheme = REGIONAL_THEMES.find((t) => t.paletteId === remotePalette);
        if (matchingTheme) localStorage.setItem("offgrid-theme-concept", matchingTheme.id);
      }
      setProfile(data as Profile);
      return data as Profile;
    }

    const email = userEmail ?? "";
    // Use Google metadata name if available, otherwise fall back to email prefix
    const display_name = googleName || email.split("@")[0] || "User";

    // ── Duplicate email trap ──────────────────────────────────────────────
    // Before creating a new profile, check if another profile already exists
    // with this email under a different auth user. This prevents data 
    // contamination when Google OAuth creates a separate identity.
    let duplicateProfile: { id: string; display_name: string | null; role: string } | null = null;
    if (email) {
      try {
        const { data: dups } = await supabase
          .from("profiles")
          .select("id, display_name, role")
          .eq("email", email)
          .neq("id", uid)
          .limit(1);
        if (dups && dups.length > 0) {
          duplicateProfile = dups[0] as typeof duplicateProfile;
        }
      } catch { /* silent */ }
    }
    // If a duplicate exists, show a toast warning but DON'T block the flow —
    // the user might be intentionally switching methods. The Account Settings
    // page will show a persistent warning banner they can act on.
    if (duplicateProfile) {
      showToast(
        `Another account already exists with ${email}. Go to Profile > Account Settings to merge or resolve.`,
        "warning",
        "Account conflict detected"
      );
    }

    let referredBy: string | null = null;
    let referralCode: string | null = null;
    try {
      referralCode = sessionStorage.getItem("offgrid_referral_code");
      if (referralCode) {
        const { data: referrer } = await supabase
          .from("profiles")
          .select("id")
          .eq("referral_code", referralCode)
          .maybeSingle();
        if (referrer?.id && referrer.id !== uid) {
          referredBy = referrer.id as string;
        }
        sessionStorage.removeItem("offgrid_referral_code");
      }
    } catch { /* noop */ }

    const { data: upserted } = await supabase
      .from("profiles")
      .upsert(
        { id: uid, email, display_name, role: "scout", avatar_url: googleAvatar ?? null, referred_by: referredBy },
        { onConflict: "id", ignoreDuplicates: true }
      )
      .select()
      .maybeSingle();

    if (referredBy && referralCode) {
      supabase.from("referral_conversions").insert({
        referrer_id: referredBy,
        referred_id: uid,
        referral_code: referralCode,
      }).then(() => {}).catch(() => {});
    }

    if (upserted) {
      setProfile(upserted as Profile);
      return upserted as Profile;
    }

    const { data: existing } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", uid)
      .maybeSingle();

    if (existing) {
      setProfile(existing as Profile);
      return existing as Profile;
    }

    return null;
  }, [showToast]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      const meta = user.user_metadata as Record<string, unknown> | undefined;
      await fetchProfile(user.id, user.email, meta);
    }
  }, [user, fetchProfile]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && !sessionValidatingRef.current) {
        sessionValidatingRef.current = true;
        safeGetSession().then(({ data: { session: s } }) => {
          if (s?.user && isValidUser(s.user)) {
            setSession(s);
            setUser(s.user);
            setAuthReady(true);
          }
          sessionValidatingRef.current = false;
        }).catch(() => { sessionValidatingRef.current = false; });
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleBeforeUnload = () => {
      try {
        const remember = localStorage.getItem("offgrid_remember_me");
        if (remember === "false") {
          supabase.auth.signOut({ scope: "local" });
        }
      } catch { /* noop */ }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    const initSession = async () => {
      try {
        const { data: { session: s } } = await safeGetSession();

        if (s && s.expires_at) {
          const nowSecs = Math.floor(Date.now() / 1000);
          if (s.expires_at < nowSecs) {
            const { data: refreshed } = await supabase.auth.refreshSession();
            if (refreshed.session) {
              setLoading(false);
              return;
            }
            await supabase.auth.signOut({ scope: "local" });
            setLoading(false);
            setAuthReady(true);
            return;
          }
        }

        try {
          const remember = localStorage.getItem("offgrid_remember_me");
          if (remember === "false" && s) {
            await supabase.auth.signOut({ scope: "local" });
            setLoading(false);
            setAuthReady(true);
            return;
          }
        } catch { /* noop */ }

        if (s && isValidUser(s.user)) {
          const { data: userValidation, error: validationError } = await safeGetUser();

          if (validationError || !userValidation.user) {
            console.warn("[auth] Stored session token is stale — forcing sign-out");
            await supabase.auth.signOut({ scope: "global" });
            setUser(null);
            setSession(null);
            setAuthReady(true);
            setLoading(false);
            initCompleteRef.current = true;
            return;
          }

          // Token is valid — safe to set state and mark auth ready BEFORE fetching profile
          // so downstream data hooks (useActiveRig, useRigBriefing) can start loading immediately.
          setSession(s);
          setUser(s.user);
          setAuthReady(true);
          setLoading(false);

          // Fetch profile in background — never block authReady on this
          const meta = s.user.user_metadata as Record<string, unknown> | undefined;
          fetchProfile(s.user.id, s.user.email, meta).then((profileData) => {
            // If profile fetch returned the stale-session sentinel, sign out
            if ((profileData as unknown as string) === "__STALE_SESSION__") {
              console.warn("[auth] Profile fetch confirmed stale session — signing out");
              supabase.auth.signOut({ scope: "global" }).then(() => {
                setUser(null);
                setSession(null);
              });
              return;
            }

            // Track login analytics if this is a fresh session
            const hasTracked = sessionStorage.getItem(`offgrid_login_tracked_${s.user.id}`);
            if (!hasTracked) {
              sessionStorage.setItem(`offgrid_login_tracked_${s.user.id}`, "1");
              const isGoogle = s.user.app_metadata?.provider === "google" || s.user.identities?.some(i => i.provider === "google");
              ga4Login(isGoogle ? "google_oauth" : "email_otp", (profileData as Profile | null)?.role ?? "scout");
            }
          }).catch(() => { /* silent */ });

          initCompleteRef.current = true;
          return;
        }

        if (!s) {
          setLoading(false);
          setAuthReady(true);
        }
      } catch {
        setLoading(false);
        setAuthReady(true);
      }
      initCompleteRef.current = true;
    };

    initSession();

    const safetyTimer = setTimeout(() => {
      if (loading) {
        setAuthReady(true);
        setLoading(false);
      }
    }, 15000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, s) => {
        clearTimeout(safetyTimer);

        // Skip the very first INITIAL_SESSION event if initSession() already handled it.
        if (event === "INITIAL_SESSION" && initCompleteRef.current) {
          return;
        }

        // Validate user before trusting it — reject transient/invalid states
        const validUser = isValidUser(s?.user) ? s!.user : null;
        const validSession = validUser ? s : null;
        const anon = validUser?.is_anonymous ?? false;

        setSession(validSession);
        setUser(validUser);
        setIsAnonymous(anon);
        setLoading(false);

        // Only mark authReady when we have a CONFIRMED stable user, or confirmed guest
        if (event === "SIGNED_OUT" || event === "USER_DELETED") {
          setAuthReady(true);
          setProfile(null);
          lastWelcomedUserId.current = null;
          return;
        }

        if (validUser) {
          try {
            const pending = sessionStorage.getItem("offgrid_remember_me_pending");
            if (pending !== null) {
              localStorage.setItem("offgrid_remember_me", pending);
              sessionStorage.removeItem("offgrid_remember_me_pending");
            }
          } catch { /* noop */ }

          if (event === "SIGNED_IN") {
            window.scrollTo({ top: 0, behavior: "instant" });
            try { sessionStorage.removeItem("offgrid_demo_mode"); } catch { /* ignore */ }
            import("@/components/feature/NotificationToast").then(({ clearDemoNotifications }) => {
              clearDemoNotifications();
            }).catch(() => {});
          }

          // Mark authReady immediately so downstream data hooks can start loading.
          // Profile is fetched in background — never block authReady on this.
          setAuthReady(true);

          const meta = validUser.user_metadata as Record<string, unknown> | undefined;
          fetchProfile(validUser.id, validUser.email, meta).then((profileData) => {
            // If profile fetch returned the stale-session sentinel, sign out
            if ((profileData as unknown as string) === "__STALE_SESSION__") {
              console.warn("[auth] onAuthStateChange: stale session detected — signing out");
              supabase.auth.signOut({ scope: "global" }).then(() => {
                setUser(null);
                setSession(null);
                setProfile(null);
              });
              return;
            }

            if (event === "SIGNED_IN" && lastWelcomedUserId.current !== validUser.id) {
              lastWelcomedUserId.current = validUser.id;
              migrateGuestWizardRig(validUser.id);
              migrateLocalStorageToSupabase(validUser.id).catch(() => { /* silent */ });
              migrateLoadProfilesToSupabase(validUser.id).catch(() => { /* silent */ });
              migrateGuestPreviewToSupabase(validUser.id, validUser).catch(() => { /* silent */ });
              backfillLoadProfilesForUser(validUser.id).catch(() => { /* silent */ });

              const stillNeedsMigration = localStorage.getItem(GUEST_RIG_MIGRATION_KEY) === "1";
              if (!stillNeedsMigration) {
                window.dispatchEvent(new CustomEvent("offgrid:rig-migration-complete", { detail: { userId: validUser.id } }));
              }

              const name = (profileData as Profile | null)?.display_name ?? validUser.email?.split("@")[0] ?? "there";
              showToast(`Welcome back, ${name}!`, "success", "You're signed in — your rig is synced to the cloud.");
              supabase
                .from("profiles")
                .update({ last_login_at: new Date().toISOString() })
                .eq("id", validUser.id)
                .then(() => {});
              setTimeout(() => {
                try {
                  const activeRigId = localStorage.getItem("offgrid_active_rig_id");
                  if (activeRigId) refreshSnapshot(activeRigId);
                } catch { /* ignore */ }
              }, 3000);

              detectLoginAnomaly(validUser.id);
              const isGoogle = validUser.app_metadata?.provider === "google" || validUser.identities?.some(i => i.provider === "google");
              logSecurityEvent(
                "login",
                isGoogle ? "Signed in with Google OAuth" : "Signed in with email OTP",
                "info"
              );
              const loginMethod = isGoogle ? "google_oauth" : "email_otp";
              const loginTier = (profileData as Profile | null)?.role ?? "scout";
              ga4Login(loginMethod, loginTier);
            }

            // Also handle TOKEN_REFRESHED here — profile may need update if metadata changed
            if (event === "TOKEN_REFRESHED" && profileData) {
              const googleAvatar = (meta?.avatar_url ?? meta?.picture ?? null) as string | null;
              if (googleAvatar && googleAvatar !== profileData.avatar_url) {
                refreshProfile();
              }
            }
          }).catch(() => { /* silent */ });
        } else {
          setProfile(null);
          lastWelcomedUserId.current = null;
          setAuthReady(true);
        }
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithGoogle = async () => {
    // Temporarily disabled — coming soon
    return { error: null };
  };

  const signInAnonymously = async (): Promise<{ error: string | null }> => {
    try {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        console.error("[auth] Anonymous sign-in failed:", error.message);
        return { error: error.message };
      }
      if (data.user) {
        setUser(data.user);
        setSession(data.session);
        setIsAnonymous(true);
        setAuthReady(true);
        setLoading(false);
      }
      return { error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[auth] Anonymous sign-in error:", msg);
      return { error: msg };
    }
  };

  const checkEmailRegistered = async (email: string): Promise<{ exists: boolean; error: string | null }> => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/check-email-registered`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim().toLowerCase() }),
        }
      );
      const json = await res.json();
      if (!res.ok) return { exists: false, error: json.error ?? "Could not check email" };
      return { exists: !!json.exists, error: null };
    } catch {
      return { exists: false, error: "Network error — try again" };
    }
  };

  const signInWithOtpCode = async (email: string, options?: { shouldCreateUser?: boolean }) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: options?.shouldCreateUser ?? false,
      },
    });
    if (error) {
      console.error("[AuthContext] signInWithOtp error:", {
        message: error.message,
        name: error.name,
        status: (error as Record<string, unknown>).status,
        code: (error as Record<string, unknown>).code,
        fullError: error,
      });
      // Map rate-limit errors to friendly messages
      const errCode = (error as Record<string, unknown>).code as string | undefined;
      const errStatus = (error as Record<string, unknown>).status as number | undefined;
      if (errCode === "over_email_send_rate_limit" || errStatus === 429) {
        return { error: "Please wait a moment before requesting another code — we've sent too many recently." };
      }
      if (errCode === "email_address_invalid" || errCode === "validation_failed") {
        return { error: "That email address doesn't look valid. Please check and try again." };
      }
      return { error: error?.message ?? "Something went wrong sending your code. Please try again." };
    }
    return { error: null };
  };

  const detectLoginAnomaly = async (userId: string) => {
    try {
      const ipAddress = await fetch("https://api.ipify.org?format=json").then(r => r.json()).then(d => d.ip).catch(() => null);
      const userAgent = navigator.userAgent;
      const deviceFingerprint = btoa(userAgent.slice(0, 50) + (navigator.hardwareConcurrency || 0));

      await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/detect-login-anomaly`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            ip_address: ipAddress,
            user_agent: userAgent,
            device_fingerprint: deviceFingerprint,
          }),
        }
      );
    } catch {
      // Silent
    }
  };

  const logSecurityEvent = async (
    eventType: string,
    description: string,
    severity: "info" | "warning" | "critical" = "info"
  ) => {
    try {
      const { data: { session } } = await safeGetSession();
      if (!session) return;

      const ipAddress = await fetch("https://api.ipify.org?format=json").then(r => r.json()).then(d => d.ip).catch(() => null);

      await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/log-security-event`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            event_type: eventType,
            event_description: description,
            severity,
            ip_address: ipAddress,
            user_agent: navigator.userAgent,
          }),
        }
      );
    } catch {
      // Silent
    }
  };

  const verifyOtpCode = async (email: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: token.trim(),
      type: "email",
    });

    if (error) {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user) {
        await fetchProfile(currentSession.user.id, currentSession.user.email, currentSession.user.user_metadata as Record<string, unknown>);
        return { error: null };
      }
      // Pass through the raw Supabase error message so the auth page can detect
      // 403 / expired OTP specifically and show the right UI
      return { error: error.message ?? "That code didn't work. Please check it and try again, or request a new one." };
    }

    const sessionUser = data.session?.user ?? data.user;
    if (sessionUser) {
      await fetchProfile(sessionUser.id, sessionUser.email, sessionUser.user_metadata as Record<string, unknown>);
      await detectLoginAnomaly(sessionUser.id);
      await logSecurityEvent("login", "Signed in with email OTP", "info");
    }

    return { error: null };
  };

  const signOut = async () => {
    if (user) {
      // Fire security log async — never block sign-out on network
      logSecurityEvent("logout", "Signed out", "info").catch(() => {});
    }
    lastWelcomedUserId.current = null;
    setIsAnonymous(false);
    setUser(null);
    setProfile(null);
    setSession(null);

    // Fire all cleanup async without blocking — prevents stale session
    // refresh from redirecting during the sign-out process
    (async () => {
      try {
        const { clearAllRigLocalStorage } = await import("@/lib/systemData");
        clearAllRigLocalStorage();
      } catch { /* silent */ }
      try {
        sessionStorage.removeItem("offgrid_demo_mode");
      } catch { /* silent */ }
      // Clear wizard drafts from IndexedDB
      try {
        const req = indexedDB.deleteDatabase("offgrid_wizard_drafts");
        await new Promise<void>((resolve) => {
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
          req.onblocked = () => resolve();
        });
      } catch { /* silent */ }
      try {
        await supabase.auth.signOut({ scope: "global" });
      } catch { /* silent */ }
    })();
  };

  return (
    <AuthContext.Provider value={{ user, profile, session, loading, authReady, isAnonymous, signInWithOtpCode, checkEmailRegistered, verifyOtpCode, signInWithGoogle, signInAnonymously, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    // Return a safe null-state instead of throwing — prevents hard crashes
    // when a component tries to call useAuth() outside of AuthProvider
    return {
      user: null,
      profile: null,
      session: null,
      loading: false,
      authReady: false,
      isAnonymous: false,
      signInWithOtpCode: async () => ({ error: "Not initialized" }),
      checkEmailRegistered: async () => ({ exists: false, error: "Not initialized" }),
      verifyOtpCode: async () => ({ error: "Not initialized" }),
      signInWithGoogle: async () => ({ error: "Not initialized" }),
      signInAnonymously: async () => ({ error: "Not initialized" }),
      signOut: async () => {},
      refreshProfile: async () => {},
    } as AuthContextValue;
  }
  return ctx;
}