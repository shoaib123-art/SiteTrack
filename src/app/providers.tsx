"use client";

import * as React from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { syncAllPending } from "@/lib/offline-db";
import { hydrateWorkspaceForUser, flushWorkspaceSync } from "@/lib/cloud-sync";
import { useWorkspaceStore } from "@/lib/workspace-store";
import {
  useSidebarStore,
  applyDocumentTheme,
} from "@/components/layout/sidebar-store";

function ThemeWatcher() {
  const themeMode = useSidebarStore((s) => s.themeMode);

  React.useEffect(() => {
    applyDocumentTheme(themeMode);
    if (themeMode !== "system" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const isDark = applyDocumentTheme("system");
      useSidebarStore.setState({ highContrast: isDark });
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [themeMode]);

  return null;
}

function CloudWorkspaceSync() {
  const { data: session, status } = useSession();
  const hydratedTenantRef = React.useRef("");

  // Hydrate workspace (projects, sites, BOQ, DPRs, photos, in-progress draft) whenever signed in
  React.useEffect(() => {
    if (status !== "authenticated" || !session?.user?.tenantId) return;
    const tenantId = session.user.tenantId;
    const email = session.user.email || "";
    if (hydratedTenantRef.current === tenantId) return;
    hydratedTenantRef.current = tenantId;
    void hydrateWorkspaceForUser(tenantId, email);
  }, [status, session]);

  // Debounced background cloud backup on any store change while authenticated
  React.useEffect(() => {
    if (status !== "authenticated" || !session?.user?.tenantId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastLocalTs = useWorkspaceStore.getState().localUpdatedAt;

    const unsub = useWorkspaceStore.subscribe((state) => {
      if (state.localUpdatedAt && state.localUpdatedAt !== lastLocalTs) {
        lastLocalTs = state.localUpdatedAt;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          void flushWorkspaceSync();
        }, 800);
      }
    });

    const handleHide = () => {
      if (document.visibilityState === "hidden") {
        void flushWorkspaceSync();
      }
    };
    const handleOnline = () => {
      void flushWorkspaceSync();
    };

    document.addEventListener("visibilitychange", handleHide);
    window.addEventListener("online", handleOnline);
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleHide);
      window.removeEventListener("online", handleOnline);
    };
  }, [status, session]);

  return null;
}

function OfflineSyncWatcher() {
  const { toast } = useToast();

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const handleOnline = async () => {
      const result = await syncAllPending();
      if (result.synced > 0) {
        toast({
          type: "success",
          title: "Offline records synced",
          description: `${result.synced} queued field record(s) uploaded to the server.`,
        });
      }
      if (result.conflicts > 0) {
        toast({
          type: "warning",
          title: "Sync conflict detected",
          description: `${result.conflicts} DPR(s) conflicted with existing server records and need review.`,
        });
      }
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [toast]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ToastProvider>
        <ThemeWatcher />
        <CloudWorkspaceSync />
        <OfflineSyncWatcher />
        {children}
      </ToastProvider>
    </SessionProvider>
  );
}
