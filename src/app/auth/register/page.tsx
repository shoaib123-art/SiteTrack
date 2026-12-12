"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { HardHat, AlertCircle, Building2 } from "lucide-react";
import { registerSchema, type RegisterInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { score, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score, label: "Good", color: "bg-orange-500" };
  return { score, label: "Strong", color: "bg-emerald-500" };
}

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({
    defaultValues: {
      name: "",
      email: "",
      organisationName: "",
      password: "",
      confirmPassword: "",
    },
  });

  const passwordVal = watch("password") || "";
  const strength = getPasswordStrength(passwordVal);

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      (Object.keys(fieldErrors) as Array<keyof RegisterInput>).forEach((key) => {
        const msg = fieldErrors[key]?.[0];
        if (msg) setError(key, { message: msg });
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const json = await res.json();
      if (!res.ok) {
        setServerError(json.error || "Registration failed");
        return;
      }

      const signInRes = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });

      if (signInRes?.error) {
        router.push("/auth/login");
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setServerError("Network error during registration. Please try again.");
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
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--st-text)]">
          Create your SiteTrack workspace
        </h1>
        <p className="mt-1 text-sm text-[var(--st-text-secondary)]">
          14-day free trial · Multi-tenant construction supervision
        </p>
      </div>

      <Card className="shadow-[var(--st-shadow-elevated)]">
        <CardHeader className="space-y-1">
          <CardTitle className="text-xl">Organisation Sign Up</CardTitle>
          <CardDescription>
            Set up your company account and admin profile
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
            <Input
              label="Full Name"
              placeholder="Your full name"
              error={errors.name?.message}
              {...register("name")}
            />

            <Input
              label="Work Email"
              type="email"
              placeholder="you@company.com"
              error={errors.email?.message}
              {...register("email")}
            />

            <div className="relative">
              <Input
                label="Organisation / Company Name"
                placeholder="Your company or organisation name"
                error={errors.organisationName?.message}
                {...register("organisationName")}
              />
              <Building2 className="pointer-events-none absolute right-3 top-9 h-4 w-4 text-gray-400" />
            </div>

            <div>
              <Input
                label="Password"
                type="password"
                placeholder="Min 8 chars, 1 uppercase, 1 number"
                error={errors.password?.message}
                {...register("password")}
              />
              {passwordVal && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          strength.score >= level ? strength.color : "bg-gray-200"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-gray-500">
                    Password strength:{" "}
                    <span className="font-medium text-gray-700">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            <Input
              label="Confirm Password"
              type="password"
              placeholder="Re-enter password"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Create Workspace
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-orange-600 hover:text-orange-700 hover:underline"
            >
              Sign In
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
