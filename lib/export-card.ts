import { toBlob, toPng } from "html-to-image";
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

async function capturePngBlob(node: HTMLElement, pixelRatio: number): Promise<Blob | null> {
  try {
    const blob = await toBlob(node, {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      pixelRatio,
      cacheBust: false,
      backgroundColor: undefined,
    });
    if (blob && blob.size > 0) return blob;
  } catch {
    // Fall through to data-URL conversion below.
  }

  try {
    const dataUrl = await toPng(node, {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      pixelRatio,
      cacheBust: false,
      backgroundColor: undefined,
    });
    if (!dataUrl.startsWith("data:image/png;base64,")) {
      return null;
    }
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  }
}

/**
 * Renders the fixed-size card node to a crisp PNG Blob (2152 x 3826 at 2x,
 * falling back to 1.5x on memory-constrained mobile devices).
 */
export async function renderCardPngBlob(node: HTMLElement): Promise<Blob> {
  await document.fonts.ready;
  await waitForImages(node);
  await nextFrame();

  const blob =
    (await capturePngBlob(node, 2)) ??
    (await capturePngBlob(node, 1.5));

  if (!blob) {
    throw new Error("Could not render milestone card PNG");
  }
  return blob;
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Keep the blob URL alive briefly so mobile download managers finish reading it.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], "card.png", { type: "image/png" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareCardPng(
  blob: Blob,
  fileName: string,
  title: string,
  text: string,
): Promise<"shared" | "cancelled"> {
  const file = new File([blob], fileName, { type: "image/png" });
  try {
    await navigator.share({
      files: [file],
      title,
      text,
    });
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return "cancelled";
    }
    throw error;
  }
}

export async function downloadCardPng(node: HTMLElement, fileName: string): Promise<Blob> {
  const blob = await renderCardPngBlob(node);
  triggerBlobDownload(blob, fileName);
  return blob;
}
