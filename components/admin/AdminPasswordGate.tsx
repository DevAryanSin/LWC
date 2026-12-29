"use client";

import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Brand } from "@/components/Brand";

import type { AdminSecurityWarnings } from "@/components/admin/AdminConsole";

interface AdminPasswordGateProps {
  configured: boolean;
  onAuthenticated: (warnings?: AdminSecurityWarnings) => void;
}

export function AdminPasswordGate({ configured, onAuthenticated }: AdminPasswordGateProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    if (!password) {
      setError("Enter the admin password.");
      inputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Incorrect admin password.");
        setIsSubmitting(false);
        requestAnimationFrame(() => inputRef.current?.select());
        return;
      }

      const data = (await response.json()) as { securityWarnings?: AdminSecurityWarnings };
      onAuthenticated(data.securityWarnings);
    } catch {
      setError("Network error while verifying password. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="dot-field absolute inset-x-0 top-0 h-[600px] opacity-70" />
        <div className="aurora left-[-140px] top-[-140px] h-[380px] w-[380px] bg-[#4285f4] opacity-[0.11] sm:h-[500px] sm:w-[500px]" />
        <div className="aurora right-[-160px] top-[90px] h-[340px] w-[340px] bg-[#fbbc05] opacity-[0.14] sm:h-[460px] sm:w-[460px]" />
        <div className="aurora bottom-[-140px] left-1/3 h-[300px] w-[300px] bg-[#34a853] opacity-[0.08]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 py-5 sm:px-8 sm:py-7">
        <Brand />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/80 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted backdrop-blur-sm">
          <Lock className="h-3 w-3 text-[#1a73e8]" aria-hidden="true" />
          Restricted Console
        </span>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-16 pt-4 sm:px-6">
        <div className="w-full max-w-[430px] anim-rise">
          <div className="relative overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_2px_4px_rgba(60,64,67,0.04),0_24px_70px_-28px_rgba(60,64,67,0.28)]">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 z-10 flex h-1.5">
              <span className="flex-1 bg-google-blue" />
              <span className="flex-1 bg-google-red" />
              <span className="flex-1 bg-google-yellow" />
              <span className="flex-1 bg-google-green" />
            </div>

            <div className="p-6 pt-8 sm:p-9 sm:pt-10">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d2e3fc] bg-[#f5f9ff] text-[#1a73e8]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>

              <h1 className="mt-4 text-[28px] font-semibold leading-[1.12] tracking-[-0.035em] text-ink">
                Organizer Admin Access
              </h1>
              <p className="mt-2.5 text-[13.5px] leading-6 text-muted">
                Enter the admin password to view the full FinalFinalReport dataset, edit participant names, copy access
                codes, and track card redemptions.
              </p>

              <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-6 space-y-5">
                {!configured ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-[#fde293] bg-[#fef7e0] px-3.5 py-3 text-[12.5px] leading-5 text-[#7c5300]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b06000]" aria-hidden="true" />
                    <span>
                      Admin access is disabled until <code className="font-mono font-semibold">ADMIN_PASSWORD</code>{" "}
                      is configured on the server.
                    </span>
                  </div>
                ) : null}

                {error ? (
                  <div
                    role="alert"
                    className="anim-shake flex items-start gap-2.5 rounded-xl border border-[#fad2cf] bg-[#fef7f6] px-3.5 py-3 text-[12.5px] leading-5 text-[#b3261e]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <div>
                  <label htmlFor="admin-password" className="mb-2 block text-[13px] font-semibold text-ink-soft">
                    Admin Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      ref={inputRef}
                      id="admin-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      autoFocus
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (error) setError("");
                      }}
                      placeholder="Enter password"
                      aria-invalid={Boolean(error)}
                      className={`h-12 w-full rounded-xl border bg-white pl-10 pr-11 text-[16px] text-ink shadow-[0_1px_2px_rgba(60,64,67,0.04)] outline-none transition placeholder:text-[14px] placeholder:text-slate-400 focus:ring-4 sm:text-[14px] ${
                        error
                          ? "border-[#d93025] focus:border-[#d93025] focus:ring-[#d93025]/10"
                          : "border-[#dadce0] focus:border-google-blue focus:ring-google-blue/10"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#f1f3f4] hover:text-ink-soft"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!configured || isSubmitting}
                  className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-4 text-[14px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(26,115,232,0.85)] transition hover:bg-[#1765cc] active:scale-[0.995] disabled:cursor-wait disabled:bg-[#6b9fe8]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Verifying…
                    </>
                  ) : (
                    <>
                      Unlock Admin Console
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
