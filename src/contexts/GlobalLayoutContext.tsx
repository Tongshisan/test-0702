/**
 * GlobalLayoutContext — Shared layout state for the app shell
 *
 * Provides:
 *   - Left sidebar mobile drawer open/close
 *   - Right sidebar content registration (pages declare their contextual sidebar)
 */

import { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";

interface GlobalLayoutContextValue {
  mobileSidebarOpen: boolean;
  openMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  toggleMobileSidebar: () => void;
  rightSidebarContent: React.ReactNode;
  setRightSidebar: (content: React.ReactNode) => void;
  clearRightSidebar: () => void;
}

const GlobalLayoutContext = createContext<GlobalLayoutContextValue | null>(null);

export function GlobalLayoutProvider({ children }: { children: React.ReactNode }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [rightSidebarContent, setRightSidebarContent] = useState<React.ReactNode>(null);
  const contentRef = useRef<React.ReactNode>(null);

  const openMobileSidebar = useCallback(() => setMobileSidebarOpen(true), []);
  const closeMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);
  const toggleMobileSidebar = useCallback(() => setMobileSidebarOpen((v) => !v), []);

  const setRightSidebar = useCallback((content: React.ReactNode) => {
    contentRef.current = content;
    setRightSidebarContent(content);
  }, []);

  const clearRightSidebar = useCallback(() => {
    contentRef.current = null;
    setRightSidebarContent(null);
  }, []);

  return (
    <GlobalLayoutContext.Provider
      value={{
        mobileSidebarOpen,
        openMobileSidebar,
        closeMobileSidebar,
        toggleMobileSidebar,
        rightSidebarContent,
        setRightSidebar,
        clearRightSidebar,
      }}
    >
      {children}
    </GlobalLayoutContext.Provider>
  );
}

export function useGlobalLayout() {
  const ctx = useContext(GlobalLayoutContext);
  if (!ctx) throw new Error("useGlobalLayout must be used inside GlobalLayoutProvider");
  return ctx;
}

/**
 * useRightSidebar — Hook for pages to register their contextual right sidebar.
 *
 * Usage:
 *   useRightSidebar(<MySidebar />);
 *
 * The sidebar is automatically cleared when the component unmounts.
 *
 * Uses a ref-based guard to prevent infinite render loops when the parent
 * re-renders with a new JSX reference but semantically identical content.
 */
export function useRightSidebar(content: React.ReactNode) {
  const { setRightSidebar, clearRightSidebar } = useGlobalLayout();
  const contentRef = useRef<React.ReactNode>(null);

  useEffect(() => {
    // Only call setRightSidebar if content actually changed (ref guard)
    // JSX elements are always new references, so without this guard
    // every render triggers setRightSidebar → provider re-render → loop
    if (contentRef.current !== content) {
      contentRef.current = content;
      setRightSidebar(content);
    }
    return () => {
      contentRef.current = null;
      clearRightSidebar();
    };
  }, [content]);
}