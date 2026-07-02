import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("VITE_PUBLIC_SUPABASE_URL") ?? Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("VITE_PUBLIC_SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";

const SITE_URL = "https://diyoffgridadvisor.com";
const FEED_TITLE = "DIY Off-Grid Advisor — What's New";
const FEED_DESC = "Every feature, fix, and improvement to DIY Off-Grid Advisor. Weekly roundup of platform updates.";

interface ChangelogEntry {
  id: string;
  session_date: string;
  title: string;
  summary: string;
  entry_type: string;
  pages_affected: string[];
  routes_affected: string[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatRssDate(dateStr: string): string {
  return new Date(dateStr + "T12:00:00Z").toUTCString();
}

serve(async (_req: Request) => {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    const { data: entries, error } = await supabase
      .from("decision_log")
      .select("id, session_date, title, summary, entry_type, pages_affected, routes_affected")
      .eq("status", "completed")
      .order("session_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return new Response(`<error>Failed to fetch entries: ${escapeXml(error.message)}</error>`, {
        status: 500,
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      });
    }

    const items = (entries as ChangelogEntry[]).map((entry) => {
      const link = `${SITE_URL}/changelog`;
      const pubDate = formatRssDate(entry.session_date);
      const typeLabel = entry.entry_type.charAt(0).toUpperCase() + entry.entry_type.slice(1);
      const pagesStr = entry.pages_affected?.length ? entry.pages_affected.join(", ") : "";
      const description = `${escapeXml(entry.summary)}\n\nType: ${typeLabel}\nPages: ${pagesStr}`;

      return `    <item>
      <title>${escapeXml(entry.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">${escapeXml(entry.id)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
      <category>${escapeXml(entry.entry_type)}</category>
    </item>`;
    }).join("\n");

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(FEED_TITLE)}</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>${escapeXml(FEED_DESC)}</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/api/changelog-rss" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;

    return new Response(rss, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return new Response(`<error>${escapeXml(msg)}</error>`, {
      status: 500,
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  }
});
