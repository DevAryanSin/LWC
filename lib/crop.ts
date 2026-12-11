import type { CSSProperties } from "react";
import type { PhotoCrop, UploadedPhoto } from "@/lib/types";

export const MIN_PHOTO_ZOOM = 1;
export const MAX_PHOTO_ZOOM = 3;
export const PHOTO_ZOOM_STEP = 0.15;
const CROP_EXPORT_SIZE = 1000;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Default framing mirrors `object-position: 50% 30%` on portraits so faces near
 * the top stay centered in the circle before the user adjusts anything.
 */
export function getDefaultCrop(imageWidth: number, imageHeight: number): PhotoCrop {
  const aspect = imageWidth / Math.max(1, imageHeight);
  const y = aspect < 1 ? (1 / aspect - 1) * 0.2 : 0;
  return { zoom: MIN_PHOTO_ZOOM, x: 0, y };
}

export function clampCrop(imageWidth: number, imageHeight: number, crop: PhotoCrop): PhotoCrop {
  const aspect = imageWidth / Math.max(1, imageHeight);
  const zoom = clamp(crop.zoom, MIN_PHOTO_ZOOM, MAX_PHOTO_ZOOM);
  const baseWidth = aspect >= 1 ? aspect : 1;
  const baseHeight = aspect >= 1 ? 1 : 1 / aspect;
  const width = baseWidth * zoom;
  const height = baseHeight * zoom;
  const maxX = Math.max(0, (width - 1) / 2);
  const maxY = Math.max(0, (height - 1) / 2);

  return {
    zoom,
    x: clamp(crop.x, -maxX, maxX),
    y: clamp(crop.y, -maxY, maxY),
  };
}

export interface CropMetrics {
  width: number;
  height: number;
  left: number;
  top: number;
  maxX: number;
  maxY: number;
  crop: PhotoCrop;
}

/**
 * Computes image box metrics in circle-diameter units (`1.0` = circle diameter).
 * Used identically by CSS previews and the canvas export renderer.
 */
export function getCropMetrics(
  imageWidth: number,
  imageHeight: number,
  crop: PhotoCrop,
): CropMetrics {
  const aspect = imageWidth / Math.max(1, imageHeight);
  const clamped = clampCrop(imageWidth, imageHeight, crop);
  const baseWidth = aspect >= 1 ? aspect : 1;
  const baseHeight = aspect >= 1 ? 1 : 1 / aspect;
  const width = baseWidth * clamped.zoom;
  const height = baseHeight * clamped.zoom;
  const maxX = Math.max(0, (width - 1) / 2);
  const maxY = Math.max(0, (height - 1) / 2);

  return {
    width,
    height,
    left: 0.5 - width / 2 + clamped.x,
    top: 0.5 - height / 2 + clamped.y,
    maxX,
    maxY,
    crop: clamped,
  };
}

/**
 * Zooms while keeping the currently framed center point anchored in the circle.
 */
export function zoomCropFromCenter(
  imageWidth: number,
  imageHeight: number,
  crop: PhotoCrop,
  nextZoom: number,
): PhotoCrop {
  const current = clampCrop(imageWidth, imageHeight, crop);
  const targetZoom = clamp(nextZoom, MIN_PHOTO_ZOOM, MAX_PHOTO_ZOOM);
  const ratio = targetZoom / current.zoom;

  return clampCrop(imageWidth, imageHeight, {
    zoom: targetZoom,
    x: current.x * ratio,
    y: current.y * ratio,
  });
}

export function isDefaultCrop(
  imageWidth: number,
  imageHeight: number,
  crop: PhotoCrop,
): boolean {
  const def = getDefaultCrop(imageWidth, imageHeight);
  return (
    Math.abs(crop.zoom - def.zoom) < 0.005 &&
    Math.abs(crop.x - def.x) < 0.002 &&
    Math.abs(crop.y - def.y) < 0.002
  );
}

export function getCropImageStyle(
  imageWidth: number,
  imageHeight: number,
  crop: PhotoCrop,
): CSSProperties {
  const { width, height, left, top } = getCropMetrics(imageWidth, imageHeight, crop);

  return {
    position: "absolute",
    left: `${left * 100}%`,
    top: `${top * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
    maxWidth: "none",
    maxHeight: "none",
  };
}

/**
 * Renders the user's reframed circle crop into a crisp square PNG data URL so
 * `html-to-image` exports an already-clipped circular portrait reliably across browsers.
 */
export async function renderCroppedPhotoDataUrl(
  photo: UploadedPhoto,
  size = CROP_EXPORT_SIZE,
): Promise<string> {
  const image = new Image();
  image.src = photo.url;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D context unavailable");
  }

  const { left, top, width, height } = getCropMetrics(photo.width, photo.height, photo.crop);
  const radius = size / 2;

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.save();
  context.beginPath();
  context.arc(radius, radius, radius, 0, Math.PI * 2);
  context.closePath();
  context.clip();
  context.drawImage(image, left * size, top * size, width * size, height * size);
  context.restore();

  return canvas.toDataURL("image/png");
}
