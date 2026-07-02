import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { PageHelpContent } from "@/components/feature/PageHelpDrawer";

interface PageHelpContextValue {
  helpContent: PageHelpContent | null;
  helpColor: string;
  registerHelp: (content: PageHelpContent, color?: string) => void;
  clearHelp: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const PageHelpContext = createContext<PageHelpContextValue>({
  helpContent: null,
  helpColor: "var(--color-build)",
  registerHelp: () => {},
  clearHelp: () => {},
  drawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
});

export function PageHelpProvider({ children }: { children: ReactNode }) {
  const [helpContent, setHelpContent] = useState<PageHelpContent | null>(null);
  const [helpColor, setHelpColor] = useState("var(--color-build)");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const registerHelp = useCallback((content: PageHelpContent, color = "var(--color-build)") => {
    setHelpContent(content);
    setHelpColor(color);
  }, []);

  const clearHelp = useCallback(() => {
    setHelpContent(null);
    setDrawerOpen(false);
  }, []);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  return (
    <PageHelpContext.Provider value={{ helpContent, helpColor, registerHelp, clearHelp, drawerOpen, openDrawer, closeDrawer }}>
      {children}
    </PageHelpContext.Provider>
  );
}

export function usePageHelp() {
  return useContext(PageHelpContext);
}

/**
 * Drop this hook in any page to register its help content.
 * The navbar ? button appears automatically.
 * Clears on unmount so the next page starts fresh.
 */
export function useRegisterPageHelp(content: PageHelpContent, color?: string) {
  const { registerHelp, clearHelp } = usePageHelp();

  useEffect(() => {
    registerHelp(content, color);
    return () => { clearHelp(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}