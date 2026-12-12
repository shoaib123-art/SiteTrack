"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  Camera,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "./sidebar-store";
import { TRANSLATIONS } from "@/lib/i18n";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { locale } = useSidebarStore();
  const t = TRANSLATIONS[locale];

  const tabs = [
    { key: "today", href: "/dashboard", icon: LayoutDashboard, primary: false },
    { key: "newDpr", href: "/dprs/new", icon: PlusCircle, primary: true },
    { key: "photos", href: "/photos", icon: Camera, primary: false },
    { key: "issues", href: "/issues", icon: AlertTriangle, primary: false },
  ] as const;

  return (
    <nav
      aria-label="Mobile navigation"
      className="st-safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--st-border)] bg-[var(--st-surface)]/95 backdrop-blur-md transition-colors md:hidden"
    >
      <div className="grid grid-cols-4 gap-1.5 px-2 py-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            pathname === tab.href ||
            (tab.href !== "/dashboard" &&
              tab.href !== "/dprs/new" &&
              pathname.startsWith(tab.href));

          if (tab.primary) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="-mt-1 flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[var(--st-orange)] px-2 py-1.5 text-[11px] font-bold text-white shadow-md transition-transform active:scale-95 hover:bg-[var(--st-orange-hover)]"
              >
                <Icon className="h-5 w-5" />
                <span>{t[tab.key]}</span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors",
                isActive
                  ? "bg-[var(--st-orange-soft)] text-[var(--st-orange)]"
                  : "text-[var(--st-text-secondary)] hover:bg-[var(--st-bg-secondary)] hover:text-[var(--st-text)]"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{t[tab.key]}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
