import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import SafetyModeToggle from "@/components/feature/SafetyModeToggle";

interface PrivacySettings {
  who_can_message: string;
  who_can_see_location: string;
  who_can_follow: string;
  profile_visibility: string;
  auto_delete_messages_days: number | null;
  read_receipts_enabled: boolean;
  typing_indicators_enabled: boolean;
  keyword_filters: string[];
}

const MESSAGE_OPTIONS = [
  { value: "anyone", label: "Anyone", description: "All users can message you" },
  { value: "connections", label: "My connections", description: "Only people you follow or who follow you" },
  { value: "interacted", label: "Users I've interacted with", description: "People you've engaged with in Q&A" },
  { value: "reputation_50", label: "Users with reputation > 50", description: "Established community members" },
  { value: "nobody", label: "Nobody", description: "Block all new messages" },
];

const LOCATION_OPTIONS = [
  { value: "exact", label: "Exact location", description: "Show your precise location" },
  { value: "region_only", label: "Region only", description: "Show city/region, not exact coordinates" },
  { value: "state_only", label: "State only", description: "Show state/country only" },
  { value: "nobody", label: "Hidden", description: "Don't show location to anyone" },
];

const FOLLOW_OPTIONS = [
  { value: "anyone", label: "Anyone", description: "Anyone can follow you" },
  { value: "connections", label: "Connections only", description: "Only people you know" },
  { value: "nobody", label: "Nobody", description: "Disable follows" },
];

const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public", description: "Anyone can view your profile" },
  { value: "connections_only", label: "Connections only", description: "Only your network" },
  { value: "private", label: "Private", description: "Only you" },
];

