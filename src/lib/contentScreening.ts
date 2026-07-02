/**
 * Content screening utility — hard-blocks profanity, phone numbers,
 * email addresses, URLs, and hate speech before a post is submitted.
 */

// ─── Profanity list (common English swear words) ─────────────────────────────
const PROFANITY_LIST = [
  "fuck", "fucking", "fucked", "fucker", "fucks",
  "shit", "shitting", "shitty", "bullshit",
  "cunt", "cunts",
  "asshole", "arsehole", "ass", "arse",
  "bitch", "bitches",
  "bastard", "bastards",
  "dick", "dicks", "dickhead",
  "cock", "cocks",
  "piss", "pissed",
  "wank", "wanker", "wankers",
  "twat", "twats",
  "prick", "pricks",
  "damn", "dammit",
  "crap",
  "slut", "whore",
  "nigger", "nigga",
  "faggot", "fag",
  "retard", "retarded",
];

// ─── Hate speech / slur patterns ─────────────────────────────────────────────
const HATE_SPEECH_PATTERNS = [
  /\b(kill\s+(all|every)\s+\w+)\b/i,
  /\b(hate\s+(all|every)\s+\w+)\b/i,
  /\b(go\s+kill\s+yourself)\b/i,
  /\b(kys)\b/i,
  /\b(die\s+you)\b/i,
  /\b(terrorist|terrorism)\b/i,
  /\b(nazi|nazis)\b/i,
  /\b(white\s+supremac)/i,
];

// ─── Phone number patterns (AU + international) ───────────────────────────────
const PHONE_PATTERNS = [
  /\b04\d{2}\s?\d{3}\s?\d{3}\b/,           // AU mobile: 04xx xxx xxx
  /\b\+61\s?4\d{2}\s?\d{3}\s?\d{3}\b/,     // AU intl mobile
  /\b\+61\s?\d[\s\d]{8,12}\b/,             // AU intl general
  /\b0[2-9]\s?\d{4}\s?\d{4}\b/,            // AU landline
  /\b\+1[\s\-]?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{4}\b/, // US/CA
  /\b\+\d{1,3}[\s\-]?\d{6,14}\b/,          // Generic international
  /\b\d{10,11}\b/,                          // 10-11 digit number (likely phone)
];

// ─── Email patterns ───────────────────────────────────────────────────────────
const EMAIL_PATTERN = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/;

// ─── URL patterns ─────────────────────────────────────────────────────────────
const URL_PATTERN =
  /(?:https?:\/\/|www\.)[^\s<>"']+|[a-zA-Z0-9\-]+\.(com|net|org|io|co|au|uk|nz|ca|de|fr|info|biz|shop|store|online|site|app|dev|tech|solar|energy)[^\s<>"']*/i;

export interface ScreeningResult {
  blocked: boolean;
  violations: ScreeningViolation[];
}

export interface ScreeningViolation {
  type: "profanity" | "phone" | "email" | "url" | "hate_speech";
  label: string;
  detail: string;
}

function normalise(text: string): string {
  // Replace common leet-speak substitutions
  return text
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/\$/g, "s")
    .replace(/@/g, "a")
    .replace(/\*/g, "")
    .replace(/\./g, "");
}

export function screenContent(text: string): ScreeningResult {
  const violations: ScreeningViolation[] = [];
  const norm = normalise(text);

  // 1. Profanity check
  for (const word of PROFANITY_LIST) {
    const re = new RegExp(`\\b${word}\\b`, "i");
    if (re.test(norm)) {
      violations.push({
        type: "profanity",
        label: "Profanity",
        detail: "Your post contains language that violates our community guidelines. Please keep it clean and respectful.",
      });
      break;
    }
  }

  // 2. Hate speech check
  for (const pattern of HATE_SPEECH_PATTERNS) {
    if (pattern.test(text)) {
      violations.push({
        type: "hate_speech",
        label: "Hate Speech",
        detail: "Your post contains content that may be considered hateful or harmful. This is not allowed in our community.",
      });
      break;
    }
  }

  // 3. Phone number check
  for (const pattern of PHONE_PATTERNS) {
    if (pattern.test(text)) {
      violations.push({
        type: "phone",
        label: "Phone Number Detected",
        detail: "Sharing personal phone numbers publicly is not allowed. Please use private messaging for contact details.",
      });
      break;
    }
  }

  // 4. Email check
  if (EMAIL_PATTERN.test(text)) {
    violations.push({
      type: "email",
      label: "Email Address Detected",
      detail: "Sharing email addresses publicly is not allowed. Please use private messaging for contact details.",
    });
  }

  // 5. URL check
  if (URL_PATTERN.test(text)) {
    violations.push({
      type: "url",
      label: "External Link Detected",
      detail: "Posting external links is not permitted. If you have a relevant resource, describe it in text instead.",
    });
  }

  return {
    blocked: violations.length > 0,
    violations,
  };
}

export function getViolationIcon(type: ScreeningViolation["type"]): string {
  switch (type) {
    case "profanity": return "ri-forbid-line";
    case "hate_speech": return "ri-alert-line";
    case "phone": return "ri-phone-line";
    case "email": return "ri-mail-line";
    case "url": return "ri-link-unlink";
    default: return "ri-error-warning-line";
  }
}
