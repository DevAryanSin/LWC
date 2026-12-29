"use client";

import {
  AlertTriangle,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { buildAdminExportCsv } from "@/components/admin/admin-utils";
import type { AdminParticipantRecord, ParticipantOverride } from "@/lib/types";

const MAX_BACKUP_FILE_BYTES = 512 * 1024;

interface AdminToolsModalProps {
  open: boolean;
  onClose: () => void;
  participants: AdminParticipantRecord[];
  overrides: Record<string, ParticipantOverride>;
  onCopy: (text: string, label: string) => void;
  onImportOverrides: (overrides: unknown) => Promise<void>;
  onImportError: (message: string) => void;
  onResetAll: () => Promise<void>;
  isSaving: boolean;
}

export function AdminToolsModal({
  open,
  onClose,
  participants,
  overrides,
  onCopy,
  onImportOverrides,
  onImportError,
  onResetAll,
  isSaving,
}: AdminToolsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const unredeemedCodeParticipants = participants.filter((p) => !p.accessCodeRedeemed);
  const unredeemedCardParticipants = participants.filter((p) => !p.cardRedeemed);

  function handleExportCsv() {
    const csv = buildAdminExportCsv(participants);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gdgoc-lwc-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  function handleExportJson() {
    const json = JSON.stringify(overrides, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gdgoc-lwc-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_FILE_BYTES) {
        onImportError("Backup file is too large (max 512 KB).");
        return;
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      await onImportOverrides(parsed);
    } catch {
      onImportError("Could not read backup file. Make sure it is valid JSON.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] anim-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-tools-title"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="anim-pop w-full max-w-[540px] overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_28px_80px_-20px_rgba(15,23,42,0.45)]"
      >
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-google-blue" />
          <span className="flex-1 bg-google-red" />
          <span className="flex-1 bg-google-yellow" />
          <span className="flex-1 bg-google-green" />
        </div>

        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 id="admin-tools-title" className="text-[17px] font-semibold text-ink">
              Organizer Tools &amp; Exports
            </h2>
            <p className="text-[12px] text-muted">
              Bulk reports, backups, and data management for {participants.length} participants.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tools modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted transition hover:bg-[#f8f9fa] hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* Export Reports */}
          <div className="rounded-2xl border border-line bg-[#fafbfc] p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Export Reports
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-[12.5px] font-semibold text-ink transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
              >
                <FileSpreadsheet className="h-4 w-4 text-google-green" aria-hidden="true" />
                Export Updated CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-[12.5px] font-semibold text-ink transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
              >
                <FileJson className="h-4 w-4 text-[#1a73e8]" aria-hidden="true" />
                Backup Overrides JSON
              </button>
            </div>
          </div>

          {/* Copy Follow-Up Lists */}
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Follow-Up Lists
            </p>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                disabled={unredeemedCodeParticipants.length === 0}
                onClick={() => {
                  const text = unredeemedCodeParticipants
                    .map((p) => `${p.name} <${p.email}> — ${p.accessCode}`)
                    .join("\n");
                  onCopy(text, `${unredeemedCodeParticipants.length} unredeemed access code entries`);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-line bg-[#f8f9fa] px-3.5 py-2.5 text-left text-[12.5px] font-medium text-ink transition hover:border-[#c6dafc] hover:bg-[#f4f8ff] disabled:opacity-50"
              >
                <span>Copy unredeemed access codes ({unredeemedCodeParticipants.length})</span>
                <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={unredeemedCardParticipants.length === 0}
                onClick={() => {
                  const text = unredeemedCardParticipants
                    .map((p) => `${p.name} <${p.email}> (${p.milestone === 1 ? "Gold" : "Diamond"})`)
                    .join("\n");
                  onCopy(text, `${unredeemedCardParticipants.length} unredeemed card entries`);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-line bg-[#f8f9fa] px-3.5 py-2.5 text-left text-[12.5px] font-medium text-ink transition hover:border-[#c6dafc] hover:bg-[#f4f8ff] disabled:opacity-50"
              >
                <span>Copy participants with card not redeemed ({unredeemedCardParticipants.length})</span>
                <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Import Backup */}
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold text-ink">Restore Admin Backup (JSON)</p>
                <p className="text-[11.5px] text-muted">
                  Import a previously exported overrides JSON file.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(event) => void handleFileSelected(event.target.files?.[0])}
              />
              <button
                type="button"
                disabled={isSaving}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-[#f8f9fa] px-3.5 text-[12px] font-semibold text-ink transition hover:bg-[#f1f3f4] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Import JSON
              </button>
            </div>
          </div>

          {/* Danger Zone: Reset */}
          <div className="rounded-2xl border border-[#fad2cf] bg-[#fef7f6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c5221f]" aria-hidden="true" />
                <div>
                  <p className="text-[13px] font-semibold text-[#b3261e]">Reset all admin edits</p>
                  <p className="text-[11.5px] text-[#8c1d18]">
                    Clears custom names, card status, and notes back to FinalFinalReport.csv.
                  </p>
                </div>
              </div>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={async () => {
                      await onResetAll();
                      setConfirmReset(false);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#d93025] px-3 text-[12px] font-semibold text-white hover:bg-[#b3261e] disabled:opacity-50"
                  >
                    <Download className="hidden" aria-hidden="true" />
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-[12px] font-medium text-ink-soft"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#f5c2be] bg-white px-3 text-[12px] font-semibold text-[#c5221f] hover:bg-[#fce8e6]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset All
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
