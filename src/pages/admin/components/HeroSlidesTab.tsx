import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { type AdminHeroSlide, type Season, SEASON_LABELS, SEASON_ICONS, SEASON_COLORS } from "@/lib/heroSlideConfig";
import { PALETTES } from "@/lib/palette";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SlideFormData {
  title: string;
  slide_type: "static" | "build";
  palette_id: string;
  season: string;
  build_types: string[];
  image_url: string;
  image_prompt: string;
  overlay_eyebrow: string;
  overlay_headline: string;
  overlay_sub: string;
  overlay_cta_label: string;
  overlay_cta_path: string;
  data_badges: Array<{ icon: string; label: string; value: string }>;
  is_active: boolean;
  sort_order: number;
  claude_brief: string;
}

const EMPTY_FORM: SlideFormData = {
  title: "",
  slide_type: "static",
  palette_id: "",
  season: "",
  build_types: [],
  image_url: "",
  image_prompt: "",
  overlay_eyebrow: "",
  overlay_headline: "",
  overlay_sub: "",
  overlay_cta_label: "",
  overlay_cta_path: "",
  data_badges: [],
  is_active: true,
  sort_order: 0,
  claude_brief: "",
};

const BUILD_TYPES = [
  { id: "van", label: "Van / Campervan", icon: "ri-car-line" },
  { id: "caravan", label: "Caravan", icon: "ri-caravan-line" },
  { id: "cabin", label: "Cabin", icon: "ri-home-3-line" },
  { id: "boat", label: "Boat / Marine", icon: "ri-ship-line" },
  { id: "rv", label: "RV / Motorhome", icon: "ri-caravan-line" },
  { id: "vehicle", label: "Ute / Pickup", icon: "ri-truck-line" },
];

const SEASONS: Season[] = ["summer", "autumn", "winter", "spring"];

// ── Watt AI Brief Panel ─────────────────────────────────────────────────────

interface WattBriefPanelProps {
  form: SlideFormData;
  onUpdate: (updates: Partial<SlideFormData>) => void;
}

