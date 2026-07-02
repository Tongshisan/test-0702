/**
 * PDF Export utilities — browser-based, no server required.
 * Opens a styled print window that the user can Save as PDF.
 */

export interface PdfSection {
  title: string;
  rows: { label: string; value: string; sub?: string }[];
}

export interface PdfDocOptions {
  title: string;
  subtitle?: string;
  meta?: { label: string; value: string }[];
  sections: PdfSection[];
  footer?: string;
  accentColor?: string;
}

const BASE_STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #fff;
    color: #1a1a1a;
    padding: 40px 48px;
    font-size: 13px;
    line-height: 1.5;
  }
  .header { margin-bottom: 32px; border-bottom: 2px solid ACCENT; padding-bottom: 20px; }
  .header-accent { width: 36px; height: 4px; border-radius: 2px; background: ACCENT; margin-bottom: 16px; }
  .title { font-size: 22px; font-weight: 900; color: #1a1a1a; margin-bottom: 4px; }
  .subtitle { font-size: 13px; color: #666; margin-bottom: 12px; }
  .meta-row { display: flex; gap: 20px; flex-wrap: wrap; margin-top: 10px; }
  .meta-item { font-size: 11px; color: #888; }
  .meta-item strong { color: #333; font-weight: 700; }
  .section { margin-bottom: 28px; }
  .section-title {
    font-size: 10px;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #999;
    margin-bottom: 10px;
    padding-bottom: 6px;
    border-bottom: 1px solid #eee;
  }
  .row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 8px 0;
    border-bottom: 1px solid #f5f5f5;
    gap: 16px;
  }
  .row:last-child { border-bottom: none; }
  .row-label { color: #555; font-size: 12px; flex: 1; }
  .row-value { font-weight: 700; color: #1a1a1a; font-size: 12px; text-align: right; flex-shrink: 0; }
  .row-sub { font-size: 10px; color: #aaa; margin-top: 1px; }
  .footer {
    margin-top: 40px;
    padding-top: 16px;
    border-top: 1px solid #eee;
    font-size: 10px;
    color: #bbb;
    display: flex;
    justify-content: space-between;
  }
  @media print {
    body { padding: 24px 32px; }
    .no-print { display: none !important; }
  }
`;

export function openPdfWindow(options: PdfDocOptions): void {
  const accent = options.accentColor ?? "var(--color-learn, #2d6a4f)";
  const styles = BASE_STYLES.replaceAll("ACCENT", accent);

  const metaHtml = options.meta && options.meta.length > 0
    ? `<div class="meta-row">${options.meta.map((m) =>
        `<div class="meta-item"><strong>${m.label}:</strong> ${m.value}</div>`
      ).join("")}</div>`
    : "";

  const sectionsHtml = options.sections.map((sec) => `
    <div class="section">
      <div class="section-title">${sec.title}</div>
      ${sec.rows.map((row) => `
        <div class="row">
          <div class="row-label">${row.label}${row.sub ? `<div class="row-sub">${row.sub}</div>` : ""}</div>
          <div class="row-value">${row.value}</div>
        </div>
      `).join("")}
    </div>
  `).join("");

  const now = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>${options.title}</title>
      <style>${styles}</style>
    </head>
    <body>
      <div class="header">
        <div class="header-accent"></div>
        <div class="title">${options.title}</div>
        ${options.subtitle ? `<div class="subtitle">${options.subtitle}</div>` : ""}
        ${metaHtml}
      </div>
      ${sectionsHtml}
      <div class="footer">
        <span>${options.footer ?? "DIY Off-Grid Advisor · diyoffgridadvisor.com"}</span>
        <span>Generated ${now}</span>
      </div>
      <script>
        window.onload = function() { window.print(); };
      </script>
    </body>
    </html>
  `;

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
}
