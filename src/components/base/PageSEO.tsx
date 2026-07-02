/**
 * PageSEO — sets document.title and injects/updates meta tags for each page.
 * Uses React 19 document metadata (no react-helmet-async).
 * Also injects a page-level JSON-LD structured data block.
 */
import { useEffect } from "react";

interface PageSEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonical?: string;
  ogImage?: string;
  /** og:type — defaults to "website". Use "article" for learn/content pages */
  ogType?: "website" | "article";
  /** JSON-LD structured data object — will be serialised and injected */
  structuredData?: object;
  /** If true, adds noindex,nofollow robots meta */
  noIndex?: boolean;
}

const BASE_URL = "https://www.diyoffgridadvisor.com";
const DEFAULT_OG_IMAGE = "https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/8ece735453884c6bded320c8f0b2a4c9.jpeg";

function setMeta(name: string, content: string, property = false) {
  const attr = property ? "property" : "name";
  let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setLink(rel: string, href: string) {
  let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function injectStructuredData(data: object, id: string) {
  const existing = document.getElementById(id);
  if (existing) existing.remove();
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = id;
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

export default function PageSEO({
  title,
  description,
  keywords,
  canonical,
  ogImage = DEFAULT_OG_IMAGE,
  ogType = "website",
  structuredData,
  noIndex = false,
}: PageSEOProps) {
  useEffect(() => {
    // Title
    document.title = title;

    // Standard meta
    setMeta("description", description);
    if (keywords) setMeta("keywords", keywords);
    setMeta("last-modified", new Date().toISOString().split("T")[0]);
    if (noIndex) setMeta("robots", "noindex,nofollow");

    // Canonical
    const canonicalUrl = canonical ? `${BASE_URL}${canonical}` : `${BASE_URL}${window.location.pathname}`;
    setLink("canonical", canonicalUrl);

    // Open Graph
    setMeta("og:title", title, true);
    setMeta("og:description", description, true);
    setMeta("og:url", canonicalUrl, true);
    setMeta("og:image", ogImage, true);
    setMeta("og:type", ogType, true);

    // Twitter
    setMeta("twitter:title", title);
    setMeta("twitter:description", description);
    setMeta("twitter:image", ogImage);
    setMeta("twitter:card", "summary_large_image");

    // Structured data
    if (structuredData) {
      injectStructuredData(structuredData, "page-structured-data");
    }

    // Cleanup: restore base title on unmount
    return () => {
      document.title = "DIY Off-Grid Advisor — Design Your Off-Grid Solar System in Minutes";
    };
  }, [title, description, keywords, canonical, ogImage, ogType, structuredData]);

  return null;
}