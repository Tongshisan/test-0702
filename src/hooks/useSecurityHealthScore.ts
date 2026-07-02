import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface SecurityHealthScore {
  score: number;
  maxScore: number;
  category: "excellent" | "good" | "fair" | "poor" | "critical";
  breakdown: {
    twoFactor: { enabled: boolean; points: number; max: number };
    loginAlerts: { enabled: boolean; points: number; max: number };
    privacyConfigured: { enabled: boolean; points: number; max: number };
    safetyModeUsed: { used: boolean; points: number; max: number };
    auditClean: { clean: boolean; points: number; max: number };
    e2eeEnabled: { enabled: boolean; points: number; max: number };
    profileComplete: { complete: boolean; points: number; max: number };
    emailVerified: { verified: boolean; points: number; max: number };
  };
  recommendations: string[];
}

export function useSecurityHealthScore() {
  const { user } = useAuth();
  const [score, setScore] = useState<SecurityHealthScore | null>(null);
  const [loading, setLoading] = useState(true);

  const calculateScore = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Fetch security settings
      const { data: securitySettings } = await supabase
        .from("user_security_settings")
        .select("totp_enabled, login_alerts_enabled, passkey_enabled")
        .eq("user_id", user.id)
        .maybeSingle();

      // Fetch privacy settings
      const { data: privacySettings } = await supabase
        .from("user_privacy_settings")
        .select("who_can_message, profile_visibility")
        .eq("user_id", user.id)
        .maybeSingle();

      // Check if safety mode was ever used
      const { data: safetyModeLog } = await supabase
        .from("safety_mode_log")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      // Check security audit log for critical events in last 30 days
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data: criticalEvents } = await supabase
        .from("security_audit_log")
        .select("id")
        .eq("user_id", user.id)
        .eq("severity", "critical")
        .gte("created_at", thirtyDaysAgo)
        .limit(1);

      // Check if E2EE keys exist
      const { data: e2eeKeys } = await supabase
        .from("e2ee_keys")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      // Check profile completeness
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, avatar_url, bio, email")
        .eq("id", user.id)
        .maybeSingle();

      // Calculate score
      const twoFactor = !!(securitySettings?.totp_enabled || securitySettings?.passkey_enabled);
      const loginAlerts = !!securitySettings?.login_alerts_enabled;
      const privacyConfigured = !!(
        privacySettings?.who_can_message && privacySettings?.who_can_message !== "everyone"
      );
      const safetyModeUsed = !!(safetyModeLog && safetyModeLog.length > 0);
      const auditClean = !(criticalEvents && criticalEvents.length > 0);
      const e2eeEnabled = !!(e2eeKeys && e2eeKeys.length > 0);
      const profileComplete = !!(
        profile?.display_name && profile?.avatar_url && profile?.bio
      );
      const emailVerified = !!profile?.email;

      const breakdown = {
        twoFactor: { enabled: twoFactor, points: twoFactor ? 20 : 0, max: 20 },
        loginAlerts: { enabled: loginAlerts, points: loginAlerts ? 15 : 0, max: 15 },
        privacyConfigured: { enabled: privacyConfigured, points: privacyConfigured ? 15 : 0, max: 15 },
        safetyModeUsed: { used: safetyModeUsed, points: safetyModeUsed ? 10 : 0, max: 10 },
        auditClean: { clean: auditClean, points: auditClean ? 15 : 0, max: 15 },
        e2eeEnabled: { enabled: e2eeEnabled, points: e2eeEnabled ? 10 : 0, max: 10 },
        profileComplete: { complete: profileComplete, points: profileComplete ? 10 : 0, max: 10 },
        emailVerified: { verified: emailVerified, points: emailVerified ? 5 : 0, max: 5 },
      };

      const totalScore = Object.values(breakdown).reduce((sum, item) => sum + item.points, 0);
      const maxScore = Object.values(breakdown).reduce((sum, item) => sum + item.max, 0);

      let category: SecurityHealthScore["category"];
      if (totalScore >= 90) category = "excellent";
      else if (totalScore >= 70) category = "good";
      else if (totalScore >= 50) category = "fair";
      else if (totalScore >= 30) category = "poor";
      else category = "critical";

      const recommendations: string[] = [];
      if (!twoFactor) recommendations.push("Enable two-factor authentication for stronger account protection");
      if (!loginAlerts) recommendations.push("Turn on login alerts to be notified of new device sign-ins");
      if (!privacyConfigured) recommendations.push("Configure who can message you in privacy settings");
      if (!safetyModeUsed) recommendations.push("Familiarize yourself with Safety Mode — it's your one-click panic button");
      if (!auditClean) recommendations.push("Review recent security alerts in your Security Panel");
      if (!e2eeEnabled) recommendations.push("Enable secret conversations for end-to-end encrypted messaging");
      if (!profileComplete) recommendations.push("Complete your profile with a display name, avatar, and bio");

      setScore({
        score: totalScore,
        maxScore,
        category,
        breakdown,
        recommendations,
      });
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    calculateScore();
  }, [calculateScore]);

  return { score, loading, recalculate: calculateScore };
}