import { toPng } from "html-to-image";
import { CARD_HEIGHT, CARD_WIDTH } from "@/lib/milestones";
import type { Milestone } from "@/lib/types";

export function buildCardFileName(name: string, milestone: Milestone): string {
  const safeName = name
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return `GDGOC-${safeName || "Member"}-Milestone-${milestone}.png`;
}

async function waitForImages(node: HTMLElement): Promise<void> {
  const images = Array.from(node.querySelectorAll("img"));

  await Promise.all(
    images.map(async (image) => {
      if (image.complete && image.naturalWidth > 0) {
        try {
          await image.decode();
        } catch {
          // The image is already painted; a decode rejection is not fatal.
        }
        return;
      }

      await new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      });
    }),
  );
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * Renders the fixed-size card node to a crisp 2152 x 3826 PNG and hands it
 * to the browser as a download. Works entirely on the client.
 */
export async function downloadCardPng(node: HTMLElement, fileName: string): Promise<void> {
  await document.fonts.ready;
  await waitForImages(node);
  await nextFrame();

  const dataUrl = await toPng(node, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    pixelRatio: 2,
    cacheBust: false,
    backgroundColor: undefined,
  });

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
