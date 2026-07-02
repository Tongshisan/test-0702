import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import Footer from "@/pages/home/components/Footer";
import PageSEO from "@/components/base/PageSEO";
import { useAuth } from "@/contexts/AuthContext";
import { useSecurityHealthScore } from "@/hooks/useSecurityHealthScore";

const FEATURES = [
  {
    id: "safety-mode",
    title: "Safety Mode",
    subtitle: "One-Click Panic Button",
    description: "Instantly hide your profile, block all messages, and alert moderators. The only platform with a built-in panic button for harassment situations.",
    icon: "ri-shield-flash-line",
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.08)",
    badge: "Industry First",
    stats: "< 2s activation",
    link: "/profile?tab=privacy",
  },
  {
    id: "predictive-safety",
    title: "Predictive Safety",
    subtitle: "AI-Powered Harassment Prediction",
    description: "Analyzes 8 behavioral signals in real-time to predict harassment risk before it escalates. Proactively nudges users with safety recommendations.",
    icon: "ri-brain-line",
    color: "#7c3aed",
    bgColor: "rgba(124,58,237,0.08)",
    badge: "Industry First",
    stats: "8 signal model",
    link: "/rigs",
  },
  {
    id: "e2ee",
    title: "End-to-End Encryption",
    subtitle: "Secret Conversations",
    description: "Optional E2EE for direct messages using ECDH key exchange and AES-GCM encryption. Private keys stored in IndexedDB, never on our servers.",
    icon: "ri-lock-2-line",
    color: "#1a5c3a",
    bgColor: "rgba(26,92,58,0.08)",
    badge: "Community Platform First",
    stats: "ECDH + AES-GCM",
    link: "/messages",
  },
  {
    id: "ai-moderation",
    title: "AI-Suggested Moderation",
    subtitle: "Risk-Scored Action Recommendations",
    description: "AI analyzes account age, report history, block patterns, and message content to suggest moderator actions with confidence scores.",
    icon: "ri-robot-2-line",
    color: "#0ea5e9",
    bgColor: "rgba(14,165,233,0.08)",
    badge: "Advanced",
    stats: "6-factor risk model",
    link: "/moderation",
  },
  {
    id: "transparency",
    title: "Transparency Reports",
    subtitle: "Public Monthly Safety Stats",
    description: "Auto-generated monthly reports showing safety actions taken, appeals processed, AI moderation accuracy, and community health metrics.",
    icon: "ri-file-chart-line",
    color: "#f59e0b",
    bgColor: "rgba(245,158,11,0.08)",
    badge: "Industry First",
    stats: "Auto-generated monthly",
    link: "/transparency",
  },
  {
    id: "distributed-mod",
    title: "Distributed Moderation",
    subtitle: "Trusted Builder Voting System",
    description: "Community-elected trusted members vote on moderation decisions. Accuracy tracking ensures only high-quality voters retain power.",
    icon: "ri-group-2-line",
    color: "#8b5cf6",
    bgColor: "rgba(139,92,246,0.08)",
    badge: "Advanced",
    stats: "Weighted voting",
    link: "/moderation",
  },
  {
    id: "2fa",
    title: "Two-Factor Authentication",
    subtitle: "TOTP + Passkey Support",
    description: "Full TOTP authenticator app support with QR code setup, backup codes, and passkey integration. Security audit log tracks all events.",
    icon: "ri-smartphone-line",
    color: "var(--color-success)",
    bgColor: "rgba(34,197,94,0.08)",
    badge: "Standard",
    stats: "TOTP + Passkeys",
    link: "/profile?tab=security",
  },
  {
    id: "anomaly-detection",
    title: "Login Anomaly Detection",
    subtitle: "Real-Time Threat Detection",
    description: "Automatically detects new devices, new locations, multiple failed attempts, and unusual login times. Logs to immutable audit trail.",
    icon: "ri-radar-line",
    color: "#ef4444",
    bgColor: "rgba(239,68,68,0.08)",
    badge: "Advanced",
    stats: "4 detection vectors",
    link: "/profile?tab=security",
  },
  {
    id: "content-screening",
    title: "Real-Time Content Screening",
    subtitle: "AI-Powered Message Filtering",
    description: "Every outgoing message is screened for harassment, threats, and inappropriate content. Flagged messages are held for review with confidence scores.",
    icon: "ri-filter-line",
    color: "#06b6d4",
    bgColor: "rgba(6,182,212,0.08)",
    badge: "Standard",
    stats: "Per-message screening",
    link: "/messages",
  },
  {
    id: "contextual-consent",
    title: "Contextual Consent",
    subtitle: "Granular Messaging Controls",
    description: "Users control exactly who can message them: everyone, connections only, or nobody. Location-based restrictions and message request system.",
    icon: "ri-user-settings-line",
    color: "#ec4899",
    bgColor: "rgba(236,72,153,0.08)",
    badge: "Advanced",
    stats: "3-tier control",
    link: "/profile?tab=privacy",
  },
  {
    id: "audit-log",
    title: "Immutable Security Audit Log",
    subtitle: "Complete Event Trail",
    description: "Every security event is logged with timestamp, IP, user agent, and severity. Users can review their complete security history.",
    icon: "ri-shield-check-line",
    color: "#1a5c3a",
    bgColor: "rgba(26,92,58,0.08)",
    badge: "Standard",
    stats: "Immutable logging",
    link: "/profile?tab=security",
  },
  {
    id: "appeals",
    title: "Fair Appeals System",
    subtitle: "48-Hour Review Guarantee",
    description: "Users can appeal any moderation action. Appeals are reviewed by a different moderator within 48 hours with full transparency logging.",
    icon: "ri-scales-3-line",
    color: "var(--color-warning)",
    bgColor: "rgba(249,115,22,0.08)",
    badge: "Standard",
    stats: "48h SLA",
    link: "/profile?tab=appeals",
  },
];

