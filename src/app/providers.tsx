"use client";

import * as React from "react";
import { SessionProvider } from "next-auth/react";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { syncAllPending } from "@/lib/offline-db";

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
        <OfflineSyncWatcher />
        {children}
      </ToastProvider>
    </SessionProvider>
  );
}
