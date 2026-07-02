import { createContext, useContext, useState, useCallback } from "react";

export interface ViewedUser {
  id: string;
  email: string;
  display_name: string | null;
  role: string;
}

interface AdminViewContextValue {
  viewedUser: ViewedUser | null;
  setViewedUser: (user: ViewedUser | null) => void;
  clearViewedUser: () => void;
  isViewingAs: boolean;
}

const AdminViewContext = createContext<AdminViewContextValue | null>(null);

export function AdminViewProvider({ children }: { children: React.ReactNode }) {
  const [viewedUser, setViewedUserState] = useState<ViewedUser | null>(null);

  const setViewedUser = useCallback((user: ViewedUser | null) => {
    setViewedUserState(user);
  }, []);

  const clearViewedUser = useCallback(() => {
    setViewedUserState(null);
  }, []);

  return (
    <AdminViewContext.Provider
      value={{
        viewedUser,
        setViewedUser,
        clearViewedUser,
        isViewingAs: viewedUser !== null,
      }}
    >
      {children}
    </AdminViewContext.Provider>
  );
}

export function useAdminView() {
  const ctx = useContext(AdminViewContext);
  if (!ctx) throw new Error("useAdminView must be used within AdminViewProvider");
  return ctx;
}