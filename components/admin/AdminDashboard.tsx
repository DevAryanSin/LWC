"use client";

import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gem,
  KeyRound,
  Loader2,
  Lock,
  Medal,
  MessageSquareText,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Brand } from "@/components/Brand";
import { Toast, type ToastData } from "@/components/Toast";
import { AdminDetailDrawer } from "@/components/admin/AdminDetailDrawer";
import { AdminToolsModal } from "@/components/admin/AdminToolsModal";
import {
  buildAdminExportCsv,
  buildInviteMessage,
  formatShortTimestamp,
  maskAccessCode,
  safeExternalUrl,
} from "@/components/admin/admin-utils";
import { MAX_DISPLAY_NAME_LENGTH, normalizeDisplayName } from "@/lib/names";
import type { AdminParticipantRecord, AdminStats, ParticipantOverride } from "@/lib/types";

import type { AdminSecurityWarnings } from "@/components/admin/AdminConsole";

interface AdminDashboardProps {
  initialSecurityWarnings: AdminSecurityWarnings;
  onSignedOut: () => void;
}

type MilestoneFilter = "all" | "1" | "2";
type CodeFilter = "all" | "yes" | "no";
type CardFilter = "all" | "redeemed" | "signed_in" | "not_claimed";
type ExtraFilter = "all" | "edited_name" | "has_gear" | "dev_issue";
type SortOption = "id" | "name" | "milestone" | "badges" | "card";

interface DashboardResponse {
  participants: AdminParticipantRecord[];
  stats: AdminStats;
  storageMode: "workspace" | "tmp" | "memory";
  overrides: Record<string, ParticipantOverride>;
  securityWarnings?: AdminSecurityWarnings;
}