function WattBriefPanel({ form, onUpdate }: WattBriefPanelProps) {
  const [brief, setBrief] = useState(form.claude_brief);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<string | null>(null);
  const [step, setStep] = useState<"brief" | "result">("brief");

  // Guided questions
  const [q1, setQ1] = useState(""); // What scene/subject do you want?
  const [q2, setQ2] = useState(""); // What data/stats to show?
  const [q3, setQ3] = useState(""); // What overlay text?
  const [q4, setQ4] = useState(""); // Any specific mood/style?

  const buildBrief = () => {
    const parts: string[] = [];
    if (q1) parts.push(`Scene: ${q1}`);
    if (q2) parts.push(`Data to show: ${q2}`);
    if (q3) parts.push(`Overlay text: ${q3}`);
    if (q4) parts.push(`Mood/style: ${q4}`);
    if (form.palette_id) {
      const palette = PALETTES.find((p) => p.id === form.palette_id);
      if (palette) parts.push(`Region/palette: ${palette.name} (${palette.tagline})`);
    }
    if (form.season) parts.push(`Season: ${SEASON_LABELS[form.season as Season] ?? form.season}`);
    if (form.build_types.length > 0) parts.push(`Build types: ${form.build_types.join(", ")}`);
    return parts.join("\n");
  };

  const handleGenerate = async () => {
    const fullBrief = buildBrief() || brief;
    if (!fullBrief.trim()) return;

    setLoading(true);
    setBrief(fullBrief);
    onUpdate({ claude_brief: fullBrief });

    try {
      const { data } = await supabase.functions.invoke("hero-brief-rewriter", {
        body: {
          brief: fullBrief,
          slideType: form.slide_type,
          palette: form.palette_id,
          season: form.season,
          buildTypes: form.build_types,
        },
      });

      if (data?.result) {
        setResponse(data.result as string);
        setStep("result");

        // Auto-parse Claude's response into form fields
        const r = data.result as string;

        // Extract image prompt
        const promptMatch = r.match(/IMAGE PROMPT[:\s]+(.+?)(?=\n[A-Z]|\n\n|$)/is);
        if (promptMatch) onUpdate({ image_prompt: promptMatch[1].trim() });

        // Extract overlay fields
        const eyebrowMatch = r.match(/EYEBROW[:\s]+(.+)/i);
        if (eyebrowMatch) onUpdate({ overlay_eyebrow: eyebrowMatch[1].trim() });

        const headlineMatch = r.match(/HEADLINE[:\s]+(.+)/i);
        if (headlineMatch) onUpdate({ overlay_headline: headlineMatch[1].trim() });

        const subMatch = r.match(/SUB(?:TITLE|TEXT)?[:\s]+(.+)/i);
        if (subMatch) onUpdate({ overlay_sub: subMatch[1].trim() });

        const ctaMatch = r.match(/CTA[:\s]+(.+)/i);
        if (ctaMatch) {
          const ctaParts = ctaMatch[1].split("|").map((s) => s.trim());
          if (ctaParts[0]) onUpdate({ overlay_cta_label: ctaParts[0] });
          if (ctaParts[1]) onUpdate({ overlay_cta_path: ctaParts[1] });
        }
      }
    } catch {
      setResponse("Something went wrong — try again or fill in the fields manually.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/5 p-5">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15">
          <i className="ri-sparkling-2-line text-[var(--color-warning)] text-sm" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">Watt AI Slide Assistant</p>
          <p className="text-xs text-[var(--color-ink-muted)]">Answer a few questions and Watt will write your image prompt, overlay text, and data badges</p>
        </div>
      </div>

      {step === "brief" && (
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">
              What scene or subject do you want? *
            </label>
            <textarea
              value={q1}
              onChange={(e) => setQ1(e.target.value)}
              placeholder="e.g. A white caravan parked beside a red dirt billabong in the outback at golden hour, with solar panels on the roof..."
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 resize-none focus:outline-none focus:border-[var(--color-warning)]"
              rows={3}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">
              What data or stats do you want shown on the slide?
            </label>
            <input
              value={q2}
              onChange={(e) => setQ2(e.target.value)}
              placeholder="e.g. Peak sun hours for this region in summer, average system size, community builds count..."
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-[var(--color-warning)]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">
              What overlay text do you want? (eyebrow, headline, sub-text)
            </label>
            <input
              value={q3}
              onChange={(e) => setQ3(e.target.value)}
              placeholder="e.g. Something about outback freedom, self-sufficiency, the lifestyle..."
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-[var(--color-warning)]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">
              Mood, style, or anything else?
            </label>
            <input
              value={q4}
              onChange={(e) => setQ4(e.target.value)}
              placeholder="e.g. Warm and aspirational, not too salesy. Should feel like a real photo, not stock..."
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-[var(--color-warning)]"
            />
          </div>

          <div className="pt-1">
            <p className="text-xs text-white/30 mb-2">Or write a free-form brief instead:</p>
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Write anything — Watt will figure out the rest..."
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 resize-none focus:outline-none focus:border-[var(--color-warning)]"
              rows={2}
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading || (!q1 && !brief.trim())}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: "rgba(245,158,11,0.2)", border: "1px solid rgba(245,158,11,0.35)", color: "#fbbf24" }}
          >
            {loading ? (
              <>
                <i className="ri-loader-4-line animate-spin" />
                Watt is thinking...
              </>
            ) : (
              <>
                <i className="ri-sparkling-2-line" />
                Generate with Watt
              </>
            )}
          </button>
        </div>
      )}

      {step === "result" && response && (
        <div>
          <div className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg p-4 mb-3 max-h-64 overflow-y-auto">
            <pre className="text-xs text-[var(--color-ink)] whitespace-pre-wrap font-mono leading-relaxed">{response}</pre>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setStep("brief")}
              className="flex-1 py-2 rounded-lg text-xs font-semibold text-white/50 border border-[var(--color-border)] hover:border-white/20 transition-all cursor-pointer"
            >
              Refine Brief
            </button>
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
              style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", color: "#fbbf24" }}
            >
              Regenerate
            </button>
          </div>
          <p className="text-xs text-white/30 mt-2">Fields above have been auto-filled by Watt. Review and adjust as needed.</p>
        </div>
      )}
    </div>
  );
}

