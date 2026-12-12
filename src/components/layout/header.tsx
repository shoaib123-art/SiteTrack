"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Bell,
  Menu,
  Search,
  LogOut,
  Settings,
  User,
  Wifi,
  WifiOff,
  Moon,
  Sun,
  Monitor,
  RefreshCw,
  MapPin,
  ChevronDown,
  Check,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSidebarStore, resolveIsDark, type ThemeMode } from "./sidebar-store";
import { getPendingSyncCount, syncAllPending } from "@/lib/offline-db";
import { flushWorkspaceSync } from "@/lib/cloud-sync";
import { ROLE_LABELS } from "@/lib/constants";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore } from "@/lib/workspace-store";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function Header() {
  const router = useRouter();
  const { data: session } = useSession();
  const { setMobileOpen, themeMode, setThemeMode } = useSidebarStore();
  const { toast } = useToast();
  const { sites, dprs, lastSelectedSiteId, setLastSelectedSiteId } =
    useWorkspaceStore();

  const [searchQuery, setSearchQuery] = React.useState("");
  const isOnline = React.useSyncExternalStore(
    subscribeOnlineStatus,
    () => navigator.onLine,
    () => true
  );
  const [pendingCount, setPendingCount] = React.useState(0);
  const [syncing, setSyncing] = React.useState(false);

  React.useEffect(() => {
    getPendingSyncCount().then(setPendingCount).catch(() => undefined);
    const interval = setInterval(() => {
      getPendingSyncCount().then(setPendingCount).catch(() => undefined);
    }, 10000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    if (!isOnline) {
      toast({
        type: "warning",
        title: "You are offline",
        description: "Queued records will sync automatically once internet returns.",
      });
      return;
    }
    setSyncing(true);
    try {
      const result = await syncAllPending();
      await flushWorkspaceSync();
      const remaining = await getPendingSyncCount();
      setPendingCount(remaining);
      toast({
        type: "success",
        title: "Sync completed",
        description:
          result.synced > 0
            ? `Synced ${result.synced} item(s) and backed up workspace.`
            : "Workspace & photos synced to your account.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const todayStr = new Date().toISOString().split("T")[0];
  const sitesMissingDpr = sites.filter(
    (s) => !dprs.some((d) => d.siteId === s.id && d.date === todayStr)
  );

  const activeSite =
    sites.find((s) => s.id === lastSelectedSiteId) || sites[0] || null;
  const resolvedDark = resolveIsDark(themeMode);

  const userName = session?.user?.name || "Workspace User";
  const userEmail = session?.user?.email || "Account Ready";
  const userRole = ROLE_LABELS[session?.user?.role || "ORG_ADMIN"] || "Admin";

  const themeOptions: Array<{
    value: ThemeMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <header className="st-safe-top sticky top-0 z-20 flex min-h-16 items-center justify-between gap-2.5 border-b border-[var(--st-border)] bg-[var(--st-surface)]/95 px-3.5 backdrop-blur-md transition-colors sm:gap-4 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--st-text-secondary)] hover:bg-[var(--st-bg-secondary)] hover:text-[var(--st-text)] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Search input */}
        <div className="relative min-w-0 flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--st-text-secondary)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && searchQuery.trim()) {
                router.push(`/projects?search=${encodeURIComponent(searchQuery.trim())}`);
              }
            }}
            placeholder="Search sites, projects, or BOQ..."
            className="h-10 w-full rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] pl-9 pr-3.5 text-sm text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] transition-colors focus:border-[var(--st-orange)] focus:bg-[var(--st-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]/25"
          />
        </div>

        {/* Desktop Site Selector */}
        {sites.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="hidden h-10 max-w-[220px] items-center gap-2 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] px-3 text-xs font-semibold text-[var(--st-text)] transition-colors hover:border-[var(--st-orange)] md:inline-flex"
              aria-label="Switch active site"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--st-orange)]" />
              <span className="truncate">
                {activeSite ? activeSite.name : "Select Site"}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--st-text-secondary)]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Active Site Context</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {sites.map((site) => {
                const selected = site.id === activeSite?.id;
                return (
                  <DropdownMenuItem
                    key={site.id}
                    onClick={() => {
                      setLastSelectedSiteId(site.id);
                      toast({
                        type: "info",
                        title: `Site switched to ${site.name}`,
                      });
                    }}
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--st-orange)]" />
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-xs font-semibold text-[var(--st-text)]">
                        {site.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--st-text-secondary)]">
                        {site.code}
                      </p>
                    </div>
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--st-orange)]" />
                    )}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push("/sites")}>
                <span className="text-xs font-semibold text-[var(--st-orange)]">
                  Manage all sites
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <button
            type="button"
            onClick={() => router.push("/sites")}
            className="hidden h-10 items-center gap-1.5 rounded-xl border border-dashed border-[var(--st-border)] px-3 text-xs font-semibold text-[var(--st-text-secondary)] transition-colors hover:border-[var(--st-orange)] hover:text-[var(--st-orange)] md:inline-flex"
          >
            <MapPin className="h-3.5 w-3.5 text-[var(--st-orange)]" />
            <span>Add Site</span>
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Connection / Sync Status */}
        <button
          type="button"
          onClick={handleManualSync}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3 ${
            isOnline
              ? "bg-[var(--st-success-soft)] text-[var(--st-success)] hover:brightness-95"
              : "bg-[var(--st-warning-soft)] text-[var(--st-warning)] hover:brightness-95"
          }`}
          title="Connection and offline queue status"
        >
          {isOnline ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {isOnline ? "Synced" : "Saved on phone"}
          </span>
          {pendingCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--st-orange)] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {syncing && <RefreshCw className="h-2.5 w-2.5 animate-spin" />}
              {pendingCount}
            </span>
          )}
        </button>

        {/* Global Dark / Light / System Theme Switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] px-2.5 text-xs font-semibold text-[var(--st-text)] transition-colors hover:border-[var(--st-orange)]"
            title="Switch theme (Light / Dark / System)"
            aria-label="Theme mode"
          >
            {resolvedDark ? (
              <Moon className="h-3.5 w-3.5 text-[var(--st-orange)]" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[var(--st-orange)]" />
            )}
            <span className="hidden sm:inline">
              {themeMode === "system"
                ? "Auto"
                : themeMode === "dark"
                  ? "Dark"
                  : "Light"}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuLabel>Theme Mode</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.value;
              return (
                <DropdownMenuItem
                  key={opt.value}
                  onClick={() => setThemeMode(opt.value)}
                >
                  <Icon className="h-4 w-4 text-[var(--st-orange)]" />
                  <span className="flex-1 text-left font-medium">{opt.label}</span>
                  {active && (
                    <Check className="h-3.5 w-3.5 text-[var(--st-orange)]" />
                  )}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--st-text-secondary)] hover:bg-[var(--st-bg-secondary)] hover:text-[var(--st-text)]"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            {sitesMissingDpr.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--st-orange)] text-[10px] font-bold text-white">
                {sitesMissingDpr.length}
              </span>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {sitesMissingDpr.length === 0 ? (
              <DropdownMenuItem onClick={() => router.push("/dprs")}>
                <div className="space-y-0.5 text-left">
                  <p className="font-medium text-[var(--st-text)]">All caught up</p>
                  <p className="text-xs text-[var(--st-text-secondary)]">
                    Add sites and submit daily reports to track alerts here.
                  </p>
                </div>
              </DropdownMenuItem>
            ) : (
              sitesMissingDpr.slice(0, 4).map((site) => (
                <DropdownMenuItem
                  key={site.id}
                  onClick={() => router.push(`/dprs/new?siteId=${site.id}`)}
                >
                  <div className="space-y-0.5 text-left">
                    <p className="font-medium text-[var(--st-text)]">
                      Daily Report Due
                    </p>
                    <p className="text-xs text-[var(--st-text-secondary)]">
                      {site.name} has no DPR submitted for today yet.
                    </p>
                  </div>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-xl p-1 hover:bg-[var(--st-bg-secondary)]">
            <Avatar name={userName} size="sm" />
            <div className="hidden text-left md:block">
              <p className="text-xs font-semibold text-[var(--st-text)]">{userName}</p>
              <p className="text-[11px] text-[var(--st-text-secondary)]">{userRole}</p>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>
              <p className="text-sm font-semibold text-[var(--st-text)]">{userName}</p>
              <p className="truncate text-xs font-normal text-[var(--st-text-secondary)]">
                {userEmail}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <User className="h-4 w-4 text-[var(--st-text-secondary)]" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <Settings className="h-4 w-4 text-[var(--st-text-secondary)]" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onClick={async () => {
                await flushWorkspaceSync();
                signOut({ callbackUrl: "/auth/login" });
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
