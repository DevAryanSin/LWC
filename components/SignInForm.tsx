"use client";

import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { Participant } from "@/lib/types";

interface SignInFormProps {
  onAuthenticated: (participant: Participant) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFY_DELAY_MS = 420;

interface FieldErrors {
  email?: string;
  accessCode?: string;
}

export function SignInForm({ onAuthenticated }: SignInFormProps) {
  const [email, setEmail] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    const trimmedCode = accessCode.trim();
    const nextErrors: FieldErrors = {};

    if (!trimmedEmail) {
      nextErrors.email = "Enter your email ID.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!trimmedCode) {
      nextErrors.accessCode = "Enter your unique access code.";
    }

    setFieldErrors(nextErrors);
    setFormError("");

    if (nextErrors.email || nextErrors.accessCode) {
      if (nextErrors.email) emailRef.current?.focus();
      else codeRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, VERIFY_DELAY_MS));

    let participant: Participant | undefined;
    let errorMessage = "We couldn't verify those details. Check your email and access code, then try again.";
    try {
      const response = await fetch("/api/participant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, accessCode: trimmedCode }),
      });

      if (response.ok) {
        const data = (await response.json()) as { participant?: Participant };
        participant = data.participant;
      } else if (response.status === 429) {
        errorMessage = "Too many sign-in attempts. Please wait a few minutes and try again.";
      } else if (response.status !== 401) {
        errorMessage = "Unable to verify your details right now. Please try again shortly.";
      }
    } catch {
      errorMessage = "Network error while signing in. Please check your connection and try again.";
    }

    if (!participant) {
      setIsSubmitting(false);
      setFormError(errorMessage);
      requestAnimationFrame(() => codeRef.current?.focus());
      return;
    }

    onAuthenticated(participant);
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_2px_4px_rgba(60,64,67,0.04),0_24px_70px_-28px_rgba(60,64,67,0.28)]">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 z-10 flex h-1.5">
        <span className="flex-1 bg-google-blue" />
        <span className="flex-1 bg-google-red" />
        <span className="flex-1 bg-google-yellow" />
        <span className="flex-1 bg-google-green" />
      </div>

      <div className="p-6 pt-8 sm:p-9 sm:pt-10">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-[#fafbfc] py-1.5 pl-2.5 pr-3">
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-google-yellow" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#b8c4d9]" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
            Gold &amp; Diamond milestones
          </span>
        </div>

        <h1 className="mt-5 text-balance text-[30px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[34px]">
          Your milestone card is waiting.
        </h1>
        <p className="mt-3 text-[14px] leading-6 text-muted">
          Sign in with the email ID and unique access code from your GDG on Campus Galgotias University team to create
          your personalized card.
        </p>

        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-7 space-y-5">
          {formError ? (
            <div
              role="alert"
              className="anim-shake flex items-start gap-2.5 rounded-xl border border-[#fad2cf] bg-[#fef7f6] px-3.5 py-3 text-[12.5px] leading-5 text-[#b3261e]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="email" className="mb-2 block text-[13px] font-semibold text-ink-soft">
              Email ID
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
                  if (formError) setFormError("");
                }}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                placeholder="you@example.com"
                className={`h-12 w-full rounded-xl border bg-white pl-10 pr-3.5 text-[16px] text-ink shadow-[0_1px_2px_rgba(60,64,67,0.04)] outline-none transition placeholder:text-[14px] placeholder:text-slate-400 focus:ring-4 sm:text-[14px] ${
                  fieldErrors.email
                    ? "border-[#d93025] focus:border-[#d93025] focus:ring-[#d93025]/10"
                    : "border-[#dadce0] focus:border-google-blue focus:ring-google-blue/10"
                }`}
              />
            </div>
            {fieldErrors.email ? (
              <p id="email-error" role="alert" className="mt-1.5 text-[11.5px] font-medium text-[#b3261e]">
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="access-code" className="mb-2 block text-[13px] font-semibold text-ink-soft">
              Unique Access Code
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={codeRef}
                id="access-code"
                name="access-code"
                type={showCode ? "text" : "password"}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={accessCode}
                onChange={(event) => {
                  setAccessCode(event.target.value);
                  if (fieldErrors.accessCode) setFieldErrors((current) => ({ ...current, accessCode: undefined }));
                  if (formError) setFormError("");
                }}
                aria-invalid={Boolean(fieldErrors.accessCode)}
                aria-describedby={fieldErrors.accessCode ? "access-code-error" : "access-code-help"}
                placeholder="Paste your access code"
                className={`h-12 w-full rounded-xl border bg-white pl-10 pr-11 text-[16px] tracking-[0.02em] text-ink shadow-[0_1px_2px_rgba(60,64,67,0.04)] outline-none transition placeholder:text-[13px] placeholder:tracking-normal placeholder:text-slate-400 focus:ring-4 sm:text-[13px] ${
                  fieldErrors.accessCode
                    ? "border-[#d93025] focus:border-[#d93025] focus:ring-[#d93025]/10"
                    : "border-[#dadce0] focus:border-google-blue focus:ring-google-blue/10"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowCode((current) => !current)}
                aria-label={showCode ? "Hide access code" : "Show access code"}
                aria-pressed={showCode}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#f1f3f4] hover:text-ink-soft"
              >
                {showCode ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.accessCode ? (
              <p id="access-code-error" role="alert" className="mt-1.5 text-[11.5px] font-medium text-[#b3261e]">
                {fieldErrors.accessCode}
              </p>
            ) : (
              <p id="access-code-help" className="mt-1.5 text-[11px] text-slate-400">
                Your code is case-sensitive.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-4 text-[14px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(26,115,232,0.85)] transition hover:bg-[#1765cc] active:scale-[0.995] disabled:cursor-wait disabled:bg-[#6b9fe8]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              <>
                Sign In
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