// ── Slide Preview ─────────────────────────────────────────────────────────────

function SlidePreview({ form }: { form: SlideFormData }) {
  const season = form.season as Season | "";
  const seasonColor = season ? SEASON_COLORS[season] : "#a8d5b5";

  return (
    <div className="relative rounded-xl overflow-hidden aspect-video bg-[var(--color-surface-muted)]">
      {form.image_url ? (
        <img
          src={form.image_url}
          alt="Slide preview"
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div className="text-center">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--color-surface-alt)] mx-auto mb-2">
              <i className="ri-image-line text-[var(--color-ink-faint)] text-xl" />
            </div>
            <p className="text-xs text-[var(--color-ink-faint)]">No image yet</p>
          </div>
        </div>
      )}

      {/* Dark overlay */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, #000 75%, transparent) 0%, color-mix(in srgb, #000 10%, transparent) 50%)" }} />

      {/* Season badge */}
      {season && (
        <div
          className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
          style={{ background: `${seasonColor}25`, border: `1px solid ${seasonColor}50`, color: seasonColor }}
        >
          <i className={`${SEASON_ICONS[season]} text-xs`} />
          {SEASON_LABELS[season]}
        </div>
      )}

      {/* Slide type badge */}
      <div className="absolute top-3 right-3 px-2 py-1 rounded-full text-xs font-bold bg-white/10 text-[var(--color-ink-muted)] border border-white/15">
        {form.slide_type === "static" ? "Static" : "Build"}
      </div>

      {/* Data badges */}
      {form.data_badges.length > 0 && (
        <div className="absolute top-10 right-3 flex flex-col gap-1.5">
          {form.data_badges.slice(0, 3).map((badge, i) => (
            <div key={i} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <div className="w-3 h-3 flex items-center justify-center">
                <i className={`${badge.icon} text-[10px]`} style={{ color: seasonColor }} />
              </div>
              <span className="text-[var(--color-ink-muted)]">{badge.label}:</span>
              <span className="text-white font-bold">{badge.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Overlay text */}
      <div className="absolute bottom-0 left-0 right-0 p-4">
        {form.overlay_eyebrow && (
          <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: seasonColor }}>
            {form.overlay_eyebrow}
          </p>
        )}
        {form.overlay_headline && (
          <p className="text-base font-extrabold text-white leading-snug mb-1">{form.overlay_headline}</p>
        )}
        {form.overlay_sub && (
          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed mb-2">{form.overlay_sub}</p>
        )}
        {form.overlay_cta_label && (
          <span
            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full"
            style={{ background: "rgba(255,255,255,0.12)", border: `1px solid ${seasonColor}40`, color: seasonColor }}
          >
            {form.overlay_cta_label}
            <i className="ri-arrow-right-line text-[10px]" />
          </span>
        )}
      </div>
    </div>
  );
}

// ── Slide Form Modal ──────────────────────────────────────────────────────────

interface SlideFormModalProps {
  slide: AdminHeroSlide | null;
  onClose: () => void;
  onSaved: () => void;
}

function SlideFormModal({ slide, onClose, onSaved }: SlideFormModalProps) {
  const [form, setForm] = useState<SlideFormData>(
    slide
      ? {
          title: slide.title,
          slide_type: slide.slide_type,
          palette_id: slide.palette_id ?? "",
          season: slide.season ?? "",
          build_types: slide.build_types ?? [],
          image_url: slide.image_url,
          image_prompt: slide.image_prompt ?? "",
          overlay_eyebrow: slide.overlay_eyebrow ?? "",
          overlay_headline: slide.overlay_headline ?? "",
          overlay_sub: slide.overlay_sub ?? "",
          overlay_cta_label: slide.overlay_cta_label ?? "",
          overlay_cta_path: slide.overlay_cta_path ?? "",
          data_badges: (slide.data_badges as Array<{ icon: string; label: string; value: string }>) ?? [],
          is_active: slide.is_active,
          sort_order: slide.sort_order,
          claude_brief: slide.claude_brief ?? "",
        }
      : { ...EMPTY_FORM },
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"claude" | "image" | "overlay" | "targeting">("claude");

  const update = useCallback((updates: Partial<SlideFormData>) => {
    setForm((prev) => ({ ...prev, ...updates }));
  }, []);

  const toggleBuildType = (id: string) => {
    setForm((prev) => ({
      ...prev,
      build_types: prev.build_types.includes(id)
        ? prev.build_types.filter((b) => b !== id)
        : [...prev.build_types, id],
    }));
  };

  const addBadge = () => {
    setForm((prev) => ({
      ...prev,
      data_badges: [...prev.data_badges, { icon: "ri-sun-line", label: "", value: "" }],
    }));
  };

  const updateBadge = (i: number, field: string, value: string) => {
    setForm((prev) => {
      const badges = [...prev.data_badges];
      badges[i] = { ...badges[i], [field]: value };
      return { ...prev, data_badges: badges };
    });
  };

  const removeBadge = (i: number) => {
    setForm((prev) => ({
      ...prev,
      data_badges: prev.data_badges.filter((_, idx) => idx !== i),
    }));
  };

  // Auto-generate image URL from prompt
  const generateImageUrl = () => {
    if (!form.image_prompt.trim()) return;
    const encoded = encodeURIComponent(form.image_prompt.trim());
    const seq = `admin-slide-${Date.now()}`;
    const url = `https://readdy.ai/api/search-image?query=$%7Bencoded%7D&width=1920&height=1080&seq=${seq}&orientation=landscape`;
    update({ image_url: url });
  };

  const handleSave = async () => {
    if (!form.title.trim()) { setError("Title is required"); return; }
    if (!form.image_url.trim()) { setError("Image URL is required"); return; }

    setSaving(true);
    setError(null);

    const payload = {
      title: form.title.trim(),
      slide_type: form.slide_type,
      palette_id: form.palette_id || null,
      season: form.season || null,
      build_types: form.build_types,
      image_url: form.image_url.trim(),
      image_prompt: form.image_prompt.trim() || null,
      overlay_eyebrow: form.overlay_eyebrow.trim() || null,
      overlay_headline: form.overlay_headline.trim() || null,
      overlay_sub: form.overlay_sub.trim() || null,
      overlay_cta_label: form.overlay_cta_label.trim() || null,
      overlay_cta_path: form.overlay_cta_path.trim() || null,
      data_badges: form.data_badges,
      is_active: form.is_active,
      sort_order: form.sort_order,
      claude_brief: form.claude_brief.trim() || null,
      updated_at: new Date().toISOString(),
    };

    try {
      if (slide) {
        const { error: err } = await supabase.from("hero_slides").update(payload).eq("id", slide.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from("hero_slides").insert(payload);
        if (err) throw err;
      }
      onSaved();
    } catch (err) {
      setError((err as Error).message ?? "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: "claude", label: "AI Assistant", icon: "ri-sparkling-2-line" },
    { id: "image", label: "Image", icon: "ri-image-line" },
    { id: "overlay", label: "Overlay", icon: "ri-text" },
    { id: "targeting", label: "Targeting", icon: "ri-focus-3-line" },
  ] as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 70%, transparent)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
          <div>
            <h2 className="text-base font-bold text-white">{slide ? "Edit Slide" : "New Hero Slide"}</h2>
            <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">Use the AI assistant to generate image prompts and overlay text</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-xs text-white/50">Active</span>
              <div
                className="relative w-9 h-5 rounded-full transition-all cursor-pointer"
                style={{ background: form.is_active ? "var(--color-success)" : "rgba(255,255,255,0.1)" }}
                onClick={() => update({ is_active: !form.is_active })}
              >
                <div
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                  style={{ left: form.is_active ? "calc(100% - 18px)" : "2px" }}
                />
              </div>
            </label>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-all cursor-pointer">
              <i className="ri-close-line text-[var(--color-ink-muted)]" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Left: form */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Title + type */}
            <div className="px-6 pt-4 pb-3 border-b border-white/5">
              <div className="flex gap-3">
                <input
                  value={form.title}
                  onChange={(e) => update({ title: e.target.value })}
                  placeholder="Slide title (internal reference)"
                  className="flex-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25"
                />
                <div className="flex rounded-lg overflow-hidden border border-[var(--color-border)]">
                  {(["static", "build"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => update({ slide_type: t })}
                      className="px-4 py-2 text-xs font-semibold transition-all cursor-pointer capitalize"
                      style={form.slide_type === t
                        ? { background: "rgba(255,255,255,0.12)", color: "white" }
                        : { background: "transparent", color: "rgba(255,255,255,0.35)" }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[var(--color-border)] px-6">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className="flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap"
                  style={activeTab === tab.id
                    ? { borderColor: "#fbbf24", color: "#fbbf24" }
                    : { borderColor: "transparent", color: "rgba(255,255,255,0.4)" }}
                >
                  <i className={tab.icon} />
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {activeTab === "claude" && (
                <WattBriefPanel form={form} onUpdate={update} />
              )}

              {activeTab === "image" && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Image Prompt (Stable Diffusion)</label>
                    <textarea
                      value={form.image_prompt}
                      onChange={(e) => update({ image_prompt: e.target.value })}
                      placeholder="Describe the image in detail — the AI assistant will generate this for you..."
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 resize-none focus:outline-none focus:border-white/25"
                      rows={4}
                    />
                    <button
                      onClick={generateImageUrl}
                      disabled={!form.image_prompt.trim()}
                      className="mt-2 flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-40"
                      style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)" }}
                    >
                      <i className="ri-image-add-line" />
                      Generate Image URL from Prompt
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Image URL</label>
                    <input
                      value={form.image_url}
                      onChange={(e) => update({ image_url: e.target.value })}
                      placeholder="https://readdy.ai/api/search-image?query=..."
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25"
                    />
                  </div>

                  {/* Data badges */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider">Data Badges (shown on slide)</label>
                      <button
                        onClick={addBadge}
                        className="flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-all cursor-pointer"
                      >
                        <i className="ri-add-line" /> Add Badge
                      </button>
                    </div>
                    {form.data_badges.length === 0 && (
                      <p className="text-xs text-white/25 italic">No badges — add stats like &quot;6.5 hrs/day&quot; or &quot;247 builds&quot;</p>
                    )}
                    {form.data_badges.map((badge, i) => (
                      <div key={i} className="flex gap-2 mb-2">
                        <input
                          value={badge.icon}
                          onChange={(e) => updateBadge(i, "icon", e.target.value)}
                          placeholder="ri-sun-line"
                          className="w-28 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-xs text-white placeholder-white/25 focus:outline-none"
                        />
                        <input
                          value={badge.label}
                          onChange={(e) => updateBadge(i, "label", e.target.value)}
                          placeholder="Label"
                          className="flex-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-xs text-white placeholder-white/25 focus:outline-none"
                        />
                        <input
                          value={badge.value}
                          onChange={(e) => updateBadge(i, "value", e.target.value)}
                          placeholder="Value"
                          className="w-24 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-xs text-white placeholder-white/25 focus:outline-none"
                        />
                        <button onClick={() => removeBadge(i)} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/15 transition-all cursor-pointer">
                          <i className="ri-delete-bin-line text-[var(--color-danger)]/60 text-xs" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "overlay" && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Eyebrow (small text above headline)</label>
                    <input
                      value={form.overlay_eyebrow}
                      onChange={(e) => update({ overlay_eyebrow: e.target.value })}
                      placeholder="e.g. Outback Summer"
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Headline</label>
                    <input
                      value={form.overlay_headline}
                      onChange={(e) => update({ overlay_headline: e.target.value })}
                      placeholder="e.g. 6.5 hours of sun. Every day."
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Sub-text</label>
                    <textarea
                      value={form.overlay_sub}
                      onChange={(e) => update({ overlay_sub: e.target.value })}
                      placeholder="e.g. The outback in summer is one of the best solar environments on Earth..."
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 resize-none focus:outline-none focus:border-white/25"
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">CTA Label</label>
                      <input
                        value={form.overlay_cta_label}
                        onChange={(e) => update({ overlay_cta_label: e.target.value })}
                        placeholder="e.g. See Outback Builds"
                        className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">CTA Path</label>
                      <input
                        value={form.overlay_cta_path}
                        onChange={(e) => update({ overlay_cta_path: e.target.value })}
                        placeholder="e.g. /community-builds"
                        className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "targeting" && (
                <div className="space-y-4">
                  {/* Season */}
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-2 block">Season (leave blank = all seasons)</label>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        onClick={() => update({ season: "" })}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer"
                        style={!form.season
                          ? { background: "rgba(255,255,255,0.15)", color: "white", border: "1px solid rgba(255,255,255,0.3)" }
                          : { background: "transparent", color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.1)" }}
                      >
                        All Seasons
                      </button>
                      {SEASONS.map((s) => (
                        <button
                          key={s}
                          onClick={() => update({ season: s })}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer"
                          style={form.season === s
                            ? { background: `${SEASON_COLORS[s]}20`, color: SEASON_COLORS[s], border: `1px solid ${SEASON_COLORS[s]}40` }
                            : { background: "transparent", color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.1)" }}
                        >
                          <i className={`${SEASON_ICONS[s]} text-xs`} />
                          {SEASON_LABELS[s]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Palette */}
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-2 block">Region / Palette (leave blank = all regions)</label>
                    <select
                      value={form.palette_id}
                      onChange={(e) => update({ palette_id: e.target.value })}
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25"
                    >
                      <option value="">All Regions</option>
                      {PALETTES.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Build types */}
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-2 block">Build Types (leave blank = all types)</label>
                    <div className="flex flex-wrap gap-2">
                      {BUILD_TYPES.map((bt) => (
                        <button
                          key={bt.id}
                          onClick={() => toggleBuildType(bt.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer"
                          style={form.build_types.includes(bt.id)
                            ? { background: "rgba(168,213,181,0.15)", color: "#a8d5b5", border: "1px solid rgba(168,213,181,0.35)" }
                            : { background: "transparent", color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.1)" }}
                        >
                          <i className={`${bt.icon} text-xs`} />
                          {bt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sort order */}
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Sort Order (lower = shown first)</label>
                    <input
                      type="number"
                      value={form.sort_order}
                      onChange={(e) => update({ sort_order: parseInt(e.target.value) || 0 })}
                      className="w-32 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: preview */}
          <div className="w-80 border-l border-[var(--color-border)] p-5 flex flex-col gap-4 overflow-y-auto">
            <div>
              <p className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-2">Live Preview</p>
              <SlidePreview form={form} />
            </div>

            {/* Targeting summary */}
            <div className="rounded-lg bg-white/4 border border-[var(--color-border)] p-3">
              <p className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase tracking-wider mb-2">Targeting Summary</p>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <i className="ri-map-pin-line text-white/30 w-3" />
                  <span className="text-white/50">{form.palette_id ? PALETTES.find((p) => p.id === form.palette_id)?.name : "All regions"}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <i className="ri-calendar-line text-white/30 w-3" />
                  <span className="text-white/50">{form.season ? SEASON_LABELS[form.season as Season] : "All seasons"}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <i className="ri-car-line text-white/30 w-3" />
                  <span className="text-white/50">{form.build_types.length > 0 ? form.build_types.join(", ") : "All build types"}</span>
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] p-3">
                <p className="text-xs text-[var(--color-danger)]">{error}</p>
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-50"
              style={{ background: "rgba(34,197,94,0.2)", border: "1px solid rgba(34,197,94,0.35)" }}
            >
              {saving ? (
                <span className="flex items-center justify-center gap-2">
                  <i className="ri-loader-4-line animate-spin" /> Saving...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <i className="ri-save-line" /> {slide ? "Save Changes" : "Create Slide"}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Slide Card (reskinned to light theme) ─────────────────────────────────────

interface SlideCardProps {
  slide: AdminHeroSlide;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
}

function SlideCard({ slide, onEdit, onDelete, onToggle }: SlideCardProps) {
  const season = slide.season as Season | null;
  const seasonColor = season ? SEASON_COLORS[season] : "#a8d5b5";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  return (
    <div
      className="rounded-xl overflow-hidden transition-all"
      style={{
        border: `1px solid ${slide.is_active ? border : "#e8e3da"}`,
        background: "#ffffff",
        opacity: slide.is_active ? 1 : 0.6,
      }}
    >
      {/* Image thumbnail */}
      <div className="relative aspect-video bg-[#f2ede6]">
        <img
          src={slide.image_url}
          alt={slide.title}
          className="w-full h-full object-cover object-top"
          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, #000 65%, transparent) 0%, transparent 55%)" }} />

        {/* Season badge */}
        {season && (
          <div
            className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
            style={{ background: `${seasonColor}25`, border: `1px solid ${seasonColor}50`, color: seasonColor }}
          >
            <i className={`${SEASON_ICONS[season]} text-[9px]`} />
            {SEASON_LABELS[season]}
          </div>
        )}

        {/* Type badge */}
        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold capitalize" style={{ background: "rgba(255,255,255,0.85)", color: textMuted, border: `1px solid ${border}` }}>
          {slide.slide_type}
        </div>

        {/* Active/inactive badge */}
        {!slide.is_active && (
          <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: textFaint }}>
            Inactive
          </div>
        )}

        {/* Overlay headline preview */}
        {slide.overlay_headline && (
          <div className="absolute bottom-2 left-2 right-10">
            <p className="text-xs font-bold text-white leading-snug line-clamp-2">{slide.overlay_headline}</p>
          </div>
        )}
      </div>

      {/* Info row */}
      <div className="p-3" style={{ borderTop: `1px solid ${border}`, background: "var(--color-surface)" }}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: text }}>{slide.title}</p>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              {slide.palette_id && (
                <span className="text-[10px]" style={{ color: textMuted }}>{PALETTES.find((p) => p.id === slide.palette_id)?.name ?? slide.palette_id}</span>
              )}
              {!slide.palette_id && <span className="text-[10px]" style={{ color: textFaint }}>All regions</span>}
              {slide.build_types.length > 0 && (
                <span className="text-[10px]" style={{ color: textFaint }}>· {slide.build_types.join(", ")}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button onClick={onToggle} className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer" style={{ color: slide.is_active ? "#16a34a" : textFaint }} title={slide.is_active ? "Deactivate" : "Activate"}>
              <i className={`${slide.is_active ? "ri-eye-line" : "ri-eye-off-line"} text-sm`} />
            </button>
            <button onClick={onEdit} className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer" style={{ color: textMuted }}>
              <i className="ri-edit-line text-sm" />
            </button>
            <button onClick={onDelete} className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer" style={{ color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#dc2626"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
              <i className="ri-delete-bin-line text-sm" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Tab ──────────────────────────────────────────────────────────────────

export default function HeroSlidesTab() {
  const [slides, setSlides] = useState<AdminHeroSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [editSlide, setEditSlide] = useState<AdminHeroSlide | null | "new">(null);
  const [filterSeason, setFilterSeason] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const fetchSlides = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("hero_slides")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    setSlides((data as AdminHeroSlide[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchSlides(); }, [fetchSlides]);

  const handleDelete = async (id: string) => {
    await supabase.from("hero_slides").delete().eq("id", id);
    setDeleteConfirm(null);
    fetchSlides();
  };

  const handleToggle = async (slide: AdminHeroSlide) => {
    await supabase.from("hero_slides").update({ is_active: !slide.is_active }).eq("id", slide.id);
    fetchSlides();
  };

  const filtered = slides.filter((s) => {
    if (filterSeason !== "all" && s.season !== filterSeason && s.season !== null) return false;
    if (filterSeason === "none" && s.season !== null) return false;
    if (filterType !== "all" && s.slide_type !== filterType) return false;
    return true;
  });

  const seasonCounts = SEASONS.reduce((acc, s) => {
    acc[s] = slides.filter((sl) => sl.season === s).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: text }}>Hero Slides</h2>
          <p className="text-sm mt-0.5" style={{ color: textMuted }}>
            {slides.length} slides · {slides.filter((s) => s.is_active).length} active
          </p>
        </div>
        <button
          onClick={() => setEditSlide("new")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "#16a34a" }}
        >
          <i className="ri-add-line" />New Slide
        </button>
      </div>

      {/* Season coverage overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {SEASONS.map((s) => (
          <button
            key={s}
            onClick={() => setFilterSeason(filterSeason === s ? "all" : s)}
            className="rounded-xl p-4 text-left transition-all cursor-pointer"
            style={{
              background: filterSeason === s ? `${SEASON_COLORS[s]}10` : cardBg,
              border: `1px solid ${filterSeason === s ? SEASON_COLORS[s] + "40" : border}`,
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${SEASON_COLORS[s]}12` }}>
                <i className={`${SEASON_ICONS[s]} text-sm`} style={{ color: SEASON_COLORS[s] }} />
              </div>
              <span className="text-xs font-bold" style={{ color: SEASON_COLORS[s] }}>{SEASON_LABELS[s]}</span>
            </div>
            <p className="text-2xl font-extrabold" style={{ color: text }}>{seasonCounts[s] ?? 0}</p>
            <p className="text-[10px]" style={{ color: textFaint }}>slides</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          {[{ id: "all", label: "All" }, { id: "static", label: "Static" }, { id: "build", label: "Build" }].map((f) => (
            <button key={f.id} onClick={() => setFilterType(f.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={filterType === f.id ? { background: "#1c2b1e", color: "white" } : { color: textMuted }}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          <button onClick={() => setFilterSeason("all")}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={filterSeason === "all" ? { background: "#1c2b1e", color: "white" } : { color: textMuted }}>
            All Seasons
          </button>
          {SEASONS.map((s) => (
            <button key={s} onClick={() => setFilterSeason(filterSeason === s ? "all" : s)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={filterSeason === s
                ? { background: `${SEASON_COLORS[s]}15`, color: SEASON_COLORS[s], border: `1px solid ${SEASON_COLORS[s]}30` }
                : { color: textMuted }}>
              <i className={`${SEASON_ICONS[s]} text-[10px]`} />
              {SEASON_LABELS[s]}
            </button>
          ))}
        </div>
        <span className="text-xs" style={{ color: textFaint }}>{filtered.length} shown</span>
      </div>

      {/* Slides grid */}
      {loading ? (
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="rounded-xl aspect-video animate-pulse" style={{ background: sidebarBg, border: `1px solid ${border}` }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl gap-3" style={{ border: `1px dashed ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "#f0ece4", border: `1px solid ${border}` }}>
            <i className="ri-image-line text-2xl" style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>No slides yet</p>
          <p className="text-xs mb-2" style={{ color: textFaint }}>Create your first slide using the AI assistant</p>
          <button onClick={() => setEditSlide("new")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer"
            style={{ background: "#16a34a" }}>
            <i className="ri-add-line" /> Create First Slide
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {filtered.map((slide) => (
            <SlideCard
              key={slide.id}
              slide={slide}
              onEdit={() => setEditSlide(slide)}
              onDelete={() => setDeleteConfirm(slide.id)}
              onToggle={() => handleToggle(slide)}
            />
          ))}
        </div>
      )}

      {/* Delete confirm modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
          <div className="rounded-2xl p-6 max-w-sm w-full" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
              <i className="ri-delete-bin-line text-xl" style={{ color: "#dc2626" }} />
            </div>
            <h3 className="text-base font-bold text-center mb-2" style={{ color: text }}>Delete Slide?</h3>
            <p className="text-sm text-center mb-5" style={{ color: textMuted }}>This cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-all"
                style={{ border: `1px solid ${border}`, color: textMuted }}>
                Cancel
              </button>
              <button onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#dc2626" }}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide form modal */}
      {editSlide !== null && (
        <SlideFormModal
          slide={editSlide === "new" ? null : editSlide}
          onClose={() => setEditSlide(null)}
          onSaved={() => { setEditSlide(null); fetchSlides(); }}
        />
      )}
    </div>
  );
}
