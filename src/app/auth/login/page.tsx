"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { HardHat, AlertCircle, Lock, Mail, ArrowRight } from "lucide-react";
import { loginSchema, type LoginInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      if (fieldErrors.email?.[0]) setError("email", { message: fieldErrors.email[0] });
      if (fieldErrors.password?.[0]) setError("password", { message: fieldErrors.password[0] });
      return;
    }

    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });

      if (result?.error) {
        setServerError(result.error);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setServerError("Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center text-center text-[var(--st-text)]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--st-orange)] shadow-lg shadow-orange-600/25">
          <HardHat className="h-8 w-8 text-white" />
        </div>
        <span className="mt-4 inline-flex items-center rounded-full bg-[var(--st-orange-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--st-orange)]">
          SiteTrack Field Portal
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--st-text)]">
          Sign in to SiteTrack
        </h1>
        <p className="mt-1 text-sm text-[var(--st-text-secondary)]">
          Built for site engineers &amp; project controls · Offline-ready
        </p>
      </div>

      <Card className="shadow-[var(--st-shadow-elevated)]">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>
            Enter your email and password to open Today&apos;s Progress
          </CardDescription>
        </CardHeader>
        <CardContent>
          {serverError && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="relative">
              <Input
                label="Email Address"
                type="email"
                placeholder="engineer@company.com"
                autoComplete="email"
                error={errors.email?.message}
                {...register("email")}
              />
              <Mail className="pointer-events-none absolute right-3 top-9 h-4 w-4 text-gray-400" />
            </div>

            <div className="relative">
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register("password")}
              />
              <Lock className="pointer-events-none absolute right-3 top-9 h-4 w-4 text-gray-400" />
            </div>

            <Button type="submit" className="min-h-[48px] w-full text-base" size="lg" loading={loading}>
              <span>Continue to Today</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Don&apos;t have an organisation account?{" "}
            <Link
              href="/auth/register"
              className="font-semibold text-orange-600 hover:text-orange-700 hover:underline"
            >
              Start Free Trial
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
