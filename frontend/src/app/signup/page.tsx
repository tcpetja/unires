"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ToastProvider";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const initialRole = searchParams.get("role") === "res_manager" ? "res_manager" : "student";
  const [role, setRole] = useState<"student" | "res_manager">(initialRole);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            role,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;

      if (data.session) {
        notify("Account created! Setting up your portal...", "success");
        router.push(role === "res_manager" ? "/manager" : "/student/onboarding");
        router.refresh();
      } else {
        notify(
          "Account created! Check your email to confirm your address, then sign in.",
          "info"
        );
        router.push("/login");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create account", "error");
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
            Create your UniRes account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Apply for verified residences or manage your student properties
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-7 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole("student")}
              className={`rounded-xl border px-3 py-2.5 min-h-[44px] text-sm font-semibold transition-all ${
                role === "student"
                  ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => setRole("res_manager")}
              className={`rounded-xl border px-3 py-2.5 min-h-[44px] text-sm font-semibold transition-all ${
                role === "res_manager"
                  ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Residence Manager
            </button>
          </div>

          <div>
            <label htmlFor="signup-name" className="label-field">
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Thabo Mokoena"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="signup-phone" className="label-field">
              South African mobile number
            </label>
            <input
              id="signup-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+27 82 123 4567"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="label-field">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.ac.za"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="label-field">
              Password (min. 8 characters)
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            <UserPlus className="h-4 w-4" />
            {loading ? "Creating account..." : "Create Account"}
          </button>

          <p className="text-center text-xs text-slate-600 pt-2">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <SignupForm />
    </Suspense>
  );
}
