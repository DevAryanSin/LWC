import { getDefaultCrop } from "@/lib/crop";
import type { UploadedPhoto } from "@/lib/types";

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_PHOTO_EDGE = 1600;
export const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_ACCEPT = ACCEPTED_PHOTO_TYPES.join(",");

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
    throw new PhotoError("We couldn't read that photo. Try a different JPG, PNG, or WebP image.");
  }
}

/**
 * Validates, downsizes, and re-encodes a photo entirely in the browser.
 * This keeps large phone photos from slowing down the card preview/export.
 */
export async function preparePhoto(file: File): Promise<UploadedPhoto> {
  const type = file.type.toLowerCase();
  const hasAcceptedType = (ACCEPTED_PHOTO_TYPES as readonly string[]).includes(type);
  const hasAcceptedExtension = /\.(jpe?g|png|webp)$/i.test(file.name);

  if (!hasAcceptedType && !hasAcceptedExtension) {
    throw new PhotoError("Please choose a JPG, PNG, or WebP image.");
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new PhotoError("That photo is larger than 15 MB. Please choose a smaller image.");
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
    const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) throw new PhotoError("Your browser couldn't process this image. Please try another.");

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    // Flatten transparency to white so exported JPEG data never turns black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.92);
    });

    if (!blob) throw new PhotoError("We couldn't prepare that photo. Please try another image.");

    return {
      url: URL.createObjectURL(blob),
      fileName: file.name,
      width,
      height,
      crop: getDefaultCrop(width, height),
    };
  } finally {
    decoded.cleanup();
  }
}
