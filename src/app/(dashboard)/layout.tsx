"use client";

import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MobileBottomNav } from "@/components/layout/mobile-nav";
import { useSidebarStore } from "@/components/layout/sidebar-store";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { highContrast } = useSidebarStore();

  React.useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add("dark-hc");
    } else {
      root.classList.remove("dark-hc");
    }
  }, [highContrast]);

  return (
    <div dir="ltr" className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 p-4 pb-24 sm:p-6 md:pb-8 lg:p-8">
          {children}
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}
