/**
 * DemoNotificationClearer — Clears demo notifications on login
 *
 * When a user transitions from guest to logged-in, any demo notifications
 * that were seeded during the guest session get cleared so the user
 * doesn't see fake data in their real session.
 */

import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { clearDemoNotifications, cancelDemoTimers } from "./NotificationToast";

export default function DemoNotificationClearer() {
  const { user, authReady } = useAuth();

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      // User just logged in — kill the demo seeder permanently, then clear existing toasts
      cancelDemoTimers();
      clearDemoNotifications();
      // Also clear the demo seeder session key so it doesn't resume
      try {
        sessionStorage.removeItem("offgrid_demo_notif_count");
        sessionStorage.removeItem("offgrid_demo_mode");
      } catch { /* ignore */ }
    }
  }, [authReady, user]);

  // Reset the module-level kill switch on mount so that a page reload
  // after logout doesn't leave the seeder permanently dead.
  useEffect(() => {
    import("./NotificationToast").then(({ resetDemoKillSwitch }) => {
      resetDemoKillSwitch();
    }).catch(() => {});
  }, []);

  return null;
}