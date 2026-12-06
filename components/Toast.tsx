"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface ToastData {
  id: number;
  tone: "success" | "error";
  message: string;
}

interface ToastProps {
  toast: ToastData | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.tone === "error";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 sm:bottom-6">
      <div
        key={toast.id}
        role={isError ? "alert" : "status"}
        aria-atomic="true"
        className={`anim-toast pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-2xl border bg-white px-4 py-3.5 shadow-[0_16px_50px_-12px_rgba(60,64,67,0.32)] ${
          isError ? "border-[#fad2cf]" : "border-[#ceead6]"
        }`}
      >
        {isError ? (
          <AlertCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#c5221f]" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-google-green" aria-hidden="true" />
        )}
        <p className="flex-1 text-[13px] leading-5 text-ink-soft">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="-mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#f1f3f4] hover:text-ink"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