const COMPARISON_DATA = [
  { feature: "Safety Mode (One-Click Panic)", us: true, discord: false, reddit: false, x: false, meta: false },
  { feature: "Predictive Harassment Detection", us: true, discord: false, reddit: false, x: false, meta: false },
  { feature: "End-to-End Encryption (Optional)", us: true, discord: false, reddit: false, x: false, meta: false },
  { feature: "AI-Suggested Mod Actions", us: true, discord: false, reddit: false, x: false, meta: true },
  { feature: "Public Transparency Reports", us: true, discord: false, reddit: false, x: false, meta: false },
  { feature: "Distributed Community Moderation", us: true, discord: false, reddit: true, x: false, meta: false },
  { feature: "TOTP 2FA", us: true, discord: true, reddit: true, x: true, meta: true },
  { feature: "Login Anomaly Detection", us: true, discord: true, reddit: false, x: true, meta: true },
  { feature: "Real-Time Content Screening", us: true, discord: true, reddit: true, x: true, meta: true },
  { feature: "Contextual Consent Controls", us: true, discord: false, reddit: false, x: false, meta: false },
  { feature: "Immutable Security Audit Log", us: true, discord: false, reddit: false, x: false, meta: false },
  { feature: "Fair Appeals (48h SLA)", us: true, discord: false, reddit: false, x: false, meta: false },
];

