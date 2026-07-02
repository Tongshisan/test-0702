import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";
import PageShell from "@/components/feature/PageShell";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";

export default function SecurityPage() {
  const navigate = useNavigate();
  const palette = usePalette();
  const accent = palette.learn;
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText("security@diyoffgridadvisor.com").then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <PageShell seoTitle="Security Programme | DIY Off-Grid Advisor" seoDescription="Security vulnerability reporting and Sentinel programme.">
      <div>
        {/* Hero */}
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-3xl mx-auto px-6 py-16 text-center">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: `${accent}15`, border: `1px solid ${accent}25` }}>
                <i className="ri-shield-keyhole-line text-lg" style={{ color: accent }} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Security</span>
            </div>
            <h1 className="text-4xl font-black mb-4" style={{ color: text }}>Responsible Disclosure Policy</h1>
            <p className="text-lg leading-relaxed" style={{ color: textMuted }}>
              We take security seriously. If you&apos;ve found a vulnerability, we want to hear from you — and we promise to respond quickly and credit your work.
            </p>
          </div>
        </div>

        <div className="max-w-3xl mx-auto px-6 py-16 flex flex-col gap-10">
          {/* Our commitment */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Our Commitment to You</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon: "ri-time-line", title: "48-hour response", desc: "We acknowledge every valid security report within 48 hours of receipt.", color: accent },
                { icon: "ri-tools-line", title: "30-day fix target", desc: "We aim to fix verified vulnerabilities within 30 days of confirmation.", color: "#f97316" },
                { icon: "ri-trophy-line", title: "Public credit", desc: "With your permission, we credit you in our changelog and Hall of Fame.", color: "var(--color-success)" },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-3" style={{ background: `${item.color}12` }}>
                    <i className={`${item.icon} text-base`} style={{ color: item.color }} />
                  </div>
                  <p className="text-sm font-extrabold mb-1" style={{ color: text }}>{item.title}</p>
                  <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* How to report */}
          <div className="rounded-2xl p-6" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>How to Report</p>
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${accent}12` }}>
                  <span className="text-xs font-black" style={{ color: accent }}>1</span>
                </div>
                <div>
                  <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Use our secure report form</p>
                  <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                    The fastest way — your report goes directly to our admin team and is never publicly visible.
                  </p>
                  <button
                    onClick={() => navigate("/report-issue")}
                    className="flex items-center gap-1.5 mt-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
                  >
                    <i className="ri-shield-keyhole-line text-xs" />Submit via secure form
                  </button>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${accent}12` }}>
                  <span className="text-xs font-black" style={{ color: accent }}>2</span>
                </div>
                <div>
                  <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Or email us directly</p>
                  <p className="text-xs leading-relaxed mb-2" style={{ color: textMuted }}>
                    For complex reports or if you prefer email, reach us at:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="px-3 py-1.5 rounded-lg text-sm font-mono" style={{ background: bg, border: `1px solid ${border}`, color: text }}>
                      security@diyoffgridadvisor.com
                    </code>
                    <button
                      onClick={handleCopyEmail}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                      style={{ border: `1px solid ${border}`, color: copied ? "var(--color-success)" : textMuted, background: cardBg }}
                    >
                      <i className={`${copied ? "ri-check-line" : "ri-clipboard-line"} text-xs`} />
                      {copied ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* What to include */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>What to Include in Your Report</p>
            <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
              {[
                { icon: "ri-file-text-line", label: "Description", desc: "A clear description of the vulnerability and its potential impact" },
                { icon: "ri-repeat-line", label: "Steps to reproduce", desc: "Detailed steps so we can verify and reproduce the issue" },
                { icon: "ri-screenshot-line", label: "Evidence", desc: "Screenshots, videos, or proof-of-concept code (if applicable)" },
                { icon: "ri-user-line", label: "Your contact", desc: "How we can reach you for follow-up questions" },
              ].map((item, i, arr) => (
                <div
                  key={item.label}
                  className="flex items-start gap-3 px-5 py-4"
                  style={{ borderBottom: i < arr.length - 1 ? `1px solid ${border}` : undefined, background: cardBg }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${accent}10` }}>
                    <i className={`${item.icon} text-sm`} style={{ color: accent }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: text }}>{item.label}</p>
                    <p className="text-xs" style={{ color: textMuted }}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Safe harbour */}
          <div className="rounded-2xl p-6" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}15` }}>
                <i className="ri-scales-3-line text-base" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-sm font-extrabold mb-2" style={{ color: text }}>Safe Harbour</p>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                  We will not pursue legal action against researchers who discover and report security vulnerabilities in good faith, provided they:
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {[
                    "Do not access, modify, or delete user data beyond what is necessary to demonstrate the vulnerability",
                    "Do not perform denial-of-service attacks or disrupt platform availability",
                    "Do not publicly disclose the vulnerability before we have had a reasonable opportunity to fix it",
                    "Report the vulnerability to us promptly and in good faith",
                  ].map((rule) => (
                    <li key={rule} className="flex items-start gap-2">
                      <i className="ri-check-line text-xs mt-0.5 flex-shrink-0" style={{ color: accent }} />
                      <span className="text-xs" style={{ color: textMuted }}>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Out of scope */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Out of Scope</p>
            <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="flex flex-col gap-2">
                {[
                  "Social engineering attacks against our team or users",
                  "Physical attacks against our infrastructure",
                  "Denial of service attacks",
                  "Spam or content abuse",
                  "Issues in third-party services we use (report those to the vendor directly)",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <i className="ri-close-line text-xs mt-0.5 flex-shrink-0 text-[var(--color-danger)]" />
                    <span className="text-xs" style={{ color: textMuted }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hall of Fame CTA */}
          <div className="rounded-2xl p-6 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: `${accent}12` }}>
              <i className="ri-trophy-line text-xl" style={{ color: accent }} />
            </div>
            <p className="text-base font-extrabold mb-1" style={{ color: text }}>Security Hall of Fame</p>
            <p className="text-sm mb-4" style={{ color: textMuted }}>
              Researchers who have helped make our platform safer are recognised here.
            </p>
            <button
              onClick={() => navigate("/security/hall-of-fame")}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
            >
              <i className="ri-award-line text-sm" />View Hall of Fame
            </button>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
