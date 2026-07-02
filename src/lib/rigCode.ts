// ── Rig Code utilities ───────────────────────────────────────────────────────
// Unique 6-char shareable identifier per rig. No 0, O, I, 1 to avoid confusion.

const SAFE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRigCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  }
  return code;
}

export function getActiveRigCode(): string | null {
  return localStorage.getItem("offgrid_active_rig_code");
}

export function setActiveRigCode(code: string | null): void {
  if (code) localStorage.setItem("offgrid_active_rig_code", code);
  else localStorage.removeItem("offgrid_active_rig_code");
}

export function formatRigCodeUrl(code: string): string {
  return `${window.location.origin}/wire-guide/${code}`;
}