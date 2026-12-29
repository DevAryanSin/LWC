import { getDefaultCrop } from "@/lib/crop";
import { stripUnsafeChars } from "@/lib/names";
import type { UploadedPhoto } from "@/lib/types";

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_PHOTO_EDGE = 1600;
const MAX_SOURCE_DIMENSION = 16_384;
const MAX_SOURCE_PIXELS = 115_000_000;
const MAX_FILE_NAME_LENGTH = 120;

export const ACCEPTED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
] as const;

const ACCEPTED_PHOTO_TYPE_SET = new Set<string>(ACCEPTED_PHOTO_TYPES);
const ACCEPTED_EXTENSION_PATTERN = /\.(jpe?g|png|webp|heic|heif|avif)$/i;
const DISALLOWED_SVG_PATTERN = /\.svgz?$/i;
const ALLOWED_BMFF_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
  "avif",
  "avis",
]);

/**
 * Use `image/*` so mobile browsers (especially iOS Safari) allow picking
 * camera-roll HEIC/HEIF photos and automatically transcode when needed.
 * Actual raster format validation happens in `preparePhoto` via allowlist and magic bytes.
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

function asciiAt(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    const code = bytes[start + i];
    if (code === undefined) return "";
    out += String.fromCharCode(code);
  }
  return out;
}

async function hasSupportedImageSignature(file: File): Promise<boolean> {
  if (file.size < 12) return false;
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return true;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return true;
  }

  // WebP: RIFF....WEBP
  if (asciiAt(header, 0, 4) === "RIFF" && asciiAt(header, 8, 4) === "WEBP") {
    return true;
  }

  // ISO BMFF (HEIC / HEIF / AVIF): ....ftyp<brand>
  if (asciiAt(header, 4, 4) === "ftyp") {
    const brand = asciiAt(header, 8, 4).toLowerCase();
    return ALLOWED_BMFF_BRANDS.has(brand);
  }

  return false;
}

function sanitizeFileName(rawName: string): string {
  const cleaned = stripUnsafeChars(rawName).trim().slice(0, MAX_FILE_NAME_LENGTH);
  return cleaned || "photo.jpg";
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
 * Validates, downsizes, and re-encodes a raster photo entirely in the browser.
 * Rejects SVGs, non-matching file signatures, and excessively large dimensions.
 */
export async function preparePhoto(file: File): Promise<UploadedPhoto> {
  const type = file.type.toLowerCase();
  const hasAcceptedExtension = ACCEPTED_EXTENSION_PATTERN.test(file.name);

  if (type === "image/svg+xml" || DISALLOWED_SVG_PATTERN.test(file.name)) {
    throw new PhotoError("SVG files aren't supported. Please choose a JPG, PNG, WebP, or HEIC photo.");
  }

  if (type && !ACCEPTED_PHOTO_TYPE_SET.has(type) && !hasAcceptedExtension) {
    throw new PhotoError("Please choose a photo file (JPG, PNG, WebP, HEIC, or AVIF).");
  }
  if (!type && !hasAcceptedExtension) {
    throw new PhotoError("Please choose a JPG, PNG, WebP, HEIC, or AVIF image.");
  }

  if (file.size === 0) {
    throw new PhotoError("That file appears to be empty. Please choose a valid photo.");
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new PhotoError("That photo is larger than 25 MB. Please choose a smaller image.");
  }

  const validSignature = await hasSupportedImageSignature(file);
  if (!validSignature) {
    throw new PhotoError("That file isn't a supported JPG, PNG, WebP, HEIC, or AVIF image.");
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
    if (
      decoded.width <= 0 ||
      decoded.height <= 0 ||
      decoded.width > MAX_SOURCE_DIMENSION ||
      decoded.height > MAX_SOURCE_DIMENSION ||
      decoded.width * decoded.height > MAX_SOURCE_PIXELS
    ) {
      throw new PhotoError("That image's dimensions are too large to process safely. Please resize it and try again.");
    }

    const rendered =
      (await renderToBlob(decoded.source, decoded.width, decoded.height, MAX_PHOTO_EDGE)) ??
      (await renderToBlob(decoded.source, decoded.width, decoded.height, 1200));

    if (!rendered) {
      throw new PhotoError("Your browser couldn't process this image. Please try another photo.");
    }

    return {
      url: URL.createObjectURL(rendered.blob),
      fileName: sanitizeFileName(file.name),
      width: rendered.width,
      height: rendered.height,
      crop: getDefaultCrop(rendered.width, rendered.height),
    };
  } finally {
    decoded.cleanup();
  }
}
