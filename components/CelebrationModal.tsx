"use client";

import { ArrowRight, Award, Gem, Medal, Sparkles, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { milestoneMeta } from "@/lib/milestones";
import type { Participant } from "@/lib/types";

interface CelebrationModalProps {
  participant: Participant;
  displayName: string;
  open: boolean;
  onClose: () => void;
}

export function CelebrationModal({ participant, displayName, open, onClose }: CelebrationModalProps) {
  const ctaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const focusTimer = window.setTimeout(() => ctaRef.current?.focus(), 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const meta = milestoneMeta(participant.milestone);
  const isGold = participant.milestone === 1;
  const MilestoneIcon = isGold ? Medal : Gem;
  const firstName = displayName.trim().split(/\s+/)[0] || displayName.trim() || "Member";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm anim-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-title"
      aria-describedby="celebration-description"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="anim-pop relative w-full max-w-[460px] overflow-hidden rounded-[28px] border border-white/20 bg-white shadow-[0_32px_90px_-20px_rgba(15,23,42,0.55)]"
      >
        {/* Top celebratory showcase banner */}
        <div
          className={`relative overflow-hidden px-6 pb-8 pt-6 ${
            isGold
              ? "bg-gradient-to-br from-[#fffdf6] via-[#fdf1cc] to-[#f6de97] text-[#3a2804]"
              : "bg-gradient-to-br from-[#07142e] via-[#0c234d] to-[#153673] text-white"
          }`}
        >
          {/* Decorative confetti & shimmer accents */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <span className="absolute left-6 top-16 h-2 w-2 rounded-full bg-google-blue opacity-75" />
            <span className="absolute left-16 top-10 h-1.5 w-1.5 rounded-full bg-google-red opacity-75" />
            <span className="absolute right-16 top-14 h-2 w-2 rounded-full bg-google-yellow opacity-85" />
            <span className="absolute right-8 top-24 h-1.5 w-1.5 rounded-full bg-google-green opacity-75" />
            <span
              className={`absolute -right-12 -top-12 h-40 w-40 rounded-full blur-2xl ${
                isGold ? "bg-[#fbbc05]/25" : "bg-[#38bdf8]/25"
              }`}
            />
            <span
              className={`absolute -bottom-14 -left-10 h-36 w-36 rounded-full blur-2xl ${
                isGold ? "bg-[#d97706]/15" : "bg-[#818cf8]/25"
              }`}
            />
          </div>

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <img src="/logo.svg" alt="" className="h-6 w-6 shrink-0" />
              <span
                className={`text-[11px] font-semibold tracking-[-0.01em] ${
                  isGold ? "text-[#63480e]" : "text-slate-200"
                }`}
              >
                GDG on Campus Galgotias University
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close celebratory message"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                isGold
                  ? "bg-black/5 text-[#5a410b] hover:bg-black/10"
                  : "bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
              }`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative mt-6 flex flex-col items-center text-center">
            <div
              className={`grid h-16 w-16 place-items-center rounded-2xl shadow-lg ${
                isGold
                  ? "bg-gradient-to-br from-[#fae7a5] via-[#ecc351] to-[#c48d18] text-[#452f03] ring-4 ring-white/70"
                  : "bg-gradient-to-br from-[#67e8f9] via-[#60a5fa] to-[#818cf8] text-[#07142e] ring-4 ring-white/15"
              }`}
            >
              <MilestoneIcon className="h-8 w-8" strokeWidth={1.9} aria-hidden="true" />
            </div>

            <span
              className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] ${
                isGold
                  ? "border border-[#d8b14c]/60 bg-white/80 text-[#8a610c]"
                  : "border border-[#7dd3fc]/30 bg-white/10 text-[#bae6fd]"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Milestone {participant.milestone} · {meta.name}
            </span>
          </div>
        </div>

        {/* Google accent divider */}
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-google-blue" />
          <span className="flex-1 bg-google-red" />
          <span className="flex-1 bg-google-yellow" />
          <span className="flex-1 bg-google-green" />
        </div>

        {/* Body */}
        <div className="px-6 pb-7 pt-6 text-center sm:px-8">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
            Congratulations, {firstName}!
          </p>

          <h2
            id="celebration-title"
            className="mt-2 text-balance text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[26px]"
          >
            You&rsquo;ve made it to Milestone {participant.milestone} — {meta.name}!
          </h2>

          <p id="celebration-description" className="mt-3.5 text-[14px] leading-6 text-muted">
            As a thank you for your dedication in Learn with Communities, here is a small token of appreciation from{" "}
            <span className="font-semibold text-ink-soft">GDG on Campus Galgotias University</span>.
          </p>

          <div className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-line bg-[#f8f9fa] px-4 py-2 text-[12px] font-semibold text-ink-soft">
            <Award className="h-4 w-4 text-google-green" aria-hidden="true" />
            {participant.skillBadges} skill badges completed
          </div>

          <button
            ref={ctaRef}
            type="button"
            onClick={onClose}
            className="group mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-5 text-[14px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(26,115,232,0.85)] transition hover:bg-[#1765cc] active:scale-[0.995]"
          >
            Claim my milestone card
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
