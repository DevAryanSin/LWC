"use client";

import {
  Award,
  Check,
  CheckCircle2,
  Download,
  Gem,
  ImagePlus,
  Loader2,
  Lock,
  Medal,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Brand } from "@/components/Brand";
import { CardPreview } from "@/components/CardPreview";
import { CardVisual } from "@/components/CardVisual";
import { CelebrationModal } from "@/components/CelebrationModal";
import { EditableName } from "@/components/EditableName";
import { Header } from "@/components/Header";
import { PhotoUploader } from "@/components/PhotoUploader";
import { SignInForm } from "@/components/SignInForm";
import { Toast, type ToastData } from "@/components/Toast";
import { hasSeenCelebration, markCelebrationSeen } from "@/lib/celebration";
import { renderCroppedPhotoDataUrl } from "@/lib/crop";
import { buildCardFileName, downloadCardPng } from "@/lib/export-card";
import { milestoneMeta } from "@/lib/milestones";
import type { Participant, UploadedPhoto } from "@/lib/types";

export default function HomePage() {
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [photo, setPhoto] = useState<UploadedPhoto | null>(null);
  const [exportPhotoUrl, setExportPhotoUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [hasDownloaded, setHasDownloaded] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const photoRef = useRef<UploadedPhoto | null>(null);
  const downloadInFlightRef = useRef(false);

  const issuedLabel = useMemo(
    () => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(new Date()),
    [],
  );

  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!participant || showCelebration) return;

    const timer = window.setTimeout(() => headingRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [participant, showCelebration]);

  useEffect(() => {
    return () => {
      if (photoRef.current) {
        URL.revokeObjectURL(photoRef.current.url);
        photoRef.current = null;
      }
    };
  }, []);

  function handleAuthenticated(nextParticipant: Participant) {
    setParticipant(nextParticipant);
    setDisplayName(nextParticipant.name);
    setHasDownloaded(false);

    if (!hasSeenCelebration(nextParticipant)) {
      markCelebrationSeen(nextParticipant);
      setShowCelebration(true);
    } else {
      setShowCelebration(false);
    }
  }

  function handleCloseCelebration() {
    setShowCelebration(false);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function handleSignOut() {
    if (isDownloading) return;

    if (photoRef.current) {
      URL.revokeObjectURL(photoRef.current.url);
      photoRef.current = null;
    }

    setParticipant(null);
    setDisplayName("");
    setPhoto(null);
    setExportPhotoUrl(null);
    setHasDownloaded(false);
    setShowCelebration(false);
    setToast(null);

    requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: "auto" }));
  }

  function handleNameSave(name: string) {
    setDisplayName(name);
    setHasDownloaded(false);
  }

  function handlePhotoChange(nextPhoto: UploadedPhoto | null) {
    if (photoRef.current && photoRef.current.url !== nextPhoto?.url) {
      URL.revokeObjectURL(photoRef.current.url);
    }

    photoRef.current = nextPhoto;
    setPhoto(nextPhoto);
    setExportPhotoUrl(null);
    setHasDownloaded(false);
  }

  async function handleDownload() {
    if (!participant || !photo || !exportRef.current || downloadInFlightRef.current) return;

    downloadInFlightRef.current = true;
    setIsDownloading(true);

    try {
      const bakedUrl = await renderCroppedPhotoDataUrl(photo);
      flushSync(() => {
        setExportPhotoUrl(bakedUrl);
      });

      await downloadCardPng(
        exportRef.current,
        buildCardFileName(displayName, participant.milestone),
      );
      setHasDownloaded(true);
      setToast({
        id: Date.now(),
        tone: "success",
        message: "Your card is ready — check your downloads and share the moment.",
      });
    } catch (error) {
      console.error("Card export failed", error);
      setToast({
        id: Date.now(),
        tone: "error",
        message: "We couldn't create your PNG. Please check your connection and try again.",
      });
    } finally {
      downloadInFlightRef.current = false;
      setIsDownloading(false);
    }
  }

  if (!participant) {
    return <SignInView onAuthenticated={handleAuthenticated} toast={toast} onDismissToast={() => setToast(null)} />;
  }

  const meta = milestoneMeta(participant.milestone);
  const isGold = participant.milestone === 1;
  const MilestoneIcon = isGold ? Medal : Gem;

  const downloadStatus = !photo
    ? {
        icon: ImagePlus,
        text: "Add a photo to unlock your download.",
        className: "text-[#9a6700]",
      }
    : hasDownloaded
      ? {
          icon: CheckCircle2,
          text: "Saved. Ready to share on LinkedIn.",
          className: "text-[#137333]",
        }
      : {
          icon: ShieldCheck,
          text: "High-resolution PNG, ready for social sharing.",
          className: "text-slate-500",
        };

  const DownloadStatusIcon = downloadStatus.icon;

  return (
    <div className="flex min-h-svh flex-col bg-white">
      <Header
        participant={participant}
        displayName={displayName}
        onSignOut={handleSignOut}
        signOutDisabled={isDownloading}
      />

      <main id="main" className="relative flex-1 overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[640px] overflow-hidden">
          <div className="dot-field absolute inset-0 opacity-60" />
          <div className="aurora left-[-140px] top-[-180px] h-[440px] w-[440px] bg-[#4285f4] opacity-[0.08]" />
          <div className="aurora right-[-180px] top-[-120px] h-[460px] w-[460px] bg-[#fbbc05] opacity-[0.09]" />
          <div className="aurora bottom-[-200px] left-1/2 h-[340px] w-[340px] -translate-x-1/2 bg-[#34a853] opacity-[0.05]" />
        </div>

        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-16 pt-8 sm:px-6 sm:pb-20 sm:pt-10 lg:px-8 lg:pb-24">
          <section aria-labelledby="page-title" className="lg:flex lg:items-end lg:justify-between lg:gap-12">
            <div className="anim-rise min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#d2e3fc] bg-[#f5f9ff] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1a5dc8]">
                <Sparkles className="h-3.5 w-3.5 text-[#f9ab00]" aria-hidden="true" />
                Learn with Communities
              </span>

              <h1
                ref={headingRef}
                id="page-title"
                tabIndex={-1}
                className="mt-4 max-w-[900px] text-balance text-[34px] font-semibold leading-[1.05] tracking-[-0.045em] text-ink outline-none sm:text-[44px] lg:text-[54px]"
              >
                Congratulations,
                <br />
                <span className="break-words">{displayName}!</span>
              </h1>

              <div aria-hidden="true" className="mt-5 flex h-1.5 w-24 overflow-hidden rounded-full">
                <span className="flex-1 bg-google-blue" />
                <span className="flex-1 bg-google-red" />
                <span className="flex-1 bg-google-yellow" />
                <span className="flex-1 bg-google-green" />
              </div>

              <p className="mt-5 max-w-[630px] text-[14px] leading-6 text-muted sm:text-[15px] sm:leading-7">
                A brilliant finish. You&rsquo;ve completed the Learn with Communities challenge with{" "}
                <span className="font-semibold text-ink-soft">{participant.skillBadges} skill badges</span>.
                Add a photo and make your {meta.name} milestone card yours to share.
              </p>
            </div>

            <div className="anim-rise delay-75ms mt-8 grid grid-cols-2 gap-3 sm:max-w-[440px] lg:mt-0 lg:w-[330px] lg:shrink-0">
              <div className="rounded-2xl border border-line bg-white/90 p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)] backdrop-blur-sm">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-xl ${
                      isGold ? "bg-[#fdf6e2] text-[#9a6f12]" : "bg-[#eef4ff] text-[#1a5dc8]"
                    }`}
                  >
                    <MilestoneIcon className="h-[17px] w-[17px]" aria-hidden="true" />
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-400"
                    title="Read-only, set by the organizers"
                  >
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </span>
                </div>
                <p className="mt-3 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400">Milestone</p>
                <p className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-ink">{meta.name}</p>
                <p className="mt-0.5 text-[11px] text-muted">Milestone {participant.milestone}</p>
              </div>

              <div className="rounded-2xl border border-line bg-white/90 p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)] backdrop-blur-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e6f4ea] text-[#137333]">
                    <Award className="h-[17px] w-[17px]" aria-hidden="true" />
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-400"
                    title="Read-only, set by the organizers"
                  >
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </span>
                </div>
                <p className="mt-3 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400">Skill badges</p>
                <p className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-ink">
                  {participant.skillBadges}
                  <span className="ml-1 text-[11px] font-medium text-muted">completed</span>
                </p>
                <p className="mt-0.5 text-[11px] text-muted">Read-only</p>
              </div>
            </div>
          </section>

          <div className="mt-10 grid gap-6 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_minmax(420px,520px)] lg:gap-8 xl:gap-10">
            <div className="min-w-0">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-slate-400">Personalize</p>
                  <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.025em] text-ink">Make it yours</h2>
                </div>
                <span className="hidden items-center gap-1.5 text-[10.5px] text-slate-400 sm:inline-flex">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Only your name is editable
                </span>
              </div>

              <div className="mt-3 space-y-4 sm:space-y-5">
                <section
                  aria-labelledby="name-heading"
                  className="rounded-3xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)] sm:p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-[#f8f9fa] text-[10.5px] font-bold text-muted">
                        01
                      </span>
                      <h3 id="name-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                        Your name
                      </h3>
                    </div>
                    <span className="inline-flex items-center rounded-full bg-[#e8f0fe] px-2.5 py-1 text-[10px] font-semibold text-[#1967d2]">
                      Editable
                    </span>
                  </div>
                  <div className="mt-4">
                    <EditableName value={displayName} onSave={handleNameSave} />
                  </div>
                </section>

                <section
                  aria-labelledby="photo-heading"
                  className="rounded-3xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)] sm:p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-[#f8f9fa] text-[10.5px] font-bold text-muted">
                        02
                      </span>
                      <h3 id="photo-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                        Your photo
                      </h3>
                    </div>
                    {photo ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-1 text-[10px] font-semibold text-[#137333]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Ready
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-400">Required for download</span>
                    )}
                  </div>
                  <div className="mt-4">
                    <PhotoUploader photo={photo} onPhotoChange={handlePhotoChange} />
                  </div>
                </section>

                <div className="flex items-start gap-2.5 rounded-2xl border border-line/80 bg-[#fafbfc] px-4 py-3.5 text-[11.5px] leading-5 text-slate-500">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <p>
                    <span className="font-semibold text-ink-soft">Your milestone is locked.</span> The{" "}
                    {meta.name} tier and badge count were verified by the organizers and cannot be changed.
                  </p>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <section aria-labelledby="preview-heading" className="preview-sticky">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="status-dot h-1.5 w-1.5 rounded-full bg-google-green" aria-hidden="true" />
                    <h2
                      id="preview-heading"
                      className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-muted"
                    >
                      Live preview
                    </h2>
                  </div>
                </div>

                <div className={`rounded-[46px] ${isGold ? "card-shadow-gold" : "card-shadow-diamond"}`}>
                  <CardPreview
                    participant={participant}
                    displayName={displayName}
                    photo={photo}
                    issuedLabel={issuedLabel}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={!photo || isDownloading}
                  aria-busy={isDownloading}
                  aria-describedby="download-status"
                  className="mt-5 flex h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1a73e8] px-5 text-[14px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(26,115,232,0.8)] transition hover:bg-[#1765cc] hover:shadow-[0_16px_34px_-14px_rgba(26,115,232,0.9)] active:scale-[0.995] disabled:cursor-not-allowed disabled:bg-[#e8eaed] disabled:text-[#80868b] disabled:shadow-none"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
                      Preparing your card…
                    </>
                  ) : hasDownloaded ? (
                    <>
                      <Check className="h-[18px] w-[18px]" aria-hidden="true" />
                      Download again
                    </>
                  ) : (
                    <>
                      <Download className="h-[18px] w-[18px]" aria-hidden="true" />
                      Download Card
                    </>
                  )}
                </button>

                <p
                  id="download-status"
                  aria-live="polite"
                  className={`mt-3 flex items-center justify-center gap-1.5 text-center text-[11.5px] ${downloadStatus.className}`}
                >
                  <DownloadStatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {downloadStatus.text}
                </p>

                <div className="mt-3 flex items-center justify-center gap-2.5 text-[9.5px] font-medium uppercase tracking-[0.1em] text-slate-400">
                  <span>2400 × 3000 px</span>
                  <span className="h-0.5 w-0.5 rounded-full bg-slate-300" aria-hidden="true" />
                  <span>PNG</span>
                  <span className="h-0.5 w-0.5 rounded-full bg-slate-300" aria-hidden="true" />
                  <span>4:5</span>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-line/80 bg-white">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-2 px-4 py-6 text-[11px] text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <p className="flex items-center gap-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-google-blue" />
              <span className="h-1.5 w-1.5 rounded-full bg-google-red" />
              <span className="h-1.5 w-1.5 rounded-full bg-google-yellow" />
              <span className="h-1.5 w-1.5 rounded-full bg-google-green" />
            </span>
            GDG on Campus Galgotias University · Learn with Communities
          </p>
          <p>Made for your milestone moment.</p>
        </div>
      </footer>

      <div aria-hidden="true" className="pointer-events-none fixed left-[-10000px] top-0">
        <CardVisual
          ref={exportRef}
          participant={participant}
          displayName={displayName}
          photo={photo}
          bakedPhotoUrl={exportPhotoUrl}
          issuedLabel={issuedLabel}
        />
      </div>

      <CelebrationModal
        participant={participant}
        displayName={displayName}
        open={showCelebration}
        onClose={handleCloseCelebration}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

interface SignInViewProps {
  onAuthenticated: (participant: Participant) => void;
  toast: ToastData | null;
  onDismissToast: () => void;
}

function SignInView({ onAuthenticated, toast, onDismissToast }: SignInViewProps) {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="dot-field absolute inset-x-0 top-0 h-[600px] opacity-70" />
        <div className="aurora left-[-140px] top-[-140px] h-[380px] w-[380px] bg-[#4285f4] opacity-[0.11] sm:h-[500px] sm:w-[500px]" />
        <div className="aurora right-[-160px] top-[90px] h-[340px] w-[340px] bg-[#fbbc05] opacity-[0.14] sm:h-[460px] sm:w-[460px]" />
        <div className="aurora bottom-[-140px] left-1/3 h-[300px] w-[300px] bg-[#34a853] opacity-[0.08]" />
        <div className="aurora bottom-[10%] left-[-120px] h-[240px] w-[240px] bg-[#ea4335] opacity-[0.05]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 py-5 sm:px-8 sm:py-7">
        <Brand />
        <p className="hidden text-[10.5px] font-medium uppercase tracking-[0.14em] text-slate-400 sm:block">
          Gold &amp; Diamond milestone cards
        </p>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-14 pt-2 sm:px-6 sm:pb-20 sm:pt-6">
        <div className="w-full max-w-[460px]">
          <div className="anim-rise">
            <SignInForm onAuthenticated={onAuthenticated} />
          </div>

          <div className="mt-6 flex flex-col items-center gap-2 text-center">
            <p className="text-[12px] text-muted">
              Need a hand? Ask your GDG on Campus Galgotias University organizer for your access code.
            </p>
            <p className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-google-green" aria-hidden="true" />
              Session-only · Your details stay in this browser
            </p>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-line/70 bg-white/60 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-2 px-5 py-5 text-[10.5px] text-slate-400 sm:flex-row sm:px-8">
          <p className="flex items-center gap-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-google-blue" />
              <span className="h-1.5 w-1.5 rounded-full bg-google-red" />
              <span className="h-1.5 w-1.5 rounded-full bg-google-yellow" />
              <span className="h-1.5 w-1.5 rounded-full bg-google-green" />
            </span>
            GDG on Campus Galgotias University · Learn with Communities
          </p>
          <p>A little celebration, ready to share.</p>
        </div>
      </footer>

      <Toast toast={toast} onDismiss={onDismissToast} />
    </div>
  );
}
