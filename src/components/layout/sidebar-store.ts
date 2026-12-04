import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "@/lib/i18n";

interface SidebarState {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  locale: Locale;
  highContrast: boolean;
  toggleCollapsed: () => void;
  setMobileOpen: (open: boolean) => void;
  toggleHighContrast: () => void;
}

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      isCollapsed: false,
      isMobileOpen: false,
      locale: "en",
      highContrast: false,
      toggleCollapsed: () => set((state) => ({ isCollapsed: !state.isCollapsed })),
      setMobileOpen: (open) => set({ isMobileOpen: open }),
      toggleHighContrast: () =>
        set((state) => ({ highContrast: !state.highContrast })),
    }),
    {
      name: "sitetrack-ui-prefs",
      partialize: (state) => ({
        isCollapsed: state.isCollapsed,
        highContrast: state.highContrast,
      }),
    }
  )
);
