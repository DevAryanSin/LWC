import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { constantTimeEqualString } from "@/lib/admin-auth";
import { findFullReportParticipant, fullReportParticipants } from "@/data/full-report";
import { normalizeDisplayName } from "@/lib/names";
import type {
  AdminParticipantRecord,
  AdminStats,
  FullReportParticipant,
  Participant,
  ParticipantOverride,
} from "@/lib/types";

export type StorageMode = "workspace" | "tmp" | "memory";

type OverridesMap = Record<string, ParticipantOverride>;

const WORKSPACE_STORE_PATH = path.join(process.cwd(), "data", "admin-overrides.json");
const TMP_STORE_PATH = path.join(os.tmpdir(), "gdg-lwc-admin-overrides.json");

let memoryStore: OverridesMap | null = null;
let activeStorageMode: StorageMode = "workspace";

function loadStore(): { data: OverridesMap; mode: StorageMode } {
  if (memoryStore) {
    return { data: memoryStore, mode: activeStorageMode };
  }

  for (const [candidatePath, mode] of [
    [WORKSPACE_STORE_PATH, "workspace"],
    [TMP_STORE_PATH, "tmp"],
  ] as const) {
    try {
      if (fs.existsSync(candidatePath)) {
        const raw = fs.readFileSync(candidatePath, "utf8");
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          memoryStore = parsed as OverridesMap;
          activeStorageMode = mode;
          return { data: memoryStore, mode: activeStorageMode };
        }
      }
    } catch {
      // Ignore unreadable candidate and try next fallback.
    }
  }

  memoryStore = {};
  activeStorageMode = detectWritableMode();
  return { data: memoryStore, mode: activeStorageMode };
}

function detectWritableMode(): StorageMode {
  try {
    fs.accessSync(path.dirname(WORKSPACE_STORE_PATH), fs.constants.W_OK);
    return "workspace";
  } catch {
    try {
      fs.accessSync(path.dirname(TMP_STORE_PATH), fs.constants.W_OK);
      return "tmp";
    } catch {
      return "memory";
    }
  }
}

function persistStore(data: OverridesMap): StorageMode {
  memoryStore = data;
  const serialized = JSON.stringify(data, null, 2);

  try {
    fs.mkdirSync(path.dirname(WORKSPACE_STORE_PATH), { recursive: true });
    fs.writeFileSync(WORKSPACE_STORE_PATH, serialized, "utf8");
    activeStorageMode = "workspace";
    return activeStorageMode;
  } catch {
    try {
      fs.writeFileSync(TMP_STORE_PATH, serialized, "utf8");
      activeStorageMode = "tmp";
      return activeStorageMode;
    } catch {
      activeStorageMode = "memory";
      return activeStorageMode;
    }
  }
}

function mergeParticipant(
  base: FullReportParticipant,
  override?: ParticipantOverride,
): AdminParticipantRecord {
  const effectiveName = override?.name ? override.name : base.originalName;
  const isNameEdited = effectiveName !== base.originalName;

  const hasCodeOverride = typeof override?.accessCodeRedeemed === "boolean";
  const accessCodeRedeemed = hasCodeOverride
    ? Boolean(override?.accessCodeRedeemed)
    : base.accessCodeRedeemed;

  const isCodeStatusOverridden =
    hasCodeOverride && accessCodeRedeemed !== base.accessCodeRedeemed;

  return {
    ...base,
    name: effectiveName,
    accessCodeRedeemed,
    accessCodeRedemptionStatus: accessCodeRedeemed ? "Yes" : "No",
    isNameEdited,
    isCodeStatusOverridden,
    cardRedeemed: Boolean(override?.cardRedeemed),
    cardRedeemedAt: override?.cardRedeemedAt ?? null,
    signedInCount: override?.signedInCount ?? 0,
    lastSignedInAt: override?.lastSignedInAt ?? null,
    downloadCount: override?.downloadCount ?? 0,
    lastDownloadedAt: override?.lastDownloadedAt ?? null,
    lastCustomCardName: override?.lastCustomCardName ?? null,
    notes: override?.notes ?? "",
    updatedAt: override?.updatedAt ?? null,
  };
}

export function computeAdminStats(records: AdminParticipantRecord[]): AdminStats {
  let goldCount = 0;
  let diamondCount = 0;
  let accessCodeRedeemedCount = 0;
  let cardRedeemedCount = 0;
  let signedInOnlyCount = 0;
  let gearBadgeCount = 0;
  let developerProfileIssueCount = 0;
  let editedNamesCount = 0;

  for (const record of records) {
    if (record.milestone === 1) goldCount += 1;
    else diamondCount += 1;

    if (record.accessCodeRedeemed) accessCodeRedeemedCount += 1;
    if (record.cardRedeemed) cardRedeemedCount += 1;
    else if (record.signedInCount > 0) signedInOnlyCount += 1;

    if (
      record.gearDigitalBadges &&
      record.gearDigitalBadges !== "Not applicable" &&
      record.gearDigitalBadges !== "No Badge"
    ) {
      gearBadgeCount += 1;
    }

    if (
      record.developerProfileStatus &&
      record.developerProfileStatus !== "All Good" &&
      record.developerProfileStatus !== "Not applicable"
    ) {
      developerProfileIssueCount += 1;
    }

    if (record.isNameEdited) editedNamesCount += 1;
  }

  return {
    total: records.length,
    goldCount,
    diamondCount,
    accessCodeRedeemedCount,
    accessCodeUnredeemedCount: records.length - accessCodeRedeemedCount,
    cardRedeemedCount,
    signedInOnlyCount,
    notClaimedCount: records.length - cardRedeemedCount - signedInOnlyCount,
    gearBadgeCount,
    developerProfileIssueCount,
    editedNamesCount,
  };
}

