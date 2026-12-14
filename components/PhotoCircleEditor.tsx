"use client";

import { Check, Move, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  MAX_PHOTO_ZOOM,
  MIN_PHOTO_ZOOM,
  PHOTO_ZOOM_STEP,
  clampCrop,
  getCropImageStyle,
  getDefaultCrop,
  isDefaultCrop,
  zoomCropFromCenter,
} from "@/lib/crop";
import type { PhotoCrop, UploadedPhoto } from "@/lib/types";

interface PhotoCircleEditorProps {
  photo: UploadedPhoto;
  onCropChange: (crop: PhotoCrop) => void;
  onDone?: () => void;
}

interface PointerPoint {
  x: number;
  y: number;
}

type GestureState =
  | {
      mode: "drag";
      startPoint: PointerPoint;
      startCrop: PhotoCrop;
    }
  | {
      mode: "pinch";
      startDistance: number;
      startMidpoint: PointerPoint;
      startCrop: PhotoCrop;
    };

function getDistance(a: PointerPoint, b: PointerPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function getMidpoint(a: PointerPoint, b: PointerPoint): PointerPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function PhotoCircleEditor({ photo, onCropChange, onDone }: PhotoCircleEditorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const circleBoxRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const gestureRef = useRef<GestureState | null>(null);
  const latestCropRef = useRef(photo.crop);
  const onCropChangeRef = useRef(onCropChange);

  const [isDragging, setIsDragging] = useState(false);

  latestCropRef.current = photo.crop;
  onCropChangeRef.current = onCropChange;

  function getCircleDiameter(): number {
    const rect = circleBoxRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 ? rect.width : 220;
  }

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const current = latestCropRef.current;
      const factor = Math.exp(-event.deltaY * 0.0018);
      const next = zoomCropFromCenter(photo.width, photo.height, current, current.zoom * factor);
      onCropChangeRef.current(next);
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [photo.width, photo.height]);

  function beginSinglePointerGesture() {
    const first = pointersRef.current.values().next().value;
    if (!first) {
      gestureRef.current = null;
      setIsDragging(false);
      return;
    }

    gestureRef.current = {
      mode: "drag",
      startPoint: first,
      startCrop: latestCropRef.current,
    };
    setIsDragging(true);
  }

  function beginPinchGesture() {
    const points = Array.from(pointersRef.current.values());
    if (points.length < 2) return;

    gestureRef.current = {
      mode: "pinch",
      startDistance: Math.max(1, getDistance(points[0], points[1])),
      startMidpoint: getMidpoint(points[0], points[1]),
      startCrop: latestCropRef.current,
    };
    setIsDragging(true);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;

    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 1) {
      beginSinglePointerGesture();
    } else if (pointersRef.current.size === 2) {
      beginPinchGesture();
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const gesture = gestureRef.current;
    if (!gesture) return;

    const diameter = getCircleDiameter();

    if (gesture.mode === "drag" && pointersRef.current.size === 1) {
      const point = pointersRef.current.get(event.pointerId)!;
      const dx = (point.x - gesture.startPoint.x) / diameter;
      const dy = (point.y - gesture.startPoint.y) / diameter;

      onCropChange(
        clampCrop(photo.width, photo.height, {
          zoom: gesture.startCrop.zoom,
          x: gesture.startCrop.x + dx,
          y: gesture.startCrop.y + dy,
        }),
      );
      return;
    }

    if (gesture.mode === "pinch" && pointersRef.current.size >= 2) {
      const points = Array.from(pointersRef.current.values());
      const dist = Math.max(1, getDistance(points[0], points[1]));
      const midpoint = getMidpoint(points[0], points[1]);

      const zoomed = zoomCropFromCenter(
        photo.width,
        photo.height,
        gesture.startCrop,
        gesture.startCrop.zoom * (dist / gesture.startDistance),
      );
      const dx = (midpoint.x - gesture.startMidpoint.x) / diameter;
      const dy = (midpoint.y - gesture.startMidpoint.y) / diameter;

      onCropChange(
        clampCrop(photo.width, photo.height, {
          zoom: zoomed.zoom,
          x: zoomed.x + dx,
          y: zoomed.y + dy,
        }),
      );
    }
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.delete(event.pointerId);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (pointersRef.current.size >= 2) {
      beginPinchGesture();
    } else if (pointersRef.current.size === 1) {
      beginSinglePointerGesture();
    } else {
      gestureRef.current = null;
      setIsDragging(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const panStep = event.shiftKey ? 0.08 : 0.035;
    const crop = photo.crop;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onCropChange(clampCrop(photo.width, photo.height, { ...crop, x: crop.x - panStep }));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onCropChange(clampCrop(photo.width, photo.height, { ...crop, x: crop.x + panStep }));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      onCropChange(clampCrop(photo.width, photo.height, { ...crop, y: crop.y - panStep }));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onCropChange(clampCrop(photo.width, photo.height, { ...crop, y: crop.y + panStep }));
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      onCropChange(zoomCropFromCenter(photo.width, photo.height, crop, crop.zoom + PHOTO_ZOOM_STEP));
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      onCropChange(zoomCropFromCenter(photo.width, photo.height, crop, crop.zoom - PHOTO_ZOOM_STEP));
    }
  }

  function setZoom(nextZoom: number) {
    onCropChange(zoomCropFromCenter(photo.width, photo.height, photo.crop, nextZoom));
  }

  function handleReset() {
    onCropChange(getDefaultCrop(photo.width, photo.height));
  }

  const imageStyle = getCropImageStyle(photo.width, photo.height, photo.crop);
  const atDefault = isDefaultCrop(photo.width, photo.height, photo.crop);
  const atMinZoom = photo.crop.zoom <= MIN_PHOTO_ZOOM + 0.005;
  const atMaxZoom = photo.crop.zoom >= MAX_PHOTO_ZOOM - 0.005;

  return (
    <div className="mt-4 border-t border-[#d8efe0] pt-4">
      <div className="flex flex-col items-center">
        <div
          ref={stageRef}
          role="application"
          tabIndex={0}
          aria-label="Circle photo reframer. Drag or use arrow keys to reposition, and scroll or use plus and minus keys to zoom."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onKeyDown={handleKeyDown}
          className={`relative aspect-square w-full max-w-[264px] select-none overflow-hidden rounded-2xl bg-[#0f172a] shadow-inner outline-none ring-1 ring-black/10 touch-none focus-visible:ring-4 focus-visible:ring-google-blue/30 ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          <div ref={circleBoxRef} className="pointer-events-none absolute inset-[8%]">
            <img src={photo.url} alt="" draggable={false} style={imageStyle} />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[8%] rounded-full border-2 border-white/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.58)]"
          >
            <div
              className={`absolute inset-0 rounded-full transition-opacity duration-150 ${
                isDragging ? "opacity-100" : "opacity-0"
              }`}
            >
              <span className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
              <span className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />
              <span className="absolute top-1/3 left-0 right-0 h-px bg-white/25" />
              <span className="absolute top-2/3 left-0 right-0 h-px bg-white/25" />
            </div>
          </div>

          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-950/70 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm transition-opacity duration-150 ${
              isDragging ? "opacity-0" : "opacity-100"
            }`}
          >
            <Move className="h-3 w-3" />
            Drag or pinch to reframe
          </div>
        </div>

        <div className="mt-4 w-full max-w-[320px]">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
            <span>Zoom</span>
            <span className="tabular-nums font-semibold text-ink">{photo.crop.zoom.toFixed(2)}×</span>
          </div>

          <div className="mt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setZoom(photo.crop.zoom - PHOTO_ZOOM_STEP)}
              disabled={atMinZoom}
              aria-label="Zoom out"
              title="Zoom out"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink-soft transition hover:border-[#a8dab5] hover:bg-[#f1faf4] disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8 sm:rounded-lg"
            >
              <ZoomOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            </button>

            <input
              type="range"
              min={MIN_PHOTO_ZOOM}
              max={MAX_PHOTO_ZOOM}
              step={0.01}
              value={photo.crop.zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              aria-label="Zoom photo"
              aria-valuetext={`${photo.crop.zoom.toFixed(2)} times`}
              className="h-3 w-full cursor-pointer accent-[#1a73e8] sm:h-2"
            />

            <button
              type="button"
              onClick={() => setZoom(photo.crop.zoom + PHOTO_ZOOM_STEP)}
              disabled={atMaxZoom}
              aria-label="Zoom in"
              title="Zoom in"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink-soft transition hover:border-[#a8dab5] hover:bg-[#f1faf4] disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8 sm:rounded-lg"
            >
              <ZoomIn className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={atDefault}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[12px] font-medium text-muted transition hover:border-slate-300 hover:text-ink disabled:cursor-not-allowed disabled:opacity-45 sm:h-8 sm:rounded-lg sm:px-2.5 sm:text-[11.5px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset framing
            </button>

            {onDone ? (
              <button
                type="button"
                onClick={onDone}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#137333] px-4 text-[12.5px] font-semibold text-white transition hover:bg-[#0f5e2a] sm:h-8 sm:rounded-lg sm:px-3 sm:text-[11.5px]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Done framing
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
