import { create } from "zustand";
import type { Locale } from "@/lib/i18n";

interface SidebarState {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  locale: Locale;
  toggleCollapsed: () => void;
  setMobileOpen: (open: boolean) => void;
  setLocale: (locale: Locale) => void;
}

export const useSidebarStore = create<SidebarState>((set) => ({
  isCollapsed: false,
  isMobileOpen: false,
  locale: "en",
  toggleCollapsed: () => set((state) => ({ isCollapsed: !state.isCollapsed })),
  setMobileOpen: (open) => set({ isMobileOpen: open }),
  setLocale: (locale) => set({ locale }),
}));
