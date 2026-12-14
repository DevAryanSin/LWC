"use client";

import {
  AlertCircle,
  Camera,
  Check,
  Crop,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { PhotoCircleEditor } from "@/components/PhotoCircleEditor";
import { getCropImageStyle } from "@/lib/crop";
import { PhotoError, PHOTO_ACCEPT, preparePhoto } from "@/lib/image";
import type { PhotoCrop, UploadedPhoto } from "@/lib/types";

interface PhotoUploaderProps {
  photo: UploadedPhoto | null;
  onPhotoChange: (photo: UploadedPhoto | null) => void;
  onReframeDone?: () => void;
}

export function PhotoUploader({ photo, onPhotoChange, onReframeDone }: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isEditingCrop, setIsEditingCrop] = useState(true);
  const [error, setError] = useState("");

  function openFilePicker() {
    if (!isProcessing) inputRef.current?.click();
  }

  function openCameraPicker() {
    if (!isProcessing) cameraInputRef.current?.click();
  }

  async function handleFile(file: File | null) {
    if (!file || isProcessing) return;

    setError("");
    setIsProcessing(true);

    try {
      const prepared = await preparePhoto(file);
      onPhotoChange(prepared);
      setIsEditingCrop(true);
    } catch (photoError) {
      setError(
        photoError instanceof PhotoError
          ? photoError.message
          : "Something went wrong while preparing your photo. Please try another image.",
      );
    } finally {
      setIsProcessing(false);
      if (inputRef.current) inputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);

    if (isProcessing) return;

    const files = Array.from(event.dataTransfer.files);
    if (files.length > 1) {
      setError("Please add one photo at a time.");
      return;
    }

    void handleFile(files[0] ?? null);
  }

  function handleCropChange(nextCrop: PhotoCrop) {
    if (!photo) return;
    onPhotoChange({ ...photo, crop: nextCrop });
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept={PHOTO_ACCEPT}
        capture="user"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
      />

      {photo ? (
        <div className="anim-fade rounded-2xl border border-[#ceead6] bg-[#f6fbf8] p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {!isEditingCrop ? (
              <button
                type="button"
                onClick={() => setIsEditingCrop(true)}
                aria-label="Edit and reframe photo"
                title="Reframe photo"
                className="group relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-[#ceead6] transition hover:ring-[#137333]"
              >
                <img
                  src={photo.url}
                  alt="Your reframed photo preview"
                  draggable={false}
                  style={getCropImageStyle(photo.width, photo.height, photo.crop)}
                />
                <span className="absolute inset-0 grid place-items-center bg-slate-950/0 text-white opacity-0 transition group-hover:bg-slate-950/35 group-hover:opacity-100">
                  <Crop className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="sr-only">Reframe photo</span>
              </button>
            ) : null}

            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#137333]">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                Photo ready
              </p>
              <p className="mt-1 truncate text-[14px] font-semibold text-ink">{photo.fileName}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {photo.width} × {photo.height} px · {photo.crop.zoom.toFixed(2)}× zoom
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {!isEditingCrop ? (
                <button
                  type="button"
                  onClick={() => setIsEditingCrop(true)}
                  disabled={isProcessing}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#ceead6] bg-white px-3.5 text-[12.5px] font-semibold text-[#137333] transition hover:border-[#a8dab5] hover:bg-[#f1faf4] disabled:cursor-wait disabled:opacity-60 sm:h-9 sm:px-3 sm:text-[12px]"
                >
                  <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                  Reframe
                </button>
              ) : null}
              <button
                type="button"
                onClick={openFilePicker}
                disabled={isProcessing}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#ceead6] bg-white px-3.5 text-[12.5px] font-semibold text-[#137333] transition hover:border-[#a8dab5] hover:bg-[#f1faf4] disabled:cursor-wait disabled:opacity-60 sm:h-9 sm:px-3 sm:text-[12px]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Replace
              </button>
              <button
                type="button"
                onClick={() => onPhotoChange(null)}
                disabled={isProcessing}
                aria-label="Remove photo"
                title="Remove photo"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-muted transition hover:border-[#fad2cf] hover:bg-[#fef7f6] hover:text-[#c5221f] disabled:cursor-wait disabled:opacity-60 sm:h-9 sm:w-9"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {isEditingCrop ? (
            <PhotoCircleEditor
              photo={photo}
              onCropChange={handleCropChange}
              onDone={() => {
                setIsEditingCrop(false);
                onReframeDone?.();
              }}
            />
          ) : null}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={openFilePicker}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openFilePicker();
            }
          }}
          onDragEnter={(event) => {
            event.preventDefault();
            dragDepth.current += 1;
            if (!isProcessing) setIsDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setIsDragging(false);
          }}
          onDrop={handleDrop}
          aria-label="Upload a photo of yourself. Tap to choose a photo, or drag and drop a file on desktop."
          aria-busy={isProcessing}
          className={`group flex min-h-[190px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center outline-none transition focus-visible:border-google-blue focus-visible:ring-4 focus-visible:ring-google-blue/10 sm:min-h-[200px] sm:px-5 sm:py-7 ${
            isDragging
              ? "border-google-blue bg-[#f4f8ff]"
              : "border-[#dadce0] bg-[#fafbfc] hover:border-[#a8c7fa] hover:bg-[#f9fbff]"
          } ${isProcessing ? "cursor-wait" : ""}`}
        >
          <div
            className={`grid h-12 w-12 place-items-center rounded-2xl transition ${
              isDragging ? "bg-[#e8f0fe] text-[#1a73e8]" : "bg-white text-slate-500 shadow-[0_1px_3px_rgba(60,64,67,0.12)]"
            }`}
          >
            {isProcessing ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#1a73e8]" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            )}
          </div>

          <p className="mt-3.5 text-[15px] font-semibold text-ink sm:hidden">
            {isProcessing ? "Optimizing your photo…" : "Add your photo"}
          </p>
          <p className="mt-4 hidden text-[15px] font-semibold text-ink sm:block">
            {isProcessing ? "Optimizing your photo…" : isDragging ? "Drop your photo here" : "Drag & drop your photo"}
          </p>
          <p className="mt-1 hidden text-[13px] text-muted sm:block">
            {isProcessing ? (
              "This only takes a moment."
            ) : (
              <>
                or <span className="font-semibold text-[#1a73e8]">click to browse</span>
              </>
            )}
          </p>

          {!isProcessing ? (
            <div className="mt-4 flex w-full max-w-[300px] flex-col gap-2 sm:hidden">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  openFilePicker();
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-4 text-[13.5px] font-semibold text-white shadow-[0_6px_18px_-8px_rgba(26,115,232,0.8)] active:scale-[0.99]"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                Choose from Photos
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  openCameraPicker();
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#dadce0] bg-white px-4 text-[13px] font-semibold text-ink-soft active:scale-[0.99]"
              >
                <Camera className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Take a Selfie
              </button>
            </div>
          ) : (
            <p className="mt-1 text-[13px] text-muted sm:hidden">This only takes a moment.</p>
          )}

          <p className="mt-3 text-[11px] text-slate-400">JPG, PNG, WebP, or HEIC · Up to 25 MB</p>
        </div>
      )}

      {isProcessing && photo ? (
        <div role="status" className="mt-3 flex items-center gap-2 text-[12px] font-medium text-[#1a73e8]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Optimizing your photo…
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-[#fad2cf] bg-[#fef7f6] px-3 py-2.5 text-[12px] leading-5 text-[#c5221f]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
