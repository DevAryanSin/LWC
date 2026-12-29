"use client";

import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gem,
  KeyRound,
  Mail,
  Medal,
  MessageSquareText,
  RotateCcw,
  Save,
  Sparkles,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CardPreview } from "@/components/CardPreview";
import {
  buildInviteMessage,
  formatShortTimestamp,
  maskAccessCode,
  safeExternalUrl,
} from "@/components/admin/admin-utils";
import { MAX_DISPLAY_NAME_LENGTH, normalizeDisplayName } from "@/lib/names";
import type { AdminParticipantRecord } from "@/lib/types";

interface AdminDetailDrawerProps {
  participant: AdminParticipantRecord | null;
  onClose: () => void;
  onUpdateParticipant: (
    email: string,
    patch: {
      name?: string | null;
      accessCodeRedeemed?: boolean | null;
      cardRedeemed?: boolean;
      notes?: string;
    },
    successMessage: string,
  ) => Promise<void>;
  onCopy: (text: string, label: string) => void;
  isSaving: boolean;
}

export function AdminDetailDrawer({
  participant,
  onClose,
  onUpdateParticipant,
  onCopy,
  isSaving,
}: AdminDetailDrawerProps) {
  const [nameDraft, setNameDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [showCode, setShowCode] = useState(true);

  useEffect(() => {
    if (!participant) return;
    setNameDraft(participant.name);
    setNotesDraft(participant.notes);
  }, [participant]);

  useEffect(() => {
    if (!participant) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [participant, onClose]);

  if (!participant) return null;

  const isGold = participant.milestone === 1;
  const MilestoneIcon = isGold ? Medal : Gem;
  const normalizedDraft = normalizeDisplayName(nameDraft);
  const nameChanged = normalizedDraft !== participant.name && normalizedDraft.length > 0;
  const notesChanged = notesDraft.trim() !== participant.notes;
  const portalUrl = typeof window !== "undefined" ? window.location.origin : "";
  const safeSkillsUrl = safeExternalUrl(participant.skillsProfileUrl);
  const safeDevProfileUrl = safeExternalUrl(participant.developerProfileUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px] anim-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-participant-title"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-[640px] flex-col border-l border-line bg-white shadow-[-20px_0_60px_-20px_rgba(15,23,42,0.3)]"
      >
        <div aria-hidden="true" className="flex h-1 shrink-0">
          <span className="flex-1 bg-google-blue" />
          <span className="flex-1 bg-google-red" />
          <span className="flex-1 bg-google-yellow" />
          <span className="flex-1 bg-google-green" />
        </div>

        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#f1f3f4] px-2 py-0.5 text-[11px] font-bold tabular-nums text-muted">
                #{participant.id}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isGold ? "bg-[#fdf6e2] text-[#9a6f12]" : "bg-[#eef4ff] text-[#1a5dc8]"
                }`}
              >
                <MilestoneIcon className="h-3 w-3" aria-hidden="true" />
                {isGold ? "Gold · Milestone 1" : "Diamond · Milestone 2"}
              </span>
              {participant.isNameEdited ? (
                <span className="rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1967d2]">
                  Name Edited
                </span>
              ) : null}
            </div>
            <h2
              id="drawer-participant-title"
              className="mt-2 truncate text-[20px] font-semibold tracking-[-0.02em] text-ink"
            >
              {participant.name}
            </h2>
            {participant.isNameEdited ? (
              <p className="text-[12px] text-slate-500">Original CSV name: {participant.originalName}</p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close participant details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-white text-muted transition hover:bg-[#f8f9fa] hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Edit Name Section */}
          <section className="rounded-2xl border border-line bg-[#fafbfc] p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="admin-edit-name" className="text-[12.5px] font-semibold text-ink-soft">
                Display Name (shown on card &amp; sign-in)
              </label>
              {participant.isNameEdited ? (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    void onUpdateParticipant(
                      participant.email,
                      { name: null },
                      `Restored original name "${participant.originalName}".`,
                    )
                  }
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#1a73e8] hover:underline disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset to CSV name
                </button>
              ) : null}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!normalizedDraft || !nameChanged || isSaving) return;
                void onUpdateParticipant(
                  participant.email,
                  { name: normalizedDraft },
                  `Updated name to "${normalizedDraft}".`,
                );
              }}
              className="mt-2.5 flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <input
                  id="admin-edit-name"
                  type="text"
                  maxLength={MAX_DISPLAY_NAME_LENGTH}
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  className="h-10 w-full rounded-xl border border-[#dadce0] bg-white px-3 pr-14 text-[13.5px] font-medium text-ink outline-none transition focus:border-google-blue focus:ring-4 focus:ring-google-blue/10"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10.5px] tabular-nums text-slate-400">
                  {Array.from(nameDraft).length}/{MAX_DISPLAY_NAME_LENGTH}
                </span>
              </div>
              <button
                type="submit"
                disabled={!nameChanged || isSaving}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1a73e8] px-4 text-[13px] font-semibold text-white transition hover:bg-[#1765cc] disabled:cursor-not-allowed disabled:bg-[#e8eaed] disabled:text-[#80868b]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Name
              </button>
            </form>
          </section>

          {/* Credentials & Quick Copy */}
          <section className="rounded-2xl border border-line bg-white p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Credentials &amp; Quick Share
            </h3>

            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#f8f9fa] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate text-[13px] font-medium text-ink">{participant.email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onCopy(participant.email, "Email")}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-semibold text-ink-soft transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  Copy Email
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#f8f9fa] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <KeyRound className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <code className="truncate font-mono text-[12.5px] text-ink">
                    {showCode ? participant.accessCode : maskAccessCode(participant.accessCode)}
                  </code>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCode((current) => !current)}
                    aria-label={showCode ? "Hide access code" : "Show access code"}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-white text-slate-500 transition hover:text-ink"
                  >
                    {showCode ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy(participant.accessCode, "Access code")}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-semibold text-ink-soft transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy Code
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onCopy(buildInviteMessage(participant, portalUrl), "Shareable invite message")}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d2e3fc] bg-[#f5f9ff] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#1a5dc8] transition hover:bg-[#e8f0fe]"
              >
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                Copy Shareable Invite Message (Email + Code + Link)
              </button>
            </div>
          </section>

          {/* Redemption & Activity Controls */}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Milestone Card Status
                </p>
                {participant.cardRedeemed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Redeemed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-[11px] font-semibold text-[#9a6700]">
                    <XCircle className="h-3 w-3" aria-hidden="true" />
                    Not Redeemed
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-1 text-[12px] text-muted">
                <p>
                  Sign-ins: <span className="font-semibold text-ink">{participant.signedInCount}</span>
                  {participant.lastSignedInAt ? ` · ${formatShortTimestamp(participant.lastSignedInAt)}` : ""}
                </p>
                <p>
                  Downloads: <span className="font-semibold text-ink">{participant.downloadCount}</span>
                  {participant.lastDownloadedAt ? ` · ${formatShortTimestamp(participant.lastDownloadedAt)}` : ""}
                </p>
                {participant.lastCustomCardName ? (
                  <p className="truncate">
                    Last card name: <span className="font-semibold text-ink">{participant.lastCustomCardName}</span>
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void onUpdateParticipant(
                    participant.email,
                    { cardRedeemed: !participant.cardRedeemed },
                    participant.cardRedeemed
                      ? `Marked ${participant.name}'s card as not redeemed.`
                      : `Marked ${participant.name}'s card as redeemed.`,
                  )
                }
                className={`mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border text-[12px] font-semibold transition disabled:opacity-50 ${
                  participant.cardRedeemed
                    ? "border-line bg-[#f8f9fa] text-ink-soft hover:bg-[#f1f3f4]"
                    : "border-[#ceead6] bg-[#e6f4ea] text-[#137333] hover:bg-[#d7efdf]"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {participant.cardRedeemed ? "Reset Card Redeemed" : "Mark Card Redeemed"}
              </button>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Access Code Status
                </p>
                {participant.accessCodeRedeemed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Yes
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fce8e6] px-2.5 py-0.5 text-[11px] font-semibold text-[#c5221f]">
                    <X className="h-3 w-3" aria-hidden="true" />
                    No
                  </span>
                )}
              </div>

              <p className="mt-3 text-[12px] leading-5 text-muted">
                FinalFinalReport status:{" "}
                <span className="font-semibold text-ink">
                  {participant.isCodeStatusOverridden
                    ? `Overridden (CSV: ${participant.accessCodeRedeemed ? "No" : "Yes"})`
                    : participant.accessCodeRedemptionStatus}
                </span>
              </p>

              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void onUpdateParticipant(
                    participant.email,
                    { accessCodeRedeemed: !participant.accessCodeRedeemed },
                    `Updated access code status to ${!participant.accessCodeRedeemed ? "Yes" : "No"}.`,
                  )
                }
                className="mt-5 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-[#f8f9fa] text-[12px] font-semibold text-ink-soft transition hover:bg-[#f1f3f4] disabled:opacity-50"
              >
                Toggle Code Status ({participant.accessCodeRedeemed ? "Set No" : "Set Yes"})
              </button>
            </div>
          </section>

          {/* Profiles & GEAR Badges */}
          <section className="rounded-2xl border border-line bg-white p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Google Profiles &amp; GEAR Badges
            </h3>
            <div className="mt-3 space-y-2.5 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8f9fa] px-3 py-2.5">
                <div>
                  <p className="font-semibold text-ink">Google Skills Profile</p>
                  <p className="text-[11.5px] text-muted">Status: {participant.skillsProfileStatus}</p>
                </div>
                {safeSkillsUrl ? (
                  <a
                    href={safeSkillsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1a73e8] hover:bg-[#f5f9ff]"
                  >
                    Open Profile
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-[11.5px] text-slate-400">Not available</span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8f9fa] px-3 py-2.5">
                <div>
                  <p className="font-semibold text-ink">Google Developer Profile</p>
                  <p
                    className={`text-[11.5px] ${
                      participant.developerProfileStatus.includes("404")
                        ? "font-semibold text-[#c5221f]"
                        : "text-muted"
                    }`}
                  >
                    Status: {participant.developerProfileStatus}
                  </p>
                </div>
                {safeDevProfileUrl ? (
                  <a
                    href={safeDevProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1a73e8] hover:bg-[#f5f9ff]"
                  >
                    Open Profile
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-[11.5px] text-slate-400">Not applicable</span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8f9fa] px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#f9ab00]" aria-hidden="true" />
                  <span className="font-semibold text-ink">GEAR Digital Badges</span>
                </div>
                <span className="text-[12px] font-medium text-ink-soft">{participant.gearDigitalBadges}</span>
              </div>
            </div>
          </section>

          {/* Skill Badges Completed */}
          <section className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                <Award className="h-3.5 w-3.5 text-google-green" aria-hidden="true" />
                Skill Badges Completed
              </h3>
              <span className="rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
                {participant.skillBadges} completed
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {participant.skillBadgeNames.map((badge) => (
                <span
                  key={badge}
                  className="rounded-lg border border-line bg-[#f8f9fa] px-2.5 py-1 text-[11.5px] font-medium text-ink-soft"
                >
                  {badge}
                </span>
              ))}
            </div>
          </section>

          {/* Admin Notes */}
          <section className="rounded-2xl border border-line bg-white p-4">
            <label htmlFor="admin-notes" className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Organizer Notes
            </label>
            <textarea
              id="admin-notes"
              rows={2}
              maxLength={500}
              value={notesDraft}
              onChange={(event) => setNotesDraft(event.target.value)}
              placeholder="Add follow-up notes (e.g., sent code on WhatsApp, requested name fix)…"
              className="mt-2.5 w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-[13px] text-ink outline-none transition placeholder:text-slate-400 focus:border-google-blue focus:ring-4 focus:ring-google-blue/10"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled={!notesChanged || isSaving}
                onClick={() =>
                  void onUpdateParticipant(
                    participant.email,
                    { notes: notesDraft },
                    "Saved organizer note.",
                  )
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1a73e8] px-3 text-[12px] font-semibold text-white transition hover:bg-[#1765cc] disabled:cursor-not-allowed disabled:bg-[#e8eaed] disabled:text-[#80868b]"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                Save Note
              </button>
            </div>
          </section>

          {/* Live Card Preview */}
          <section className="rounded-2xl border border-line bg-[#fafbfc] p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Live Card Preview
            </h3>
            <p className="mt-1 text-[12px] text-muted">
              Previewing how {participant.name} renders on their {isGold ? "Gold" : "Diamond"} card.
            </p>
            <div className="mx-auto mt-4 max-w-[260px]">
              <div className={`rounded-[4.65%/2.61%] ${isGold ? "card-shadow-gold" : "card-shadow-diamond"}`}>
                <CardPreview
                  participant={{
                    milestone: participant.milestone,
                    skillBadges: participant.skillBadges,
                  }}
                  displayName={nameDraft.trim() || participant.name}
                  photo={null}
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
