"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { Profile } from "@/lib/types";

function isAllowedNext(nextPath: string, role: Profile["role"]): boolean {
  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) return false;
  if (nextPath.startsWith("/admin")) return role === "platform_admin";
  if (nextPath.startsWith("/manager")) return role === "res_manager" || role === "platform_admin";
  if (nextPath.startsWith("/student")) return role === "student";
  return true;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const me = await apiFetch<{ profile: Profile }>("/api/me");
      const nextParam = searchParams.get("next");
      notify(`Welcome back, ${me.profile.full_name}`, "success");

      if (nextParam && isAllowedNext(nextParam, me.profile.role)) {
        router.push(nextParam);
      } else if (me.profile.role === "platform_admin") {
        router.push("/admin");
      } else if (me.profile.role === "res_manager") {
        router.push("/manager");
      } else {
        router.push("/student");
      }
      router.refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid email or password", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Building2 className="h-5 w-5" />
            </span>
            <span className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-slate-900">
              UniRes
            </span>
          </Link>
          <h1 className="mt-4 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Sign in to your portal
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Student, Residence Manager, or Platform Admin access
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-7 space-y-4">
          <div>
            <label htmlFor="login-email" className="label-field">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.ac.za"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="label-field">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            <LogIn className="h-4 w-4" />
            {loading ? "Signing in..." : "Sign in"}
          </button>

          <p className="text-center text-xs text-slate-600 pt-2">
            New to UniRes?{" "}
            <Link href="/signup" className="font-semibold text-emerald-700 hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <LoginForm />
    </Suspense>
  );
}
