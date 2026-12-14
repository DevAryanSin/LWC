import { getDefaultCrop } from "@/lib/crop";
import type { UploadedPhoto } from "@/lib/types";

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_PHOTO_EDGE = 1600;
export const ACCEPTED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
] as const;
/**
 * Use `image/*` so mobile browsers (especially iOS Safari) allow picking
 * camera-roll HEIC/HEIF photos and automatically transcode when needed.
 */
export const PHOTO_ACCEPT = "image/*";

export class PhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhotoError";
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to the HTMLImageElement path below.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("Image has no dimensions");
    }

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    throw new PhotoError(
      "We couldn't read that photo. If it's a live/HEIC file from an unsupported browser, try saving or taking a JPG/PNG screenshot.",
    );
  }
}

async function renderToBlob(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxEdge: number,
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) return null;

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  // Flatten transparency to white so exported JPEG data never turns black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", 0.92);
  });

  if (!blob) return null;
  return { blob, width, height };
}

/**
 * Validates, downsizes, and re-encodes a photo entirely in the browser.
 * This keeps large phone photos from slowing down the card preview/export.
 */
export async function preparePhoto(file: File): Promise<UploadedPhoto> {
  const type = file.type.toLowerCase();
  const isImageMime = type.startsWith("image/");
  const hasAcceptedExtension = /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name);

  if (type && !isImageMime && !hasAcceptedExtension) {
    throw new PhotoError("Please choose a photo file (JPG, PNG, WebP, or HEIC).");
  }
  if (!type && !hasAcceptedExtension) {
    throw new PhotoError("Please choose a JPG, PNG, WebP, or HEIC image.");
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new PhotoError("That photo is larger than 25 MB. Please choose a smaller image.");
  }

  let decoded: DecodedImage;
  try {
    decoded = await decodeImage(file);
  } catch (error) {
    throw error instanceof PhotoError
      ? error
      : new PhotoError("We couldn't read that photo. Try a different JPG or PNG image.");
  }

  try {
    const rendered =
      (await renderToBlob(decoded.source, decoded.width, decoded.height, MAX_PHOTO_EDGE)) ??
      (await renderToBlob(decoded.source, decoded.width, decoded.height, 1200));

    if (!rendered) {
      throw new PhotoError("Your browser couldn't process this image. Please try another photo.");
    }

    return {
      url: URL.createObjectURL(rendered.blob),
      fileName: file.name || "photo.jpg",
      width: rendered.width,
      height: rendered.height,
      crop: getDefaultCrop(rendered.width, rendered.height),
    };
  } finally {
    decoded.cleanup();
  }
}