export default function PrivacySettingsPanel() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<PrivacySettings>({
    who_can_message: "connections",
    who_can_see_location: "region_only",
    who_can_follow: "anyone",
    profile_visibility: "public",
    auto_delete_messages_days: null,
    read_receipts_enabled: true,
    typing_indicators_enabled: true,
    keyword_filters: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");

  useEffect(() => {
    if (!user) return;
    loadSettings();
  }, [user]);

  const loadSettings = async () => {
    const { data } = await supabase
      .from("user_privacy_settings")
      .select("*")
      .eq("user_id", user!.id)
      .maybeSingle();

    if (data) {
      setSettings({
        who_can_message: data.who_can_message ?? "connections",
        who_can_see_location: data.who_can_see_location ?? "region_only",
        who_can_follow: data.who_can_follow ?? "anyone",
        profile_visibility: data.profile_visibility ?? "public",
        auto_delete_messages_days: data.auto_delete_messages_days,
        read_receipts_enabled: data.read_receipts_enabled ?? true,
        typing_indicators_enabled: data.typing_indicators_enabled ?? true,
        keyword_filters: data.keyword_filters ?? [],
      });
    }
    setLoading(false);
  };

  const saveSetting = async (key: keyof PrivacySettings, value: unknown) => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("user_privacy_settings")
      .upsert({ user_id: user.id, [key]: value, updated_at: new Date().toISOString() });
    if (!error) {
      setSettings((prev) => ({ ...prev, [key]: value }));
      showToast("Privacy setting saved", "success");
    } else {
      showToast("Failed to save", "error");
    }
    setSaving(false);
  };

  const addKeyword = () => {
    if (!newKeyword.trim()) return;
    const updated = [...settings.keyword_filters, newKeyword.trim().toLowerCase()];
    saveSetting("keyword_filters", updated);
    setNewKeyword("");
  };

  const removeKeyword = (keyword: string) => {
    const updated = settings.keyword_filters.filter((k) => k !== keyword);
    saveSetting("keyword_filters", updated);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] p-5">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full animate-pulse" style={{ background: "var(--color-border)" }} />
          <div className="h-4 w-32 rounded animate-pulse" style={{ background: "var(--color-border)" }} />
        </div>
      </div>
    );
  }

  const Section = ({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) => (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden mb-4">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-ink-muted) 10%, transparent)" }}>
          <i className={`${icon} text-sm`} style={{ color: "var(--color-ink-muted)" }} />
        </div>
        <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{title}</p>
        {saving && <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );

  return (
    <div>
      <Section title="Messaging" icon="ri-message-3-line">
        <div className="flex flex-col gap-2">
          {MESSAGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => saveSetting("who_can_message", opt.value)}
              className="flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={settings.who_can_message === opt.value
                ? { background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }
                : { background: "var(--color-surface)", border: "1px solid var(--color-border)" }
              }
            >
              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{
                background: settings.who_can_message === opt.value ? "var(--color-learn)" : "var(--color-border)",
              }}>
                {settings.who_can_message === opt.value && <i className="ri-check-line text-white text-xs" />}
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: settings.who_can_message === opt.value ? "var(--color-learn)" : "var(--color-ink)" }}>{opt.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{opt.description}</p>
              </div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Location Privacy" icon="ri-map-pin-line">
        <div className="flex flex-col gap-2">
          {LOCATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => saveSetting("who_can_see_location", opt.value)}
              className="flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={settings.who_can_see_location === opt.value
                ? { background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }
                : { background: "var(--color-surface)", border: "1px solid var(--color-border)" }
              }
            >
              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{
                background: settings.who_can_see_location === opt.value ? "var(--color-learn)" : "var(--color-border)",
              }}>
                {settings.who_can_see_location === opt.value && <i className="ri-check-line text-white text-xs" />}
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: settings.who_can_see_location === opt.value ? "var(--color-learn)" : "var(--color-ink)" }}>{opt.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{opt.description}</p>
              </div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Following" icon="ri-user-add-line">
        <div className="flex flex-col gap-2">
          {FOLLOW_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => saveSetting("who_can_follow", opt.value)}
              className="flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={settings.who_can_follow === opt.value
                ? { background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }
                : { background: "var(--color-surface)", border: "1px solid var(--color-border)" }
              }
            >
              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{
                background: settings.who_can_follow === opt.value ? "var(--color-learn)" : "var(--color-border)",
              }}>
                {settings.who_can_follow === opt.value && <i className="ri-check-line text-white text-xs" />}
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: settings.who_can_follow === opt.value ? "var(--color-learn)" : "var(--color-ink)" }}>{opt.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{opt.description}</p>
              </div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Profile Visibility" icon="ri-eye-line">
        <div className="flex flex-col gap-2">
          {VISIBILITY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => saveSetting("profile_visibility", opt.value)}
              className="flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={settings.profile_visibility === opt.value
                ? { background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }
                : { background: "var(--color-surface)", border: "1px solid var(--color-border)" }
              }
            >
              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{
                background: settings.profile_visibility === opt.value ? "var(--color-learn)" : "var(--color-border)",
              }}>
                {settings.profile_visibility === opt.value && <i className="ri-check-line text-white text-xs" />}
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: settings.profile_visibility === opt.value ? "var(--color-learn)" : "var(--color-ink)" }}>{opt.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{opt.description}</p>
              </div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Message Retention" icon="ri-time-line">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
            <div>
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Auto-delete messages</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Automatically delete old messages</p>
            </div>
            <select
              value={settings.auto_delete_messages_days ?? ""}
              onChange={(e) => saveSetting("auto_delete_messages_days", e.target.value ? parseInt(e.target.value) : null)}
              className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}
            >
              <option value="">Never</option>
              <option value="7">After 7 days</option>
              <option value="30">After 30 days</option>
              <option value="90">After 90 days</option>
            </select>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
            <div>
              <p className="text-sm font-semibold" style={{ color: "#1c2b1e" }}>Read receipts</p>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>Let others see when you read their messages</p>
            </div>
            <button
              onClick={() => saveSetting("read_receipts_enabled", !settings.read_receipts_enabled)}
              className="relative w-11 h-6 rounded-full transition-all cursor-pointer flex-shrink-0"
              style={{ background: settings.read_receipts_enabled ? "var(--color-learn)" : "var(--color-border)" }}
            >
              <div className="absolute top-0.5 w-5 h-5 rounded-full bg-[var(--color-card)] transition-all" style={{ left: settings.read_receipts_enabled ? "calc(100% - 22px)" : "2px" }} />
            </button>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
            <div>
              <p className="text-sm font-semibold" style={{ color: "#1c2b1e" }}>Typing indicators</p>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>Show when you're typing</p>
            </div>
            <button
              onClick={() => saveSetting("typing_indicators_enabled", !settings.typing_indicators_enabled)}
              className="relative w-11 h-6 rounded-full transition-all cursor-pointer flex-shrink-0"
              style={{ background: settings.typing_indicators_enabled ? "var(--color-learn)" : "var(--color-border)" }}
            >
              <div className="absolute top-0.5 w-5 h-5 rounded-full bg-[var(--color-card)] transition-all" style={{ left: settings.typing_indicators_enabled ? "calc(100% - 22px)" : "2px" }} />
            </button>
          </div>
        </div>
      </Section>

      <Section title="Keyword Filters" icon="ri-filter-3-line">
        <div className="flex flex-col gap-3">
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Block messages containing these words from your feed.</p>
          <div className="flex gap-2">
            <input
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") addKeyword(); }}
              placeholder="Add a keyword..."
              className="flex-1 px-3 py-2 rounded-xl text-sm focus:outline-none"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}
            />
            <button
              onClick={addKeyword}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {settings.keyword_filters.map((keyword) => (
              <span
                key={keyword}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                style={{ background: "rgba(220,38,38,0.08)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.15)" }}
              >
                {keyword}
                <button
                  onClick={() => removeKeyword(keyword)}
                  className="w-4 h-4 flex items-center justify-center rounded-full cursor-pointer"
                  style={{ background: "rgba(220,38,38,0.15)" }}
                >
                  <i className="ri-close-line text-[10px]" />
                </button>
              </span>
            ))}
            {settings.keyword_filters.length === 0 && (
              <p className="text-[10px] italic" style={{ color: "var(--color-ink-faint)" }}>No keywords blocked</p>
            )}
          </div>
        </div>
      </Section>

      <Section title="Safety Mode" icon="ri-shield-flash-line">
        <SafetyModeToggle variant="dropdown" />
      </Section>
    </div>
  );
}