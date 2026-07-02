import { useState } from "react";

const CANNED_TEMPLATES = [
  { id: "first_warning", label: "First Warning", text: "Hi there — this is a friendly reminder about our community guidelines. Please review them to keep the space welcoming for everyone. No action taken this time, just a heads up." },
  { id: "spam_notice", label: "Spam Notice", text: "Your recent post was flagged as potentially promotional/spam. We allow genuine recommendations but not repeated self-promotion. Please keep contributions helpful and non-commercial." },
  { id: "off_topic", label: "Off-Topic", text: "Thanks for engaging! This post seems off-topic for this section. Please post in the relevant category or check our topic guide for where things belong." },
  { id: "guideline_reminder", label: "Guideline Reminder", text: "Just a quick reminder to keep discussions respectful and on-topic. We value diverse opinions but ask everyone to engage constructively. Let us know if you have questions about the guidelines." },
  { id: "suspension_notice", label: "Suspension Notice", text: "Your account has been suspended due to repeated violations of our community guidelines. The suspension will last [X days]. If you believe this was in error, you can appeal by replying to this message." },
  { id: "welcome_back", label: "Welcome Back", text: "Welcome back! Your suspension has been lifted. We appreciate your patience and look forward to your positive contributions going forward." },
  { id: "content_removed", label: "Content Removed", text: "Your post was removed because it [reason]. This doesn't count as a warning — just a content adjustment. Feel free to repost with the relevant changes." },
  { id: "positive_feedback", label: "Positive Feedback", text: "Just wanted to say thanks for your consistently great contributions to the community. Your detailed answers really help other builders. Keep it up!" },
];

interface Props {
  onSelect: (text: string) => void;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function CannedResponses({ onSelect, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
        style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#f59e0b"; (e.currentTarget as HTMLElement).style.color = "#92400e"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}
      >
        <i className="ri-file-list-line text-xs" />
        Canned Response
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[400]" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 top-full mt-1 z-[401] w-80 rounded-xl overflow-hidden flex flex-col gap-0"
            style={{ background: cardBg, border: `1px solid ${border}`, boxShadow: "0 8px 32px color-mix(in srgb, #0000.12)" }}
          >
            <div className="px-3 py-2" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Quick Templates</p>
            </div>
            {CANNED_TEMPLATES.map((t) => (
              <button
                key={t.id}
                onClick={() => { onSelect(t.text); setOpen(false); }}
                className="text-left px-3 py-2.5 transition-colors cursor-pointer"
                style={{ borderBottom: `1px solid ${border}` }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${sidebarBg}`; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <p className="text-xs font-semibold" style={{ color: text }}>{t.label}</p>
                <p className="text-[10px] line-clamp-2 mt-0.5" style={{ color: textMuted }}>{t.text}</p>
              </button>
            ))}
            <div className="px-3 py-2" style={{ background: sidebarBg }}>
              <p className="text-[9px]" style={{ color: textFaint }}>Select a template — you can edit before sending</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}