export function getAdminDashboardData(): {
  participants: AdminParticipantRecord[];
  stats: AdminStats;
  storageMode: StorageMode;
  overrides: OverridesMap;
} {
  const { data, mode } = loadStore();
  const participants = fullReportParticipants.map((base) =>
    mergeParticipant(base, data[base.email]),
  );
  return {
    participants,
    stats: computeAdminStats(participants),
    storageMode: mode,
    overrides: data,
  };
}

export interface AdminParticipantPatch {
  name?: string | null;
  accessCodeRedeemed?: boolean | null;
  cardRedeemed?: boolean;
  notes?: string;
}

function isOverrideEmpty(entry: ParticipantOverride): boolean {
  return (
    entry.name === undefined &&
    entry.accessCodeRedeemed === undefined &&
    !entry.cardRedeemed &&
    !entry.cardRedeemedAt &&
    !entry.signedInCount &&
    !entry.lastSignedInAt &&
    !entry.downloadCount &&
    !entry.lastDownloadedAt &&
    !entry.lastCustomCardName &&
    !entry.notes
  );
}

function applyPatchToEntry(
  base: FullReportParticipant,
  existing: ParticipantOverride | undefined,
  patch: AdminParticipantPatch,
  nowIso: string,
): ParticipantOverride | undefined {
  const next: ParticipantOverride = { ...(existing ?? {}) };

  if (patch.name !== undefined) {
    if (patch.name === null) {
      delete next.name;
    } else {
      const normalized = normalizeDisplayName(patch.name);
      if (!normalized || normalized === base.originalName) {
        delete next.name;
      } else {
        next.name = normalized;
      }
    }
  }

  if (patch.accessCodeRedeemed !== undefined) {
    if (patch.accessCodeRedeemed === null || patch.accessCodeRedeemed === base.accessCodeRedeemed) {
      delete next.accessCodeRedeemed;
    } else {
      next.accessCodeRedeemed = patch.accessCodeRedeemed;
    }
  }

  if (typeof patch.cardRedeemed === "boolean") {
    next.cardRedeemed = patch.cardRedeemed;
    if (patch.cardRedeemed) {
      next.cardRedeemedAt = next.cardRedeemedAt ?? nowIso;
    } else {
      delete next.cardRedeemed;
      delete next.cardRedeemedAt;
    }
  }

  if (patch.notes !== undefined) {
    const trimmedNotes = patch.notes.trim().slice(0, 500);
    if (trimmedNotes) {
      next.notes = trimmedNotes;
    } else {
      delete next.notes;
    }
  }

  if (isOverrideEmpty(next)) {
    return undefined;
  }

  next.updatedAt = nowIso;
  return next;
}

export function updateParticipantOverride(
  email: string,
  patch: AdminParticipantPatch,
): { record: AdminParticipantRecord; storageMode: StorageMode } | null {
  const base = findFullReportParticipant(email);
  if (!base) return null;

  const { data } = loadStore();
  const nextStore: OverridesMap = { ...data };
  const nowIso = new Date().toISOString();

  const updatedEntry = applyPatchToEntry(base, nextStore[base.email], patch, nowIso);
  if (updatedEntry) {
    nextStore[base.email] = updatedEntry;
  } else {
    delete nextStore[base.email];
  }

  const storageMode = persistStore(nextStore);
  return {
    record: mergeParticipant(base, updatedEntry),
    storageMode,
  };
}

export function bulkUpdateParticipants(
  emails: string[],
  patch: AdminParticipantPatch,
): { updatedCount: number; storageMode: StorageMode } {
  const { data } = loadStore();
  const nextStore: OverridesMap = { ...data };
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  for (const rawEmail of emails) {
    const base = findFullReportParticipant(rawEmail);
    if (!base) continue;
    const updatedEntry = applyPatchToEntry(base, nextStore[base.email], patch, nowIso);
    if (updatedEntry) {
      nextStore[base.email] = updatedEntry;
    } else {
      delete nextStore[base.email];
    }
    updatedCount += 1;
  }

  const storageMode = persistStore(nextStore);
  return { updatedCount, storageMode };
}

export function resetAllOverrides(): StorageMode {
  return persistStore({});
}

