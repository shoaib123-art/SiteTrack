"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  HardHat,
  LayoutDashboard,
  FolderKanban,
  MapPin,
  FileSpreadsheet,
  ClipboardList,
  UserCheck,
  Users,
  Flag,
  BarChart3,
  AlertTriangle,
  Settings,
  ChevronLeft,
  ChevronRight,
  Building2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "./sidebar-store";
import { TRANSLATIONS } from "@/lib/i18n";

const NAV_ITEMS = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "projects", href: "/projects", icon: FolderKanban },
  { key: "sites", href: "/sites", icon: MapPin },
  { key: "boq", href: "/boq", icon: FileSpreadsheet },
  { key: "dprs", href: "/dprs", icon: ClipboardList },
  { key: "attendance", href: "/attendance", icon: UserCheck },
  { key: "staff", href: "/staff", icon: Users },
  { key: "milestones", href: "/milestones", icon: Flag },
  { key: "reports", href: "/reports", icon: BarChart3 },
  { key: "issues", href: "/issues", icon: AlertTriangle },
  { key: "settings", href: "/settings", icon: Settings },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { isCollapsed, isMobileOpen, toggleCollapsed, setMobileOpen, locale } =
    useSidebarStore();

  const t = TRANSLATIONS[locale];
  const tenantName = session?.user?.tenantName || "My Workspace";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-stone-900 text-stone-100">
      <div className="flex h-16 items-center justify-between border-b border-stone-800 px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 overflow-hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-600 text-white shadow-sm">
            <HardHat className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="truncate">
              <span className="text-lg font-bold tracking-tight text-white">
                SiteTrack
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-orange-400">
                Supervision SaaS
              </span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={toggleCollapsed}
          className="hidden rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white lg:inline-flex"
          aria-label="Toggle sidebar"
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={isCollapsed ? t[item.key] : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-stone-300 hover:bg-stone-800 hover:text-white",
                isCollapsed && "justify-center px-2"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!isCollapsed && <span className="truncate">{t[item.key]}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-stone-800 p-3">
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg bg-stone-800/80 px-3 py-2.5",
            isCollapsed && "justify-center px-2"
          )}
        >
          <Building2 className="h-4 w-4 shrink-0 text-orange-400" />
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {tenantName}
              </p>
              <p className="truncate text-[11px] text-stone-400">
                Active Organisation
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden shrink-0 transition-all duration-200 lg:block",
          isCollapsed ? "w-[72px]" : "w-[280px]"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[280px] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
