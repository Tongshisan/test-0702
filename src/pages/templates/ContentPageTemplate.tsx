/**
 * ContentPageTemplate — Standard template for content-heavy pages.
 *
 * Use this as the starting point for:
 *   - Guides, explainers, reference pages (Electrical 101, Deep Dive, FAQ, Glossary, etc.)
 *   - Any page that needs: PageShell + ContentHero + sidebar + read progress
 *
 * Copy this file, rename it, and fill in your content sections.
 */

import { useState, useEffect } from "react";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnContinueStrip from "@/components/feature/LearnContinueStrip";

const SIDEBAR_SECTIONS: LearnSidebarSection[] = [
  { id: "section-1", label: "Section One", icon: "ri-book-open-line" },
  { id: "section-2", label: "Section Two", icon: "ri-flashlight-line" },
  { id: "section-3", label: "Section Three", icon: "ri-tools-line" },
];

export default function ContentPageTemplate() {
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0;
      setReadProgress(progress);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const hero = (
    <ContentHero
      breadcrumbs={[
        { label: "Learn Hub", to: "/learn-hub" },
        { label: "Page Title" },
      ]}
      title="Page Title"
      subtitle="One-sentence description of what this page covers. Keep it under 20 words."
      badge={{ label: "Content Badge", icon: "ri-book-open-line", color: "var(--color-learn)" }}
    />
  );

  const sidebar = (
    <LearnSidebar
      sections={SIDEBAR_SECTIONS}
      pageTitle="Page Title"
      readProgress={readProgress}
      filters={[]}
    />
  );

  return (
    <PageShell
      seoTitle="Page Title — Description | DIY Off-Grid Advisor"
      seoDescription="SEO description for this page. 120-160 characters. Include keywords naturally."
      canonical="/page-slug"
      hero={hero}
      sidebar={sidebar}
      sidebarPosition="left"
      maxWidth="max-w-7xl"
      contentPadding="py-6"
    >
      <LearnContinueStrip currentPage="/page-slug" />

      {/* ── Section 1 ── */}
      <section id="section-1" className="py-10 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <h2 className="text-2xl font-black mb-4" style={{ color: "var(--color-ink)" }}>Section One</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Replace this with your actual content. Use the same patterns as electrical-basics:
          cards, tips, warnings, and inline tools.
        </p>
      </section>

      {/* ── Section 2 ── */}
      <section id="section-2" className="py-10 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <h2 className="text-2xl font-black mb-4" style={{ color: "var(--color-ink)" }}>Section Two</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          More content here. Add as many sections as you need.
        </p>
      </section>

      {/* ── Section 3 ── */}
      <section id="section-3" className="py-10">
        <h2 className="text-2xl font-black mb-4" style={{ color: "var(--color-ink)" }}>Section Three</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Final section content.
        </p>
      </section>
    </PageShell>
  );
}