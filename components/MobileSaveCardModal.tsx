"use client";

import { Download, Share2, Smartphone, X } from "lucide-react";
import { useEffect } from "react";

interface MobileSaveCardModalProps {
  open: boolean;
  imageUrl: string | null;
  fileName: string;
  canShare: boolean;
  onClose: () => void;
  onDownloadAgain: () => void;
  onShare: () => void;
}

export function MobileSaveCardModal({
  open,
  imageUrl,
  fileName,
  canShare,
  onClose,
  onDownloadAgain,
  onShare,
}: MobileSaveCardModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 backdrop-blur-sm anim-fade sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-card-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="anim-pop flex max-h-[92svh] w-full max-w-[420px] flex-col overflow-hidden rounded-t-[28px] border border-line bg-white shadow-[0_-12px_50px_-12px_rgba(15,23,42,0.4)] sm:rounded-[28px]"
      >
        <div aria-hidden="true" className="flex h-1 shrink-0">
          <span className="flex-1 bg-google-blue" />
          <span className="flex-1 bg-google-red" />
          <span className="flex-1 bg-google-yellow" />
          <span className="flex-1 bg-google-green" />
        </div>

        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            <h2 id="save-card-modal-title" className="text-[16px] font-semibold text-ink">
              Your Milestone Card is Ready
            </h2>
            <p className="truncate text-[11.5px] text-muted">{fileName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card preview"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-white text-muted transition hover:bg-[#f8f9fa] hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mx-auto max-w-[240px] overflow-hidden rounded-2xl border border-line bg-[#f8f9fa] shadow-sm">
            {/* Rendered PNG image so mobile users can also long-press to Save to Photos */}
            <img
              src={imageUrl}
              alt="Your generated milestone card PNG"
              className="block h-auto w-full select-auto"
            />
          </div>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-muted">
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#1a73e8]" aria-hidden="true" />
            Tip: You can also long-press the card above to Save to Photos.
          </p>
        </div>

        <div className="space-y-2 border-t border-line bg-[#fafbfc] px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {canShare ? (
            <button
              type="button"
              onClick={onShare}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-4 text-[14px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(26,115,232,0.85)] transition hover:bg-[#1765cc] active:scale-[0.99]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              Share / Save to Photos
            </button>
          ) : null}

          <button
            type="button"
            onClick={onDownloadAgain}
            className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold transition active:scale-[0.99] ${
              canShare
                ? "border border-[#dadce0] bg-white text-ink hover:bg-[#f8f9fa]"
                : "bg-[#1a73e8] text-white shadow-[0_10px_24px_-12px_rgba(26,115,232,0.85)] hover:bg-[#1765cc]"
            }`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}
