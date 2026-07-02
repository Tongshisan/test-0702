import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function DarkModeToggle({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [loading, setLoading] = useState(true);

  const fetchTheme = useCallback(async () => {
    if (!user) {
      const stored = localStorage.getItem("theme_preference");
      setTheme(stored === "dark" ? "dark" : "light");
      setLoading(false);
      return;
    }
    const { data } = await supabase.from("user_preferences").select("theme").eq("user_id", user.id).maybeSingle();
    const t = (data?.theme as "light" | "dark") ?? "light";
    setTheme(t);
    localStorage.setItem("theme_preference", t);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchTheme(); }, [fetchTheme]);

  // Apply theme to document
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = async () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    localStorage.setItem("theme_preference", newTheme);
    if (user) {
      await supabase.from("user_preferences").upsert({
        user_id: user.id,
        theme: newTheme,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
    }
  };

  if (loading) return null;

  return (
    <button
      onClick={toggleTheme}
      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
      style={{
        background: theme === "dark" ? "rgba(167,139,250,0.1)" : `${accent}10`,
        border: `1px solid ${theme === "dark" ? "rgba(167,139,250,0.25)" : `${accent}25`}`,
        color: theme === "dark" ? "#a78bfa" : accent,
      }}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      <div className="w-4 h-4 flex items-center justify-center">
        <i className={theme === "dark" ? "ri-sun-line text-sm" : "ri-moon-line text-sm"} />
      </div>
      <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
    </button>
  );
}