export function AdminDashboard({
  initialSecurityWarnings,
  onSignedOut,
}: AdminDashboardProps) {
  const [participants, setParticipants] = useState<AdminParticipantRecord[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [overrides, setOverrides] = useState<Record<string, ParticipantOverride>>({});
  const [storageMode, setStorageMode] = useState<"workspace" | "tmp" | "memory">("workspace");
  const [securityWarnings, setSecurityWarnings] =
    useState<AdminSecurityWarnings>(initialSecurityWarnings);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const [search, setSearch] = useState("");
  const [milestoneFilter, setMilestoneFilter] = useState<MilestoneFilter>("all");
  const [codeFilter, setCodeFilter] = useState<CodeFilter>("all");
  const [cardFilter, setCardFilter] = useState<CardFilter>("all");
  const [extraFilter, setExtraFilter] = useState<ExtraFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("id");

  const [showAllCodes, setShowAllCodes] = useState(false);
  const [revealedEmails, setRevealedEmails] = useState<Set<string>>(new Set());
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [inlineEditEmail, setInlineEditEmail] = useState<string | null>(null);
  const [inlineNameDraft, setInlineNameDraft] = useState("");

  const [drawerEmail, setDrawerEmail] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  const showToast = useCallback((tone: "success" | "error", message: string) => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const applyDashboardPayload = useCallback((payload: DashboardResponse) => {
    setParticipants(payload.participants);
    setStats(payload.stats);
    setStorageMode(payload.storageMode);
    setOverrides(payload.overrides ?? {});
    if (payload.securityWarnings) {
      setSecurityWarnings(payload.securityWarnings);
    }
  }, []);

  const fetchParticipants = useCallback(
    async (silent = false) => {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);

      try {
        const response = await fetch("/api/admin/participants", { cache: "no-store" });
        if (response.status === 401) {
          onSignedOut();
          return;
        }
        if (!response.ok) {
          throw new Error("Failed to load participants.");
        }
        const data = (await response.json()) as DashboardResponse;
        applyDashboardPayload(data);
      } catch {
        showToast("error", "Could not load participant data. Please refresh.");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [applyDashboardPayload, onSignedOut, showToast],
  );

  useEffect(() => {
    void fetchParticipants(false);
  }, [fetchParticipants]);

  async function handleSignOut() {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    onSignedOut();
  }

  async function handleCopy(text: string, label: string, key?: string) {
    try {
      await navigator.clipboard.writeText(text);
      if (key) {
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, 1600);
      }
      showToast("success", `Copied ${label}.`);
    } catch {
      showToast("error", "Clipboard access was blocked by the browser.");
    }
  }

  async function handleUpdateParticipant(
    email: string,
    patch: {
      name?: string | null;
      accessCodeRedeemed?: boolean | null;
      cardRedeemed?: boolean;
      notes?: string;
    },
    successMessage: string,
  ) {
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/participants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, patch }),
      });
      if (response.status === 401) {
        onSignedOut();
        return;
      }
      if (!response.ok) {
        throw new Error("Update failed.");
      }
      const data = (await response.json()) as DashboardResponse;
      applyDashboardPayload(data);
      showToast("success", successMessage);
    } catch {
      showToast("error", "Could not save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleBulkUpdate(
    emails: string[],
    patch: { accessCodeRedeemed?: boolean; cardRedeemed?: boolean },
    successMessage: string,
  ) {
    if (emails.length === 0) return;
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/participants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails, patch }),
      });
      if (response.status === 401) {
        onSignedOut();
        return;
      }
      if (!response.ok) {
        throw new Error("Bulk update failed.");
      }
      const data = (await response.json()) as DashboardResponse;
      applyDashboardPayload(data);
      setSelectedEmails(new Set());
      showToast("success", successMessage);
    } catch {
      showToast("error", "Bulk update failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleImportOverrides(incoming: unknown) {
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/participants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import_overrides", overrides: incoming }),
      });
      if (response.status === 401) {
        onSignedOut();
        return;
      }
      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Import failed.");
      }
      const data = (await response.json()) as DashboardResponse & { importedCount?: number };
      applyDashboardPayload(data);
      setToolsOpen(false);
      showToast("success", `Imported backup (${data.importedCount ?? 0} records).`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Could not import JSON backup.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleResetAll() {
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/participants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_all", confirm: true }),
      });
      if (response.status === 401) {
        onSignedOut();
        return;
      }
      if (!response.ok) {
        throw new Error("Reset failed.");
      }
      const data = (await response.json()) as DashboardResponse;
      applyDashboardPayload(data);
      setToolsOpen(false);
      showToast("success", "Reset all overrides to FinalFinalReport.csv defaults.");
    } catch {
      showToast("error", "Could not reset overrides.");
    } finally {
      setIsSaving(false);
    }
  }

  const filteredParticipants = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = participants.filter((p) => {
      if (milestoneFilter !== "all" && String(p.milestone) !== milestoneFilter) return false;
      if (codeFilter === "yes" && !p.accessCodeRedeemed) return false;
      if (codeFilter === "no" && p.accessCodeRedeemed) return false;
      if (cardFilter === "redeemed" && !p.cardRedeemed) return false;
      if (cardFilter === "signed_in" && (p.cardRedeemed || p.signedInCount === 0)) return false;
      if (cardFilter === "not_claimed" && (p.cardRedeemed || p.signedInCount > 0)) return false;

      if (extraFilter === "edited_name" && !p.isNameEdited) return false;
      if (
        extraFilter === "has_gear" &&
        (!p.gearDigitalBadges ||
          p.gearDigitalBadges === "Not applicable" ||
          p.gearDigitalBadges === "No Badge")
      ) {
        return false;
      }
      if (
        extraFilter === "dev_issue" &&
        (!p.developerProfileStatus ||
          p.developerProfileStatus === "All Good" ||
          p.developerProfileStatus === "Not applicable")
      ) {
        return false;
      }

      if (!query) return true;

      return (
        p.name.toLowerCase().includes(query) ||
        p.originalName.toLowerCase().includes(query) ||
        p.email.toLowerCase().includes(query) ||
        p.accessCode.toLowerCase().includes(query) ||
        p.gearDigitalBadges.toLowerCase().includes(query) ||
        p.notes.toLowerCase().includes(query) ||
        p.skillBadgeNames.some((b) => b.toLowerCase().includes(query))
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "milestone") return a.milestone - b.milestone || a.name.localeCompare(b.name);
      if (sortBy === "badges") return b.skillBadges - a.skillBadges || a.name.localeCompare(b.name);
      if (sortBy === "card") {
        const rank = (r: AdminParticipantRecord) => (r.cardRedeemed ? 2 : r.signedInCount > 0 ? 1 : 0);
        return rank(b) - rank(a) || a.id - b.id;
      }
      return a.id - b.id;
    });
    return sorted;
  }, [participants, search, milestoneFilter, codeFilter, cardFilter, extraFilter, sortBy]);

  const activeParticipant = useMemo(
    () => participants.find((p) => p.email === drawerEmail) ?? null,
    [participants, drawerEmail],
  );

  const visibleSelectedCount = filteredParticipants.filter((p) => selectedEmails.has(p.email)).length;
  const allVisibleSelected =
    filteredParticipants.length > 0 && visibleSelectedCount === filteredParticipants.length;

  const hasActiveFilters =
    search.trim() !== "" ||
    milestoneFilter !== "all" ||
    codeFilter !== "all" ||
    cardFilter !== "all" ||
    extraFilter !== "all";

  function toggleSelectVisible() {
    setSelectedEmails((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        for (const p of filteredParticipants) next.delete(p.email);
      } else {
        for (const p of filteredParticipants) next.add(p.email);
      }
      return next;
    });
  }

  function toggleRowSelection(email: string) {
    setSelectedEmails((current) => {
      const next = new Set(current);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  }

  function toggleRevealCode(email: string) {
    setRevealedEmails((current) => {
      const next = new Set(current);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  }

  function handleQuickExportCsv() {
    const csv = buildAdminExportCsv(filteredParticipants);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gdgoc-lwc-participants-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    showToast("success", `Exported ${filteredParticipants.length} participants to CSV.`);
  }

  async function saveInlineName(participant: AdminParticipantRecord) {
    const normalized = normalizeDisplayName(inlineNameDraft);
    setInlineEditEmail(null);
    if (!normalized || normalized === participant.name) return;
    await handleUpdateParticipant(
      participant.email,
      { name: normalized },
      `Renamed "${participant.name}" to "${normalized}".`,
    );
  }

  const portalUrl = typeof window !== "undefined" ? window.location.origin : "";
  const selectedRecords = participants.filter((p) => selectedEmails.has(p.email));

  return (
    <div className="flex min-h-svh flex-col bg-[#f8f9fa]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-xl">
        <div aria-hidden="true" className="flex h-[3px]">
          <span className="flex-1 bg-google-blue" />
          <span className="flex-1 bg-google-red" />
          <span className="flex-1 bg-google-yellow" />
          <span className="flex-1 bg-google-green" />
        </div>

        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Brand />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d2e3fc] bg-[#f5f9ff] px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1a5dc8]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Admin
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              title={
                storageMode === "workspace"
                  ? "Edits saved to data/admin-overrides.json"
                  : "Serverless runtime storage (/tmp). Use Backup JSON or Export CSV for permanent archive."
              }
              className="hidden items-center gap-1.5 rounded-full border border-line bg-[#fafbfc] px-2.5 py-1 text-[11px] font-medium text-muted md:inline-flex"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  storageMode === "workspace" ? "bg-google-green" : "bg-[#fbbc05]"
                }`}
              />
              {storageMode === "workspace" ? "Local JSON Store" : "Runtime Temp Store"}
            </span>

            <button
              type="button"
              onClick={() => void fetchParticipants(true)}
              disabled={isRefreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[12.5px] font-medium text-ink-soft transition hover:bg-[#f8f9fa] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleQuickExportCsv}
              disabled={participants.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[12.5px] font-medium text-ink-soft transition hover:bg-[#f8f9fa] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setToolsOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[12.5px] font-medium text-ink-soft transition hover:bg-[#f8f9fa]"
            >
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Tools</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:border-[#dadce0] hover:bg-[#f8f9fa]"
            >
              <Lock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {securityWarnings.weakPassword || securityWarnings.missingSessionSecret ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#fde293] bg-[#fef7e0] px-4 py-3 text-[12.5px] text-[#7c5300]">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b06000]" aria-hidden="true" />
              <div className="space-y-1">
                {securityWarnings.weakPassword ? (
                  <p>
                    <code className="font-mono font-semibold">ADMIN_PASSWORD</code> is short or matches the legacy
                    compromised default. Rotate it to a strong random password (12+ characters).
                  </p>
                ) : null}
                {securityWarnings.missingSessionSecret ? (
                  <p>
                    Set a dedicated <code className="font-mono font-semibold">ADMIN_SESSION_SECRET</code> (32+ random
                    bytes) in your environment variables for independent session signing.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {isLoading ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-3xl border border-line bg-white p-8">
            <Loader2 className="h-7 w-7 animate-spin text-[#1a73e8]" aria-hidden="true" />
            <p className="text-[13.5px] font-medium text-muted">Loading FinalFinalReport participants…</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* KPI Summary Cards */}
            {stats ? (
              <section aria-label="Summary metrics" className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      Participants
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#eef4ff] text-[#1a5dc8]">
                      <Users className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-ink">{stats.total}</p>
                  <div className="mt-2 flex items-center gap-3 text-[12px] text-muted">
                    <span className="inline-flex items-center gap-1 font-medium text-[#9a6f12]">
                      <Medal className="h-3.5 w-3.5" aria-hidden="true" />
                      {stats.goldCount} Gold
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#1a5dc8]">
                      <Gem className="h-3.5 w-3.5" aria-hidden="true" />
                      {stats.diamondCount} Diamond
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      Access Code Redeemed
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#e6f4ea] text-[#137333]">
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <p className="text-[28px] font-semibold tracking-[-0.03em] text-ink">
                      {stats.accessCodeRedeemedCount}
                    </p>
                    <span className="text-[13px] font-medium text-muted">/ {stats.total}</span>
                    <span className="ml-auto rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[11px] font-semibold text-[#137333]">
                      {stats.total ? Math.round((stats.accessCodeRedeemedCount / stats.total) * 100) : 0}%
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] text-muted">
                    <span className="font-semibold text-[#c5221f]">{stats.accessCodeUnredeemedCount}</span> pending
                    code redemption
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      Card Redeemed
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fdf6e2] text-[#9a6f12]">
                      <Award className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <p className="text-[28px] font-semibold tracking-[-0.03em] text-ink">
                      {stats.cardRedeemedCount}
                    </p>
                    <span className="text-[13px] font-medium text-muted">/ {stats.total}</span>
                    <span className="ml-auto rounded-full bg-[#eef4ff] px-2 py-0.5 text-[11px] font-semibold text-[#1a5dc8]">
                      {stats.total ? Math.round((stats.cardRedeemedCount / stats.total) * 100) : 0}%
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] text-muted">
                    <span className="font-semibold text-ink">{stats.signedInOnlyCount}</span> signed in ·{" "}
                    <span className="font-semibold text-ink">{stats.notClaimedCount}</span> not claimed
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      Badges &amp; Edits
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fef7e0] text-[#b06000]">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-ink">
                    {stats.gearBadgeCount}
                    <span className="ml-1.5 text-[13px] font-medium text-muted">GEAR holders</span>
                  </p>
                  <p className="mt-2 text-[12px] text-muted">
                    <span className="font-semibold text-ink">{stats.editedNamesCount}</span> renamed ·{" "}
                    <span className="font-semibold text-[#c5221f]">{stats.developerProfileIssueCount}</span> dev 404s
                  </p>
                </div>
              </section>
            ) : null}

            {/* Search, Filter & Controls Bar */}
            <section className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)]">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by name, email, access code, badge name, or notes…"
                    className="h-10 w-full rounded-xl border border-[#dadce0] bg-white pl-10 pr-3.5 text-[16px] text-ink outline-none transition placeholder:text-[13.5px] placeholder:text-slate-400 focus:border-google-blue focus:ring-4 focus:ring-google-blue/10 sm:text-[13.5px]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by milestone"
                    value={milestoneFilter}
                    onChange={(event) => setMilestoneFilter(event.target.value as MilestoneFilter)}
                    className="h-10 rounded-xl border border-[#dadce0] bg-white px-3 text-[12.5px] font-medium text-ink-soft outline-none focus:border-google-blue"
                  >
                    <option value="all">All Milestones</option>
                    <option value="1">Gold (Milestone 1)</option>
                    <option value="2">Diamond (Milestone 2)</option>
                  </select>

                  <select
                    aria-label="Filter by access code redemption"
                    value={codeFilter}
                    onChange={(event) => setCodeFilter(event.target.value as CodeFilter)}
                    className="h-10 rounded-xl border border-[#dadce0] bg-white px-3 text-[12.5px] font-medium text-ink-soft outline-none focus:border-google-blue"
                  >
                    <option value="all">Code: All</option>
                    <option value="yes">Code Redeemed: Yes</option>
                    <option value="no">Code Redeemed: No</option>
                  </select>

                  <select
                    aria-label="Filter by card redemption"
                    value={cardFilter}
                    onChange={(event) => setCardFilter(event.target.value as CardFilter)}
                    className="h-10 rounded-xl border border-[#dadce0] bg-white px-3 text-[12.5px] font-medium text-ink-soft outline-none focus:border-google-blue"
                  >
                    <option value="all">Card: All</option>
                    <option value="redeemed">Card Redeemed</option>
                    <option value="signed_in">Signed In Only</option>
                    <option value="not_claimed">Not Claimed</option>
                  </select>

                  <select
                    aria-label="Additional filters"
                    value={extraFilter}
                    onChange={(event) => setExtraFilter(event.target.value as ExtraFilter)}
                    className="h-10 rounded-xl border border-[#dadce0] bg-white px-3 text-[12.5px] font-medium text-ink-soft outline-none focus:border-google-blue"
                  >
                    <option value="all">More Filters</option>
                    <option value="edited_name">Edited Names Only</option>
                    <option value="has_gear">Has GEAR Badges</option>
                    <option value="dev_issue">Dev Profile 404</option>
                  </select>

                  <select
                    aria-label="Sort participants"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as SortOption)}
                    className="h-10 rounded-xl border border-[#dadce0] bg-white px-3 text-[12.5px] font-medium text-ink-soft outline-none focus:border-google-blue"
                  >
                    <option value="id">Sort: Report #</option>
                    <option value="name">Sort: Name (A–Z)</option>
                    <option value="milestone">Sort: Milestone</option>
                    <option value="badges">Sort: Skill Badges</option>
                    <option value="card">Sort: Card Status</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAllCodes((current) => !current)}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition ${
                      showAllCodes
                        ? "border-[#c6dafc] bg-[#f5f9ff] text-[#1a5dc8]"
                        : "border-[#dadce0] bg-white text-ink-soft hover:bg-[#f8f9fa]"
                    }`}
                  >
                    {showAllCodes ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Hide Codes
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Show All Codes
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-[12px] text-muted">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>
                    Showing <span className="font-semibold text-ink">{filteredParticipants.length}</span> of{" "}
                    <span className="font-semibold text-ink">{participants.length}</span> participants
                  </span>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setMilestoneFilter("all");
                        setCodeFilter("all");
                        setCardFilter("all");
                        setExtraFilter("all");
                      }}
                      className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#f1f3f4] px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft hover:bg-[#e8eaed]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Clear filters
                    </button>
                  ) : null}
                </div>
                <p className="text-[11.5px] text-slate-400">
                  Click any row to view full FinalFinalReport details, edit name, or preview card.
                </p>
              </div>
            </section>

            {/* Bulk Selection Bar */}
            {selectedRecords.length > 0 ? (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c6dafc] bg-[#f5f9ff] px-4 py-3">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1a5dc8]">
                  <span>{selectedRecords.length} selected</span>
                  <button
                    type="button"
                    onClick={() => setSelectedEmails(new Set())}
                    className="rounded-lg px-2 py-0.5 text-[11.5px] font-medium text-muted hover:bg-white"
                  >
                    Clear
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        selectedRecords.map((p) => p.email).join(", "),
                        `${selectedRecords.length} emails`,
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-ink-soft hover:text-[#1a73e8]"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Emails
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        selectedRecords.map((p) => `${p.name} | ${p.email} | ${p.accessCode}`).join("\n"),
                        `${selectedRecords.length} credential lines`,
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-ink-soft hover:text-[#1a73e8]"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Codes
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void handleBulkUpdate(
                        selectedRecords.map((p) => p.email),
                        { cardRedeemed: true },
                        `Marked ${selectedRecords.length} cards as redeemed.`,
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#137333] px-3 text-[12px] font-semibold text-white hover:bg-[#0f5c29] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark Card Redeemed
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void handleBulkUpdate(
                        selectedRecords.map((p) => p.email),
                        { cardRedeemed: false },
                        `Reset card status for ${selectedRecords.length} participants.`,
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-ink-soft hover:bg-[#f8f9fa] disabled:opacity-50"
                  >
                    Reset Card Status
                  </button>
                </div>
              </section>
            ) : null}

            {/* Mobile Participant Cards (< md) */}
            <section className="space-y-3 md:hidden" aria-label="Participants list">
              {filteredParticipants.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center">
                  <p className="text-[14px] font-semibold text-ink">No matching participants</p>
                  <p className="mt-1 text-[12.5px] text-muted">
                    Try adjusting your search query or filters.
                  </p>
                </div>
              ) : (
                filteredParticipants.map((p) => {
                  const isGold = p.milestone === 1;
                  const isCodeVisible = showAllCodes || revealedEmails.has(p.email);
                  return (
                    <article
                      key={p.email}
                      onClick={() => setDrawerEmail(p.email)}
                      className={`rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.04)] transition active:scale-[0.995] ${
                        selectedEmails.has(p.email) ? "border-[#a8c7fa] bg-[#f8fbff]" : "border-line"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${p.name}`}
                            checked={selectedEmails.has(p.email)}
                            onClick={(event) => event.stopPropagation()}
                            onChange={() => toggleRowSelection(p.email)}
                            className="mt-1 h-4 w-4 shrink-0 rounded border-[#dadce0] accent-[#1a73e8]"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] text-slate-400">#{p.id}</span>
                              <h3 className="truncate text-[14.5px] font-semibold text-ink">{p.name}</h3>
                              {p.isNameEdited ? (
                                <span className="rounded bg-[#e8f0fe] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#1967d2]">
                                  Edited
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 truncate text-[12px] text-muted">{p.email}</p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            isGold ? "bg-[#fdf6e2] text-[#9a6f12]" : "bg-[#eef4ff] text-[#1a5dc8]"
                          }`}
                        >
                          {isGold ? (
                            <Medal className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Gem className="h-3 w-3" aria-hidden="true" />
                          )}
                          {isGold ? "Gold" : "Diamond"}
                        </span>
                      </div>

                      <div
                        className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line bg-[#f8f9fa] px-3 py-2"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <code className="min-w-0 truncate font-mono text-[11.5px] text-ink">
                          {isCodeVisible ? p.accessCode : maskAccessCode(p.accessCode)}
                        </code>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleRevealCode(p.email)}
                            aria-label={isCodeVisible ? "Hide code" : "Show code"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-slate-500"
                          >
                            {isCodeVisible ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(p.accessCode, "access code", `mcode:${p.email}`)}
                            aria-label={`Copy access code for ${p.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink-soft"
                          >
                            {copiedKey === `mcode:${p.email}` ? (
                              <Check className="h-3.5 w-3.5 text-google-green" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Copy
                          </button>
                        </div>
                      </div>

                      <div
                        className="mt-3 flex flex-wrap items-center justify-between gap-2"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              p.accessCodeRedeemed
                                ? "bg-[#e6f4ea] text-[#137333]"
                                : "bg-[#fce8e6] text-[#c5221f]"
                            }`}
                          >
                            Code: {p.accessCodeRedeemed ? "Yes" : "No"}
                          </span>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void handleUpdateParticipant(
                                p.email,
                                { cardRedeemed: !p.cardRedeemed },
                                `${p.name}: Card marked ${!p.cardRedeemed ? "redeemed" : "not redeemed"}.`,
                              )
                            }
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              p.cardRedeemed
                                ? "bg-[#e6f4ea] text-[#137333]"
                                : p.signedInCount > 0
                                  ? "bg-[#e8f0fe] text-[#1967d2]"
                                  : "bg-[#f1f3f4] text-muted"
                            }`}
                          >
                            Card: {p.cardRedeemed ? "Redeemed" : p.signedInCount > 0 ? "Signed In" : "Not Claimed"}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDrawerEmail(p.email)}
                          className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-3 text-[11.5px] font-semibold text-[#1a73e8]"
                        >
                          Edit &amp; Details
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            {/* Desktop Participants Table (>= md) */}
            <section className="hidden overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(60,64,67,0.04)] md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[#fafbfc] text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      <th className="w-10 px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label="Select all visible participants"
                          checked={allVisibleSelected}
                          onChange={toggleSelectVisible}
                          className="h-4 w-4 rounded border-[#dadce0] accent-[#1a73e8]"
                        />
                      </th>
                      <th className="w-12 px-2 py-3.5">#</th>
                      <th className="px-3 py-3.5">Participant</th>
                      <th className="px-3 py-3.5">Milestone &amp; Badges</th>
                      <th className="px-3 py-3.5">Access Code</th>
                      <th className="px-3 py-3.5">Code Redeemed</th>
                      <th className="px-3 py-3.5">Card Status</th>
                      <th className="px-3 py-3.5">Profiles</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/80 text-[13px]">
                    {filteredParticipants.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-6 py-14 text-center">
                          <p className="text-[14px] font-semibold text-ink">No matching participants</p>
                          <p className="mt-1 text-[12.5px] text-muted">
                            Try adjusting your search query or filters.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredParticipants.map((p) => {
                        const isGold = p.milestone === 1;
                        const isCodeVisible = showAllCodes || revealedEmails.has(p.email);
                        const isEditingInline = inlineEditEmail === p.email;
                        const safeSkillsUrl = safeExternalUrl(p.skillsProfileUrl);
                        const safeDevUrl = safeExternalUrl(p.developerProfileUrl);
                        const hasGear =
                          p.gearDigitalBadges &&
                          p.gearDigitalBadges !== "Not applicable" &&
                          p.gearDigitalBadges !== "No Badge";

                        return (
                          <tr
                            key={p.email}
                            onClick={() => setDrawerEmail(p.email)}
                            className={`cursor-pointer transition hover:bg-[#f8faff] ${
                              selectedEmails.has(p.email) ? "bg-[#f5f9ff]" : ""
                            }`}
                          >
                            <td
                              className="px-4 py-3.5 align-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select ${p.name}`}
                                checked={selectedEmails.has(p.email)}
                                onChange={() => toggleRowSelection(p.email)}
                                className="mt-1 h-4 w-4 rounded border-[#dadce0] accent-[#1a73e8]"
                              />
                            </td>

                            <td className="px-2 py-3.5 align-top font-mono text-[11.5px] tabular-nums text-slate-400">
                              {p.id}
                            </td>

                            {/* Name & Email */}
                            <td className="max-w-[260px] px-3 py-3.5 align-top">
                              {isEditingInline ? (
                                <form
                                  onClick={(event) => event.stopPropagation()}
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    void saveInlineName(p);
                                  }}
                                  className="flex items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    autoFocus
                                    maxLength={MAX_DISPLAY_NAME_LENGTH}
                                    value={inlineNameDraft}
                                    onChange={(event) => setInlineNameDraft(event.target.value)}
                                    onKeyDown={(event) => {
                                      if (event.key === "Escape") {
                                        event.preventDefault();
                                        setInlineEditEmail(null);
                                      }
                                    }}
                                    className="h-8 w-full min-w-[140px] rounded-lg border border-google-blue bg-white px-2.5 text-[13px] font-semibold text-ink outline-none"
                                  />
                                  <button
                                    type="submit"
                                    aria-label="Save name"
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1a73e8] text-white"
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInlineEditEmail(null)}
                                    aria-label="Cancel name edit"
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-muted"
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </form>
                              ) : (
                                <div className="flex items-start gap-1.5">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="truncate font-semibold text-ink">{p.name}</span>
                                      {p.isNameEdited ? (
                                        <span className="rounded bg-[#e8f0fe] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#1967d2]">
                                          Edited
                                        </span>
                                      ) : null}
                                    </div>
                                    {p.isNameEdited ? (
                                      <p className="truncate text-[11px] text-slate-400">
                                        CSV: {p.originalName}
                                      </p>
                                    ) : null}
                                    <div
                                      className="mt-0.5 flex items-center gap-1 text-[12px] text-muted"
                                      onClick={(event) => event.stopPropagation()}
                                    >
                                      <span className="truncate">{p.email}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleCopy(p.email, "email", `email:${p.email}`)
                                        }
                                        aria-label={`Copy email for ${p.name}`}
                                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-[#eef4ff] hover:text-[#1a73e8]"
                                      >
                                        {copiedKey === `email:${p.email}` ? (
                                          <Check className="h-3 w-3 text-google-green" aria-hidden="true" />
                                        ) : (
                                          <Copy className="h-3 w-3" aria-hidden="true" />
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Milestone & Badges */}
                            <td className="px-3 py-3.5 align-top">
                              <div className="flex flex-col items-start gap-1">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    isGold
                                      ? "bg-[#fdf6e2] text-[#9a6f12]"
                                      : "bg-[#eef4ff] text-[#1a5dc8]"
                                  }`}
                                >
                                  {isGold ? (
                                    <Medal className="h-3 w-3" aria-hidden="true" />
                                  ) : (
                                    <Gem className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  {isGold ? "Gold (M1)" : "Diamond (M2)"}
                                </span>
                                <span className="text-[11.5px] text-muted">
                                  {p.skillBadges} skill badges
                                </span>
                                {hasGear ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#fef7e0] px-1.5 py-0.5 text-[10px] font-semibold text-[#9a6700]">
                                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                                    {p.gearDigitalBadges}
                                  </span>
                                ) : null}
                              </div>
                            </td>

                            {/* Access Code */}
                            <td
                              className="px-3 py-3.5 align-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-[#f8f9fa] px-2.5 py-1.5">
                                <code className="max-w-[200px] truncate font-mono text-[11.5px] text-ink">
                                  {isCodeVisible ? p.accessCode : maskAccessCode(p.accessCode)}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => toggleRevealCode(p.email)}
                                  aria-label={isCodeVisible ? "Hide code" : "Show code"}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-ink"
                                >
                                  {isCodeVisible ? (
                                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopy(p.accessCode, "access code", `code:${p.email}`)
                                  }
                                  aria-label={`Copy access code for ${p.name}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-[#1a73e8]"
                                >
                                  {copiedKey === `code:${p.email}` ? (
                                    <Check className="h-3.5 w-3.5 text-google-green" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                            </td>

                            {/* Access Code Redemption Status */}
                            <td
                              className="px-3 py-3.5 align-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <button
                                type="button"
                                disabled={isSaving}
                                title="Click to toggle access code redemption status"
                                onClick={() =>
                                  void handleUpdateParticipant(
                                    p.email,
                                    { accessCodeRedeemed: !p.accessCodeRedeemed },
                                    `${p.name}: Access code marked ${!p.accessCodeRedeemed ? "Yes" : "No"}.`,
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                  p.accessCodeRedeemed
                                    ? "bg-[#e6f4ea] text-[#137333] hover:bg-[#d7efdf]"
                                    : "bg-[#fce8e6] text-[#c5221f] hover:bg-[#f9d7d4]"
                                }`}
                              >
                                {p.accessCodeRedeemed ? "Yes" : "No"}
                                {p.isCodeStatusOverridden ? "*" : ""}
                              </button>
                            </td>

                            {/* Card Redemption Status */}
                            <td
                              className="px-3 py-3.5 align-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <button
                                type="button"
                                disabled={isSaving}
                                title="Click to toggle card redeemed status"
                                onClick={() =>
                                  void handleUpdateParticipant(
                                    p.email,
                                    { cardRedeemed: !p.cardRedeemed },
                                    `${p.name}: Card marked ${!p.cardRedeemed ? "redeemed" : "not redeemed"}.`,
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                  p.cardRedeemed
                                    ? "bg-[#e6f4ea] text-[#137333] hover:bg-[#d7efdf]"
                                    : p.signedInCount > 0
                                      ? "bg-[#e8f0fe] text-[#1967d2] hover:bg-[#d2e3fc]"
                                      : "bg-[#f1f3f4] text-muted hover:bg-[#e8eaed]"
                                }`}
                              >
                                {p.cardRedeemed
                                  ? "Redeemed"
                                  : p.signedInCount > 0
                                    ? "Signed In"
                                    : "Not Claimed"}
                              </button>
                              {p.downloadCount > 0 ? (
                                <p className="mt-1 text-[10.5px] text-slate-400">
                                  {p.downloadCount} dl · {formatShortTimestamp(p.lastDownloadedAt)}
                                </p>
                              ) : p.signedInCount > 0 ? (
                                <p className="mt-1 text-[10.5px] text-slate-400">
                                  {p.signedInCount} sign-in · {formatShortTimestamp(p.lastSignedInAt)}
                                </p>
                              ) : null}
                            </td>

                            {/* Profiles */}
                            <td
                              className="px-3 py-3.5 align-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <div className="flex flex-col gap-1 text-[11.5px]">
                                {safeSkillsUrl ? (
                                  <a
                                    href={safeSkillsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-[#1a73e8] hover:underline"
                                  >
                                    Skills Profile
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Skills: N/A</span>
                                )}
                                {safeDevUrl ? (
                                  <a
                                    href={safeDevUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`inline-flex items-center gap-1 font-medium hover:underline ${
                                      p.developerProfileStatus.includes("404")
                                        ? "text-[#c5221f]"
                                        : "text-ink-soft"
                                    }`}
                                  >
                                    Dev Profile
                                    {p.developerProfileStatus.includes("404") ? " (404)" : ""}
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Dev: N/A</span>
                                )}
                              </div>
                            </td>

                            {/* Row Actions */}
                            <td
                              className="px-4 py-3.5 text-right align-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Rename participant"
                                  aria-label={`Edit name for ${p.name}`}
                                  onClick={() => {
                                    setInlineEditEmail(p.email);
                                    setInlineNameDraft(p.name);
                                  }}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-slate-500 transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  title="Copy shareable invite"
                                  aria-label={`Copy shareable invite for ${p.name}`}
                                  onClick={() =>
                                    void handleCopy(
                                      buildInviteMessage(p, portalUrl),
                                      `invite for ${p.name}`,
                                      `invite:${p.email}`,
                                    )
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-slate-500 transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
                                >
                                  {copiedKey === `invite:${p.email}` ? (
                                    <Check className="h-3.5 w-3.5 text-google-green" aria-hidden="true" />
                                  ) : (
                                    <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDrawerEmail(p.email)}
                                  className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink-soft transition hover:border-[#c6dafc] hover:text-[#1a73e8]"
                                >
                                  Details
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>

      <AdminDetailDrawer
        participant={activeParticipant}
        onClose={() => setDrawerEmail(null)}
        onUpdateParticipant={handleUpdateParticipant}
        onCopy={(text, label) => void handleCopy(text, label)}
        isSaving={isSaving}
      />

      <AdminToolsModal
        open={toolsOpen}
        onClose={() => setToolsOpen(false)}
        participants={participants}
        overrides={overrides}
        onCopy={(text, label) => void handleCopy(text, label)}
        onImportOverrides={handleImportOverrides}
        onImportError={(message) => showToast("error", message)}
        onResetAll={handleResetAll}
        isSaving={isSaving}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
