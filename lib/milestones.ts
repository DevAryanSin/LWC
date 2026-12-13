import type { Milestone } from "@/lib/types";

export const CARD_WIDTH = 1076;
export const CARD_HEIGHT = 1913;
export const CARD_CORNER_RADIUS = 50;

interface MilestoneMeta {
  value: Milestone;
  name: "Gold" | "Diamond";
  eyebrow: string;
  templateSrc: string;
  tagline: string;
}

export const MILESTONES: Record<Milestone, MilestoneMeta> = {
  1: {
    value: 1,
    name: "Gold",
    eyebrow: "Milestone one",
    templateSrc: "/templates/gold-template.png",
    tagline: "A golden finish to an incredible effort.",
  },
  2: {
    value: 2,
    name: "Diamond",
    eyebrow: "Milestone two",
    templateSrc: "/templates/diamond-template.png",
    tagline: "The highest shine for the highest effort.",
  },
};

export function milestoneMeta(milestone: Milestone): MilestoneMeta {
  return MILESTONES[milestone];
}