function FeatureCard({ feature, index }: { feature: typeof FEATURES[0]; index: number }) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), index * 80);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <div
      className="rounded-2xl border overflow-hidden transition-all duration-500 hover:shadow-lg"
      style={{
        background: "#fff",
        borderColor: "#e0dbd0",
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(20px)",
      }}
    >
      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: feature.bgColor }}
          >
            <i className={`${feature.icon} text-lg`} style={{ color: feature.color }} />
          </div>
          <span
            className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
            style={{
              background: feature.badge === "Industry First" ? "rgba(124,58,237,0.1)" : feature.badge === "Advanced" ? "rgba(14,165,233,0.1)" : "rgba(26,92,58,0.1)",
              color: feature.badge === "Industry First" ? "#7c3aed" : feature.badge === "Advanced" ? "#0ea5e9" : "#1a5c3a",
            }}
          >
            {feature.badge}
          </span>
        </div>
        <h3 className="text-sm font-black mb-0.5" style={{ color: "#1c2b1e" }}>{feature.title}</h3>
        <p className="text-[10px] font-semibold mb-2" style={{ color: feature.color }}>{feature.subtitle}</p>
        <p className="text-xs leading-relaxed mb-3" style={{ color: "#6b7c6e" }}>{feature.description}</p>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold" style={{ color: "#9aab9d" }}>{feature.stats}</span>
          <Link
            to={feature.link}
            className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap transition-all"
            style={{ background: feature.bgColor, color: feature.color }}
          >
            Try it <i className="ri-arrow-right-line ml-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function ComparisonTable() {
  const platforms = [
    { key: "us", name: "Off-Grid Build", color: "#1a5c3a", bold: true },
    { key: "discord", name: "Discord", color: "#5865f2", bold: false },
    { key: "reddit", name: "Reddit", color: "#ff4500", bold: false },
    { key: "x", name: "X/Twitter", color: "#1da1f2", bold: false },
    { key: "meta", name: "Meta", color: "#1877f2", bold: false },
  ];

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr style={{ borderBottom: "1px solid #f0ece4" }}>
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider" style={{ color: "#9aab9d", minWidth: 280 }}>Feature</th>
              {platforms.map((p) => (
                <th key={p.key} className="text-center px-3 py-3 text-[10px] font-bold" style={{ color: p.color, minWidth: 100 }}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_DATA.map((row, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #f8f6f1" }}>
                <td className="px-4 py-2.5 text-xs font-semibold" style={{ color: "#1c2b1e" }}>{row.feature}</td>
                {platforms.map((p) => {
                  const hasFeature = row[p.key as keyof typeof row] as boolean;
                  return (
                    <td key={p.key} className="text-center px-3 py-2.5">
                      {hasFeature ? (
                        <i className="ri-check-line text-sm" style={{ color: p.bold ? "#1a5c3a" : "var(--color-success)" }} />
                      ) : (
                        <i className="ri-close-line text-sm" style={{ color: "#dc2626" }} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-3 border-t" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <p className="text-[10px]" style={{ color: "#9aab9d" }}>
          Comparison based on publicly documented features as of April 2026. Data sourced from official documentation and platform policies.
        </p>
      </div>
    </div>
  );
}

export default function SecurityShowcasePage() {
  const { user } = useAuth();
  const { score } = useSecurityHealthScore();
  const [activeSection, setActiveSection] = useState<"features" | "comparison" | "architecture">("features");

  const industryFirstCount = FEATURES.filter((f) => f.badge === "Industry First").length;
  const totalFeatures = FEATURES.length;

  return (
    <div className="min-h-screen" style={{ background: "#f8f6f1", color: "#1c2b1e" }}>
      <PageSEO
        title="Security & Safety Architecture — Off-Grid Build"
        description="Industry-leading security and user protection features. Safety Mode, Predictive Safety, E2EE, AI Moderation, Transparency Reports, and more."
        keywords="community platform security, user protection, harassment prevention, end-to-end encryption, AI moderation"
        canonical="/security-showcase"
      />
      <div>
        {/* Hero */}
        <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0f4c2a 50%, #1c2b1e 100%)" }}>
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-10 left-10 w-64 h-64 rounded-full" style={{ background: "radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)" }} />
            <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full" style={{ background: "radial-gradient(circle, rgba(255,255,255,0.08) 0%, transparent 70%)" }} />
          </div>
          <div className="relative max-w-6xl mx-auto px-6 py-16 md:py-24 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-6" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)" }}>
              <i className="ri-shield-check-line text-xs" style={{ color: "#4ade80" }} />
              <span className="text-[10px] font-bold" style={{ color: "#4ade80" }}>World Cyber & User Protection Conference 2026</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-white mb-4 leading-tight">
              The Most Secure<br />Community Platform
            </h1>
            <p className="text-base md:text-lg max-w-2xl mx-auto mb-8" style={{ color: "rgba(255,255,255,0.7)" }}>
              12 advanced security features. 4 industry-first innovations. Zero compromises on user safety.
            </p>
            <div className="flex flex-wrap justify-center gap-4 mb-8">
              <div className="px-4 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                <p className="text-2xl font-black text-white">{totalFeatures}</p>
                <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.6)" }}>Security Features</p>
              </div>
              <div className="px-4 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                <p className="text-2xl font-black text-white">{industryFirstCount}</p>
                <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.6)" }}>Industry Firsts</p>
              </div>
              <div className="px-4 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                <p className="text-2xl font-black text-white">100%</p>
                <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.6)" }}>Open Source</p>
              </div>
              <div className="px-4 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                <p className="text-2xl font-black text-white">0</p>
                <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.6)" }}>Data Sold</p>
              </div>
            </div>
            {user && score && (
              <div className="inline-flex items-center gap-3 px-4 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                <div className="w-10 h-10 flex items-center justify-center rounded-full" style={{ background: score.score >= 70 ? "rgba(34,197,94,0.3)" : "rgba(245,158,11,0.3)" }}>
                  <i className={`ri-${score.score >= 70 ? "shield-check" : "shield-warning"}-line text-lg`} style={{ color: score.score >= 70 ? "#4ade80" : "#fbbf24" }} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-white">Your Security Score: {score.score}/100</p>
                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                    {score.score >= 80 ? "Excellent protection" : score.score >= 50 ? "Good, room to improve" : "Needs attention"}
                  </p>
                </div>
                <Link
                  to="/profile?tab=security"
                  className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "rgba(255,255,255,0.2)" }}
                >
                  Improve
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Section tabs */}
        <div className="sticky top-0 z-40 border-b" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
          <div className="max-w-6xl mx-auto px-6 flex items-center gap-0">
            {[
              { id: "features" as const, label: "Features", icon: "ri-shield-line" },
              { id: "comparison" as const, label: "Platform Comparison", icon: "ri-bar-chart-grouped-line" },
              { id: "architecture" as const, label: "Architecture", icon: "ri-server-line" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id)}
                className="flex items-center gap-2 px-5 py-3.5 text-xs font-bold cursor-pointer transition-all relative whitespace-nowrap"
                style={{
                  color: activeSection === tab.id ? "#1a5c3a" : "#a0b0a4",
                  borderBottom: activeSection === tab.id ? "2px solid #1a5c3a" : "2px solid transparent",
                }}
              >
                <i className={`${tab.icon} text-sm`} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="max-w-6xl mx-auto px-6 py-8">
          {activeSection === "features" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((feature, i) => (
                <FeatureCard key={feature.id} feature={feature} index={i} />
              ))}
            </div>
          )}

          {activeSection === "comparison" && (
            <div className="space-y-6">
              <div className="text-center mb-8">
                <h2 className="text-xl font-black mb-2" style={{ color: "#1c2b1e" }}>How We Compare</h2>
                <p className="text-sm" style={{ color: "#6b7c6e" }}>
                  Off-Grid Build vs. Discord, Reddit, X/Twitter, and Meta on user safety features.
                </p>
              </div>
              <ComparisonTable />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                <div className="rounded-2xl border p-5 text-center" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                  <p className="text-3xl font-black mb-1" style={{ color: "#1a5c3a" }}>12/12</p>
                  <p className="text-xs font-semibold" style={{ color: "#6b7c6e" }}>Features Implemented</p>
                </div>
                <div className="rounded-2xl border p-5 text-center" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                  <p className="text-3xl font-black mb-1" style={{ color: "#7c3aed" }}>4/12</p>
                  <p className="text-xs font-semibold" style={{ color: "#6b7c6e" }}>Industry-First Innovations</p>
                </div>
                <div className="rounded-2xl border p-5 text-center" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                  <p className="text-3xl font-black mb-1" style={{ color: "#dc2626" }}>0/12</p>
                  <p className="text-xs font-semibold" style={{ color: "#6b7c6e" }}>Features Missing</p>
                </div>
              </div>
            </div>
          )}

          {activeSection === "architecture" && (
            <div className="space-y-6">
              <div className="text-center mb-8">
                <h2 className="text-xl font-black mb-2" style={{ color: "#1c2b1e" }}>Security Architecture</h2>
                <p className="text-sm" style={{ color: "#6b7c6e" }}>
                  How our multi-layered security system works end-to-end.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  {
                    layer: "Layer 1: Prevention",
                    items: ["Contextual consent controls", "Message request system", "Block system with cascade warnings", "Privacy settings per user"],
                    color: "var(--color-success)",
                  },
                  {
                    layer: "Layer 2: Detection",
                    items: ["Real-time content screening (per message)", "Login anomaly detection (4 vectors)", "Predictive safety (8-signal model)", "AI pattern detection for harassment"],
                    color: "#f59e0b",
                  },
                  {
                    layer: "Layer 3: Response",
                    items: ["Safety Mode (one-click panic)", "AI-suggested moderation actions", "Distributed moderation voting", "Automated held message system"],
                    color: "#ef4444",
                  },
                  {
                    layer: "Layer 4: Recovery & Transparency",
                    items: ["Fair appeals system (48h SLA)", "Immutable security audit log", "Public transparency reports", "E2EE secret conversations"],
                    color: "#3b82f6",
                  },
                ].map((layer) => (
                  <div key={layer.layer} className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 rounded-full" style={{ background: layer.color }} />
                      <h3 className="text-sm font-black" style={{ color: "#1c2b1e" }}>{layer.layer}</h3>
                    </div>
                    <ul className="space-y-2">
                      {layer.items.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "#6b7c6e" }}>
                          <i className="ri-check-line text-xs mt-0.5 flex-shrink-0" style={{ color: layer.color }} />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border p-6" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <h3 className="text-sm font-black mb-4" style={{ color: "#1c2b1e" }}>Technology Stack</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "Encryption", value: "ECDH + AES-GCM (Web Crypto API)" },
                    { label: "Auth", value: "Supabase Auth + TOTP + Passkeys" },
                    { label: "Database", value: "PostgreSQL + Row Level Security" },
                    { label: "AI", value: "Claude 3.5 Sonnet (Anthropic)" },
                    { label: "Edge Functions", value: "Deno + Supabase Functions" },
                    { label: "Audit", value: "Immutable append-only log" },
                    { label: "Key Storage", value: "IndexedDB (client-side only)" },
                    { label: "Push", value: "Web Push API + VAPID" },
                  ].map((tech) => (
                    <div key={tech.label} className="p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#9aab9d" }}>{tech.label}</p>
                      <p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>{tech.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CTA */}
        <div className="max-w-6xl mx-auto px-6 pb-12">
          <div className="rounded-2xl p-8 text-center" style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0f4c2a 100%)" }}>
            <h2 className="text-xl font-black text-white mb-2">Ready to Experience It?</h2>
            <p className="text-sm mb-6" style={{ color: "rgba(255,255,255,0.7)" }}>
              Explore the security features in your account. Enable 2FA, try Safety Mode, or review your Security Health Score.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/profile?tab=security"
                className="px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(255,255,255,0.2)", border: "1px solid rgba(255,255,255,0.3)" }}
              >
                <i className="ri-shield-line mr-2" />Security Panel
              </Link>
              <Link
                to="/rigs"
                className="px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#fff", color: "#1a5c3a" }}
              >
                <i className="ri-cpu-line mr-2" />My Rigs
              </Link>
              <Link
                to="/transparency"
                className="px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(255,255,255,0.2)", border: "1px solid rgba(255,255,255,0.3)" }}
              >
                <i className="ri-file-chart-line mr-2" />Transparency Report
              </Link>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}