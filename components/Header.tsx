"use client";

import { Gem, LogOut, Medal } from "lucide-react";
import { Brand } from "@/components/Brand";
import { getInitials } from "@/lib/names";
import { milestoneMeta } from "@/lib/milestones";
import type { Participant } from "@/lib/types";

interface HeaderProps {
  participant: Participant;
  displayName: string;
  onSignOut: () => void;
  signOutDisabled?: boolean;
}

export function Header({ participant, displayName, onSignOut, signOutDisabled = false }: HeaderProps) {
  const meta = milestoneMeta(participant.milestone);
  const MilestoneIcon = participant.milestone === 1 ? Medal : Gem;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur-xl">
      <div aria-hidden="true" className="flex h-[3px]">
        <span className="flex-1 bg-google-blue" />
        <span className="flex-1 bg-google-red" />
        <span className="flex-1 bg-google-yellow" />
        <span className="flex-1 bg-google-green" />
      </div>

      <div className="mx-auto flex h-[64px] w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:h-[68px] sm:px-6 lg:px-8">
        <Brand />

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-line bg-[#f8f9fa] px-3 py-1.5 text-[11px] font-semibold text-ink-soft lg:inline-flex">
            <MilestoneIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {meta.name}
            <span className="h-1 w-1 rounded-full bg-slate-300" aria-hidden="true" />
            Milestone {participant.milestone}
          </span>

          <div className="hidden items-center gap-2.5 border-l border-line pl-3 xl:flex">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#f1f3f4] text-[11px] font-semibold text-ink-soft">
              {getInitials(displayName)}
            </span>
            <div className="max-w-[190px] leading-tight">
              <p className="truncate text-[12px] font-semibold text-ink">{displayName}</p>
              <p className="mt-0.5 truncate text-[10px] text-slate-500">{participant.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            disabled={signOutDisabled}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white px-3 text-[13px] font-medium text-ink-soft shadow-[0_1px_2px_rgba(60,64,67,0.06)] transition hover:border-[#dadce0] hover:bg-[#f8f9fa] hover:text-ink active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 sm:px-3.5"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
