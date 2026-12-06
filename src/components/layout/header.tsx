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
  RefreshCw,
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
import { useSidebarStore } from "./sidebar-store";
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
  const { setMobileOpen, highContrast, toggleHighContrast } = useSidebarStore();
  const { toast } = useToast();
  const { sites, dprs } = useWorkspaceStore();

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

  const userName = session?.user?.name || "Workspace User";
  const userEmail = session?.user?.email || "Account Ready";
  const userRole = ROLE_LABELS[session?.user?.role || "ORG_ADMIN"] || "Admin";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-orange-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={handleManualSync}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
            isOnline
              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              : "bg-amber-50 text-amber-800 hover:bg-amber-100"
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
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {syncing && <RefreshCw className="h-2.5 w-2.5 animate-spin" />}
              {pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={toggleHighContrast}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-orange-50"
          title="Toggle Dark / High-Contrast sunlight mode"
        >
          {highContrast ? (
            <Sun className="h-3.5 w-3.5 text-orange-500" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-orange-600" />
          )}
          <span className="hidden sm:inline">
            {highContrast ? "Daylight" : "Dark"}
          </span>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger className="relative rounded-lg p-2 text-slate-600 hover:bg-orange-50">
            <Bell className="h-5 w-5" />
            {sitesMissingDpr.length > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-orange-600 text-[10px] font-bold text-white">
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
                  <p className="font-medium text-slate-900">All caught up</p>
                  <p className="text-xs text-slate-500">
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
                    <p className="font-medium text-slate-900">Daily Report Due</p>
                    <p className="text-xs text-slate-500">
                      {site.name} has no DPR submitted for today yet.
                    </p>
                  </div>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-orange-50">
            <Avatar name={userName} size="sm" />
            <div className="hidden text-left md:block">
              <p className="text-xs font-semibold text-slate-900">{userName}</p>
              <p className="text-[11px] text-slate-500">{userRole}</p>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>
              <p className="text-sm font-medium text-slate-900">{userName}</p>
              <p className="truncate text-xs font-normal text-slate-500">
                {userEmail}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <User className="h-4 w-4 text-slate-500" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <Settings className="h-4 w-4 text-slate-500" />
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
