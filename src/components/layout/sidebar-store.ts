import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "@/lib/i18n";

export type ThemeMode = "system" | "light" | "dark";

export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  return false;
}

export function applyDocumentTheme(mode: ThemeMode): boolean {
  if (typeof document === "undefined") return false;
  const isDark = resolveIsDark(mode);
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.classList.toggle("dark-hc", isDark);
  root.dataset.theme = isDark ? "dark" : "light";
  root.style.colorScheme = isDark ? "dark" : "light";

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", isDark ? "#101B2D" : "#F4F6F8");
  }
  return isDark;
}

interface SidebarState {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  locale: Locale;
  themeMode: ThemeMode;
  /** Kept in sync with resolved dark mode for legacy callers */
  highContrast: boolean;
  toggleCollapsed: () => void;
  setMobileOpen: (open: boolean) => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleHighContrast: () => void;
}

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set, get) => ({
      isCollapsed: false,
      isMobileOpen: false,
      locale: "en",
      themeMode: "system",
      highContrast: false,
      toggleCollapsed: () => set((state) => ({ isCollapsed: !state.isCollapsed })),
      setMobileOpen: (open) => set({ isMobileOpen: open }),
      setThemeMode: (mode) => {
        const isDark = applyDocumentTheme(mode);
        set({ themeMode: mode, highContrast: isDark });
      },
      toggleHighContrast: () => {
        const currentlyDark = resolveIsDark(get().themeMode);
        const nextMode: ThemeMode = currentlyDark ? "light" : "dark";
        const isDark = applyDocumentTheme(nextMode);
        set({ themeMode: nextMode, highContrast: isDark });
      },
    }),
    {
      name: "sitetrack-ui-prefs",
      partialize: (state) => ({
        isCollapsed: state.isCollapsed,
        themeMode: state.themeMode,
        highContrast: state.highContrast,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Upgrade older persisted stores that only had highContrast boolean
        if (!state.themeMode) {
          state.themeMode = state.highContrast ? "dark" : "system";
        }
        const isDark = applyDocumentTheme(state.themeMode);
        state.highContrast = isDark;
      },
    }
  )
);
