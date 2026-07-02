// usePageContext.ts — replace JSON.parse with safeParseJson
import { useState, useCallback, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { safeParseJson } from "@/lib/safeStorage";

export interface PageContextData {
  page: string;
  data: Record<string, unknown>;
}

const PAGE_CONTEXT_KEY = "watt_page_context";

export function usePageContext(): PageContextData | null {
  const { pathname } = useLocation();
  const [context, setContext] = useState<PageContextData | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(PAGE_CONTEXT_KEY);
    const parsed = safeParseJson(saved, null) as PageContextData | null;
    if (parsed?.page === pathname) {
      setContext(parsed);
      return;
    }
    setContext({ page: pathname, data: {} });
  }, [pathname]);

  return context;
}

export function setPageContext(page: string, data: Record<string, unknown>) {
  try {
    sessionStorage.setItem(PAGE_CONTEXT_KEY, JSON.stringify({ page, data }));
  } catch { /* ignore */ }
}