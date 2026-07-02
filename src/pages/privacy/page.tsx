import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";

const LAST_UPDATED = "17 June 2026";
const VERSION = "3.0.0";

interface Section {
  id: string;
  title: string;
  content: string[];
}

const SECTIONS: Section[] = [
  {
    id: "overview",
    title: "1. Who We Are",
    content: [
      "DIY Off-Grid Advisor is a web-based platform operated by an individual based in Melbourne, Victoria, Australia. We provide tools, calculators, educational content, and community features to help people design off-grid solar and electrical systems.",
      "Contact: info@diyoffgridadvisor.com",
      "This Privacy Policy applies to all users of www.diyoffgridadvisor.com and any associated subdomains. It explains how we collect, use, store, and protect your personal data when you use our platform.",
    ],
  },
  {
    id: "data-collection",
    title: "2. What Data We Collect",
    content: [
      "Account Data: When you create an account, we collect your email address and optional display name. We use a passwordless sign-in system — a one-time code is sent to your email to verify your identity. No passwords are stored on our servers.",
      "User-Generated Content: Data you enter into the platform — including system configurations, load profiles, location data, build journal entries, community questions and answers, rig configurations, adventure pins, campsite reports, and price submissions — is stored in our database and associated with your account.",
      "Location Data: If you choose to use location-based features (solar forecasting, regional pricing, campsite finding), we may request access to your approximate location via your browser. This is always optional — you can enter a location manually instead. Location data is used solely to calculate solar irradiance, sun hours, and provide regional features for your area.",
      "Local Storage & Browser Data: We use browser local storage to save your preferences, session state, and temporary system data. This data stays on your device and is not transmitted to our servers unless you are signed in and choose to sync.",
      "Usage Data: We may collect basic usage logs (pages visited, features used, error events) to improve the platform. This data is not linked to personally identifiable information unless you are signed in.",
      "Profile & System Photos: If you upload profile photos or system photos, they are stored securely via our infrastructure provider. You can delete uploaded photos at any time from your profile settings.",
      "Receipt & Image Processing (OCR): Our optional receipt scanning feature transmits your uploaded images to a third-party AI vision service (Anthropic Claude) for optical character recognition. Images are processed in real-time and are not stored by the AI provider beyond the duration of the API request. We do not store receipt images on our servers. See Section 5 for more details on third-party processing.",
      "Payment Data: Payment processing is handled entirely by Stripe. We never receive, store, or have access to your full credit card details. Stripe may share your billing email, payment method type, and the last four digits of your card with us for account management purposes.",
    ],
  },
  {
    id: "how-we-use",
    title: "3. How We Use Your Data",
    content: [
      "We use your data for the following purposes:",
      "• Provide and operate the platform and its features, including calculators, wizards, community tools, trip planning, and marketplace functionality.",
      "• Authenticate your identity and maintain your session via passwordless email sign-in.",
      "• Save and sync your system designs, load profiles, and preferences across devices.",
      "• Calculate solar forecasts, system sizing recommendations, and regional data based on your location.",
      "• Display community content (questions, answers, builds, rigs) you have submitted.",
      "• Send transactional emails (sign-in codes, account notifications, subscription receipts).",
      "• Improve the platform based on usage patterns and feedback.",
      "• Respond to support requests and data access/deletion requests.",
      "We do not sell your data, use it for advertising, or share it with third parties for marketing purposes. We do not use your data to train AI models.",
    ],
  },
  {
    id: "legal-basis",
    title: "4. Legal Basis for Processing (GDPR / UK GDPR)",
    content: [
      "If you are located in the European Economic Area (EEA) or the United Kingdom, we process your personal data under the following legal bases:",
      "Contract Performance: Processing your account data and user-generated content is necessary to provide the service you have signed up for (Art. 6(1)(b) GDPR).",
      "Legitimate Interests: We process usage data and error logs to improve platform stability and security. This is in our legitimate interest and does not override your rights (Art. 6(1)(f) GDPR).",
      "Consent: Where we request optional data (such as location access or receipt scanning), we rely on your explicit consent (Art. 6(1)(a) GDPR). You may withdraw consent at any time by adjusting your browser settings or ceasing use of the relevant feature.",
    ],
  },
  {
    id: "third-party",
    title: "5. Third-Party Data Processors",
    content: [
      "We use the following third-party services to operate the platform. Each acts as a data processor under our instruction and does not use your data for their own purposes.",
      "Supabase (Backend & Authentication): Your account credentials, user-generated content, and system data are stored via Supabase's secure infrastructure. Data is encrypted at rest (AES-256) and in transit (TLS/HTTPS). Supabase is SOC 2 Type II certified. Supabase Privacy Policy: supabase.com/privacy",
      "Vercel (Hosting & CDN): The platform is hosted on Vercel. Vercel may process request metadata (IP address, browser type) for CDN and security purposes. Vercel Privacy Policy: vercel.com/legal/privacy-policy",
      "Stripe (Payments): Payment processing is handled by Stripe. We never store your full card details — all payment data is handled directly by Stripe's secure infrastructure. Stripe Privacy Policy: stripe.com/privacy",
      "Anthropic (AI / Claude Vision): Certain AI-powered features (receipt OCR scanning, AI chat via Watt, build analysis, trip planning) use Anthropic's Claude API. When you use these features, relevant data (such as receipt images, your question text, or system specifications) is transmitted to Anthropic for processing. Anthropic does not use your data to train its models via the API. Data is processed in real-time and is not stored by Anthropic beyond the duration of the API request. For receipt scanning specifically, images are analysed for text extraction only and are not retained. Anthropic Privacy Policy: anthropic.com/privacy",
      "Resend (Email Delivery): Transactional emails (sign-in codes, notifications) are sent via Resend. Your email address is transmitted to Resend for delivery purposes only. Resend Privacy Policy: resend.com/privacy",
    ],
  },
  {
    id: "cookies",
    title: "6. Cookies & Local Storage",
    content: [
      "We primarily use browser local storage (not traditional cookies) to store your preferences, session state, and temporary data. Local storage data stays on your device and is not automatically sent to our servers with each request.",
      "Supabase uses a session token stored in local storage to maintain your authenticated session. This is strictly necessary for the platform to function and does not require your consent under applicable privacy laws.",
      "We display a cookie consent banner on your first visit. Currently, we do not use tracking cookies, advertising cookies, or third-party analytics cookies. The consent banner covers any session-essential tokens and future cookie usage.",
      "If we introduce analytics or advertising tools in the future, we will update this policy and implement appropriate consent mechanisms before doing so.",
    ],
  },
  {
    id: "data-retention",
    title: "7. Data Retention",
    content: [
      "Active accounts: Your data is retained for as long as your account is active. You can delete individual data items (photos, journal entries, system configurations) at any time from within the platform.",
      "Deleted accounts: When you delete your account, your personal data (email, display name, profile photo) is permanently deleted within 30 days. User-generated community content (questions, answers, build journals) may be retained in anonymised form to preserve the integrity of community discussions.",
      "Guest / unauthenticated users: Data stored in your browser's local storage is never transmitted to our servers. It remains on your device until you clear your browser data.",
      "Backups: Encrypted database backups may retain data for up to 90 days after deletion for disaster recovery purposes. These backups are encrypted at rest and access is strictly controlled.",
    ],
  },
  {
    id: "your-rights",
    title: "8. Your Rights",
    content: [
      "Depending on your location, you have the following rights regarding your personal data. To exercise any of these rights, contact us at info@diyoffgridadvisor.com. We will respond within 30 days.",
      "Right of Access: Request a copy of all personal data we hold about you. (AU · EU · UK · CA)",
      "Right to Rectification: Request correction of inaccurate or incomplete data. (AU · EU · UK · CA)",
      "Right to Erasure: Request deletion of your personal data ('right to be forgotten'). (EU · UK · CA)",
      "Right to Portability: Receive your data in a structured, machine-readable format. (EU · UK)",
      "Right to Object: Object to processing based on legitimate interests. (EU · UK)",
      "Right to Restrict Processing: Request that we limit how we use your data. (EU · UK)",
      "Right to Withdraw Consent: Withdraw consent at any time where processing is consent-based. (AU · EU · UK · CA)",
      "Right to Complain: Lodge a complaint with your local data protection authority. (AU · EU · UK · CA)",
      "Australian users: You have rights under the Privacy Act 1988 (Cth) and the Australian Privacy Principles (APPs). You may lodge a complaint with the Office of the Australian Information Commissioner (OAIC) at oaic.gov.au.",
      "EU/EEA users: You may lodge a complaint with your local supervisory authority. A list of EU data protection authorities is available at edpb.europa.eu.",
      "UK users: You have rights under the UK GDPR and the Data Protection Act 2018. You may lodge a complaint with the Information Commissioner's Office (ICO) at ico.org.uk.",
      "Canadian users: You have rights under PIPEDA (Personal Information Protection and Electronic Documents Act). You may lodge a complaint with the Office of the Privacy Commissioner of Canada at priv.gc.ca.",
    ],
  },
  {
    id: "international-transfers",
    title: "9. International Data Transfers",
    content: [
      "Our infrastructure providers (Supabase, Vercel) may store and process data in data centres located in the United States, Australia, and other countries. Where data is transferred outside the EEA or UK, we ensure appropriate safeguards are in place, including:",
      "• Standard Contractual Clauses (SCCs) approved by the European Commission.",
      "• Adequacy decisions where applicable.",
      "• Providers certified under recognised frameworks (SOC 2 Type II, ISO 27001).",
      "For Australian users, data is primarily hosted in or near Australia where available, though some processing may occur in the US through our infrastructure providers.",
    ],
  },
  {
    id: "security",
    title: "10. Security",
    content: [
      "We take reasonable technical and organisational measures to protect your data, including:",
      "• All data in transit is encrypted via HTTPS/TLS.",
      "• All data at rest is encrypted via AES-256 (Supabase).",
      "• Passwordless authentication — no passwords stored, reducing credential theft risk.",
      "• Row-level security (RLS) policies ensure users can only access their own data.",
      "• Access to production systems is restricted to authorised personnel only.",
      "• We maintain a security hall of fame and encourage responsible disclosure of vulnerabilities.",
      "No system is 100% secure. If you discover a security vulnerability, please report it responsibly to info@diyoffgridadvisor.com. We take all reports seriously and will respond promptly.",
    ],
  },
  {
    id: "children",
    title: "11. Children's Privacy",
    content: [
      "This platform is not directed at children under the age of 13 (or 16 in the EU/UK, or the age of digital consent in your jurisdiction). We do not knowingly collect personal data from children. If you believe a child has provided us with personal data, please contact us immediately and we will delete it promptly.",
    ],
  },
  {
    id: "changes",
    title: "12. Changes to This Policy",
    content: [
      "We may update this Privacy Policy from time to time. When we make material changes, we will update the \"Last Updated\" date at the top of this page and, where appropriate, notify you by email or via a platform notification.",
      "If the changes significantly affect how we handle your data, we will provide at least 30 days notice before the changes take effect. Your continued use of the platform after any changes constitutes your acceptance of the updated policy.",
    ],
  },
  {
    id: "contact",
    title: "13. Contact & Data Requests",
    content: [
      "For any privacy-related questions, data access requests, deletion requests, or complaints:",
      "Email: info@diyoffgridadvisor.com",
      "Location: Melbourne, Victoria, Australia",
      "Response time: We aim to acknowledge all data requests within 48 hours and provide a full response within 30 days, as required by applicable privacy laws.",
      "If you are unsatisfied with our response, you have the right to lodge a complaint with your local data protection authority (see Section 8 for regional authority details).",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PageShell
      seoTitle="Privacy Policy — DIY Off-Grid Advisor"
      seoDescription="Privacy Policy for DIY Off-Grid Advisor. Covers Australian Privacy Act 1988, GDPR (EU), UK GDPR, and Canadian PIPEDA. Learn how we collect, use, and protect your data."
      noIndex
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Privacy Policy" }]}
          title="Privacy Policy"
          subtitle={`Last updated: ${LAST_UPDATED} · Version ${VERSION}. Covers: Australian Privacy Act 1988 · GDPR (EU) · UK GDPR · PIPEDA (Canada).`}
          badge={{ label: "Legal", color: "var(--color-build)", icon: "ri-shield-check-line" }}
        />
      }
    >
      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Intro callout */}
        <div
          className="flex items-start gap-4 rounded-xl px-5 py-4 mb-10 border"
          style={{
            background: "color-mix(in srgb, var(--color-build) 6%, transparent)",
            borderColor: "color-mix(in srgb, var(--color-build) 25%, transparent)",
          }}
        >
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
          >
            <i className="ri-shield-check-line text-base" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-build)" }}>Your privacy matters to us</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              This policy explains how DIY Off-Grid Advisor collects, uses, and protects your data. We are committed to transparency and compliance with global privacy standards. We do not sell your data or use it for advertising.
            </p>
          </div>
        </div>

        {/* Table of contents */}
        <div
          className="border rounded-xl p-5 mb-10"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Contents</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="flex items-center gap-2 text-xs transition-colors cursor-pointer py-0.5"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />{s.title}
              </a>
            ))}
          </div>
        </div>

        {/* Sections */}
        <div className="flex flex-col gap-10">
          {SECTIONS.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-20">
              <h2 className="text-base font-bold mb-3 flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
                <span
                  className="w-1 h-4 rounded-full flex-shrink-0"
                  style={{ background: "var(--color-build)" }}
                />{section.title}
              </h2>
              <div className="flex flex-col gap-3 pl-3">
                {section.content.map((para, i) => {
                  const isCallout = para.startsWith("•");
                  const isJurisdiction = para.startsWith("Australian") || para.startsWith("EU/EEA") || para.startsWith("UK users") || para.startsWith("Canadian");
                  return (
                    <p
                      key={i}
                      className={`text-sm leading-relaxed whitespace-pre-line ${isCallout || isJurisdiction ? "text-xs rounded-lg px-4 py-3 border" : ""}`}
                      style={
                        isCallout
                          ? { color: "var(--color-ink-muted)", background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }
                          : isJurisdiction
                          ? { color: "var(--color-ink-muted)", background: "color-mix(in srgb, var(--color-build) 3%, transparent)", borderColor: "color-mix(in srgb, var(--color-build) 15%, transparent)" }
                          : { color: "var(--color-ink-muted)" }
                      }
                    >
                      {para}
                    </p>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Contact footer strip */}
        <div
          className="mt-14 pt-8 border-t flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{ borderColor: "var(--color-border)" }}
        >
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>© {new Date().getFullYear()} DIY Off-Grid Advisor. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>Terms of Service</Link>
            <Link to="/about" className="text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>About Us</Link>
            <a href="mailto:info@diyoffgridadvisor.com" className="text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>Contact</a>
          </div>
        </div>
      </div>
    </PageShell>
  );
}