export function importOverrides(incoming: unknown): { importedCount: number; storageMode: StorageMode } {
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    throw new Error("Invalid overrides payload.");
  }

  const nextStore: OverridesMap = {};
  let importedCount = 0;

  for (const [rawEmail, rawOverride] of Object.entries(incoming as Record<string, unknown>)) {
    const base = findFullReportParticipant(rawEmail);
    if (!base || !rawOverride || typeof rawOverride !== "object" || Array.isArray(rawOverride)) {
      continue;
    }
    const o = rawOverride as Record<string, unknown>;
    const sanitized: ParticipantOverride = {};
    if (typeof o.name === "string") {
      const normalized = normalizeDisplayName(o.name);
      if (normalized && normalized !== base.originalName) {
        sanitized.name = normalized;
      }
    }
    if (typeof o.accessCodeRedeemed === "boolean" && o.accessCodeRedeemed !== base.accessCodeRedeemed) {
      sanitized.accessCodeRedeemed = o.accessCodeRedeemed;
    }
    if (o.cardRedeemed === true) {
      sanitized.cardRedeemed = true;
      if (typeof o.cardRedeemedAt === "string") sanitized.cardRedeemedAt = o.cardRedeemedAt;
    }
    if (typeof o.signedInCount === "number" && o.signedInCount > 0) {
      sanitized.signedInCount = Math.floor(o.signedInCount);
    }
    if (typeof o.lastSignedInAt === "string") sanitized.lastSignedInAt = o.lastSignedInAt;
    if (typeof o.downloadCount === "number" && o.downloadCount > 0) {
      sanitized.downloadCount = Math.floor(o.downloadCount);
    }
    if (typeof o.lastDownloadedAt === "string") sanitized.lastDownloadedAt = o.lastDownloadedAt;
    if (typeof o.lastCustomCardName === "string") {
      sanitized.lastCustomCardName = normalizeDisplayName(o.lastCustomCardName);
    }
    if (typeof o.notes === "string" && o.notes.trim()) {
      sanitized.notes = o.notes.trim().slice(0, 500);
    }
    if (typeof o.updatedAt === "string") sanitized.updatedAt = o.updatedAt;

    if (!isOverrideEmpty(sanitized)) {
      nextStore[base.email] = sanitized;
      importedCount += 1;
    }
  }

  const storageMode = persistStore(nextStore);
  return { importedCount, storageMode };
}

const MAX_EMAIL_LENGTH = 254;
const MAX_ACCESS_CODE_LENGTH = 256;
const DUMMY_ACCESS_CODE = "00000000-0000-0000-0000-000000000000";

export function verifyParticipantCredentials(email: string, accessCode: string): Participant | null {
  if (typeof email !== "string" || typeof accessCode !== "string") {
    return null;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = accessCode.trim();
  if (
    !normalizedEmail ||
    normalizedEmail.length > MAX_EMAIL_LENGTH ||
    !normalizedCode ||
    normalizedCode.length > MAX_ACCESS_CODE_LENGTH
  ) {
    return null;
  }

  const base = findFullReportParticipant(normalizedEmail);
  // Always execute a constant-time comparison even when the email does not exist
  // to avoid timing-based email enumeration.
  const codeMatches = constantTimeEqualString(base ? base.accessCode : DUMMY_ACCESS_CODE, normalizedCode);
  if (!base || !codeMatches) {
    return null;
  }

  const { data } = loadStore();
  const existing = data[base.email];
  const nowIso = new Date().toISOString();

  const nextStore: OverridesMap = {
    ...data,
    [base.email]: {
      ...(existing ?? {}),
      signedInCount: (existing?.signedInCount ?? 0) + 1,
      lastSignedInAt: nowIso,
      updatedAt: nowIso,
    },
  };
  persistStore(nextStore);

  return {
    name: existing?.name || base.originalName,
    email: base.email,
    milestone: base.milestone,
    skillBadges: base.skillBadges,
  };
}

export function recordParticipantCardDownload(
  authenticatedEmail: string,
  displayName?: string,
): boolean {
  const normalizedEmail = authenticatedEmail.trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > MAX_EMAIL_LENGTH) {
    return false;
  }
  const base = findFullReportParticipant(normalizedEmail);
  if (!base) {
    return false;
  }

  const { data } = loadStore();
  const existing = data[base.email];
  const nowIso = new Date().toISOString();
  const cleanedName = displayName ? normalizeDisplayName(displayName) : undefined;

  const nextStore: OverridesMap = {
    ...data,
    [base.email]: {
      ...(existing ?? {}),
      cardRedeemed: true,
      cardRedeemedAt: existing?.cardRedeemedAt ?? nowIso,
      downloadCount: (existing?.downloadCount ?? 0) + 1,
      lastDownloadedAt: nowIso,
      ...(cleanedName ? { lastCustomCardName: cleanedName } : {}),
      updatedAt: nowIso,
    },
  };
  persistStore(nextStore);
  return true;
}
