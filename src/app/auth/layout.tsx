import * as React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="st-safe-top st-safe-bottom relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[var(--st-bg)] px-4 py-12 text-[var(--st-text)] transition-colors">
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--st-border) 1px, transparent 1px), linear-gradient(to bottom, var(--st-border) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />
      <div
        className="pointer-events-none absolute -top-28 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl"
        style={{ backgroundColor: "var(--st-orange-soft)" }}
      />
      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}
