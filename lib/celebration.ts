import type { Participant } from "@/lib/types";

const CELEBRATION_STORAGE_PREFIX = "gdg-gu-lwc:celebration-seen:";

function getCelebrationStorageKey(participant: Pick<Participant, "email" | "milestone">): string {
  return `${CELEBRATION_STORAGE_PREFIX}${participant.email.trim().toLowerCase()}:m${participant.milestone}`;
}

export function hasSeenCelebration(participant: Pick<Participant, "email" | "milestone">): boolean {
  try {
    return window.localStorage.getItem(getCelebrationStorageKey(participant)) === "1";
  } catch {
    return false;
  }
}

export function markCelebrationSeen(participant: Pick<Participant, "email" | "milestone">): void {
  try {
    window.localStorage.setItem(getCelebrationStorageKey(participant), "1");
  } catch {
    // Ignore storage errors when browser storage is restricted.
  }
}
