import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-helpers";
import {
  HardHat,
  FileSpreadsheet,
  ClipboardCheck,
  MapPin,
  BarChart3,
  ShieldCheck,
  WifiOff,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

const FEATURES = [
  {
    icon: FileSpreadsheet,
    title: "BOQ & WBS Automation",
    description:
      "Upload Excel or CSV Bills of Quantities, map columns in minutes, detect anomalies, and generate a structured WBS tree automatically.",
    color: "bg-orange-50 text-orange-600",
  },
  {
    icon: ClipboardCheck,
    title: "Daily Progress Reports",
    description:
      "Submit structured DPRs from the field with manpower, equipment, materials, HSE checks, and geotagged, compressed photo evidence.",
    color: "bg-amber-50 text-amber-600",
  },
  {
    icon: MapPin,
    title: "Sites & Geofenced Attendance",
    description:
      "Add your own sites with Scope of Work, validate staff check-in inside site boundaries, and track field teams cleanly.",
    color: "bg-orange-100 text-orange-700",
  },
  {
    icon: BarChart3,
    title: "Real-Time Dashboards",
    description:
      "Compare BOQ vs actual quantities, earned value, schedule performance, and site compliance across your entire project portfolio.",
    color: "bg-emerald-50 text-emerald-600",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow-sm">
              <HardHat className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900">
                SiteTrack
              </span>
              <span className="ml-2 hidden rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 sm:inline-block">
                SaaS v1.0
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-orange-50"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-orange-700"
            >
              Start Free Trial
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-br from-stone-950 via-orange-950 to-amber-950 py-20 text-white sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/15 px-3.5 py-1.5 text-xs font-medium text-orange-200">
              <ShieldCheck className="h-4 w-4 text-orange-400" />
              Multi-Tenant Construction Monitoring &amp; Supervision Platform
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Monitor Construction Projects with{" "}
              <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
                Confidence
              </span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-stone-300 sm:text-xl">
              Create your projects, add your own sites with Scope of Work, assign
              your staff members, and track Daily Progress Reports, BOQs, and
              geofenced attendance in one simple workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-orange-600/30 transition-all hover:bg-orange-500"
              >
                Start Free Trial
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-stone-600 bg-white/5 px-6 py-3.5 text-base font-semibold text-white backdrop-blur transition-all hover:bg-white/10"
              >
                Open Workspace
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-stone-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-orange-400" />
                14-day free trial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-4 w-4 text-amber-400" />
                Offline-first PWA for field teams
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-orange-400" />
                English &amp; Urdu (RTL) ready
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Simple for Site Staff &amp; Project Owners
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600">
            Every organisation adds its own projects, sites, scopes of work, and
            staff members — no clutter, ready in minutes.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"
              >
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${feature.color}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <HardHat className="h-4 w-4 text-orange-600" />
            <span className="font-semibold text-slate-700">SiteTrack</span>
            <span>· Construction Monitoring SaaS</span>
          </div>
          <p>Multi-tenant · Offline PWA · Audit-ready</p>
        </div>
      </footer>
    </div>
  );
}
