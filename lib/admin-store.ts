import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { constantTimeEqualString } from "@/lib/admin-auth";
import { findFullReportParticipant, fullReportParticipants } from "@/data/full-report";
import { normalizeDisplayName, sanitizeNotes } from "@/lib/names";
import type {
  AdminParticipantRecord,
  AdminStats,
  FullReportParticipant,
  Participant,
  ParticipantOverride,
} from "@/lib/types";

if (typeof window !== "undefined") {
  throw new Error("lib/admin-store must only be imported on the server.");
}

export type StorageMode = "workspace" | "tmp" | "memory";

type OverridesMap = Record<string, ParticipantOverride>;

const WORKSPACE_STORE_PATH = path.join(process.cwd(), "data", "admin-overrides.json");
const TMP_STORE_DIR = path.join(os.tmpdir(), "gdg-lwc-admin-store");
const TMP_STORE_PATH = path.join(TMP_STORE_DIR, "admin-overrides.json");

const MAX_EMAIL_LENGTH = 254;
const MAX_ACCESS_CODE_LENGTH = 256;
const MAX_IMPORT_ENTRIES = 500;
const MAX_COUNTER_VALUE = 1_000_000;
const DUMMY_ACCESS_CODE = "00000000-0000-0000-0000-000000000000";
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;

let memoryStore: OverridesMap | null = null;
let activeStorageMode: StorageMode = "workspace";

function createEmptyStore(): OverridesMap {
  return Object.create(null) as OverridesMap;
}

function cloneStore(source: OverridesMap): OverridesMap {
  const copy = createEmptyStore();
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    copy[key] = source[key];
  }
  return copy;
}

function isSafePathNoSymlink(targetPath: string, expectDirectory: boolean): boolean {
  try {
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink()) return false;
    if (expectDirectory ? !stat.isDirectory() : !stat.isFile()) return false;
    if (typeof process.getuid === "function" && stat.uid !== process.getuid()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function ensureSafeTmpDir(): boolean {
  try {
    if (fs.existsSync(TMP_STORE_DIR)) {
      return isSafePathNoSymlink(TMP_STORE_DIR, true);
    }
    fs.mkdirSync(TMP_STORE_DIR, { recursive: true, mode: 0o700 });
    return isSafePathNoSymlink(TMP_STORE_DIR, true);
  } catch {
    return false;
  }
}

function sanitizeIsoTimestamp(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 40) return undefined;
  if (!ISO_TIMESTAMP_PATTERN.test(value)) return undefined;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return undefined;
  const year = new Date(parsed).getUTCFullYear();
  if (year < 2020 || year > 2100) return undefined;
  return value;
}

function sanitizeCounter(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const floored = Math.floor(value);
  if (floored <= 0) return undefined;
  return Math.min(floored, MAX_COUNTER_VALUE);
}

function sanitizeOverrideEntry(
  base: FullReportParticipant,
  rawOverride: unknown,
): ParticipantOverride | undefined {
  if (!rawOverride || typeof rawOverride !== "object" || Array.isArray(rawOverride)) {
    return undefined;
  }
  const o = rawOverride as Record<string, unknown>;
  const sanitized: ParticipantOverride = {};

  if (Object.hasOwn(o, "name") && typeof o.name === "string") {
    const normalized = normalizeDisplayName(o.name);
    if (normalized && normalized !== base.originalName) {
      sanitized.name = normalized;
    }
  }
  if (
    Object.hasOwn(o, "accessCodeRedeemed") &&
    typeof o.accessCodeRedeemed === "boolean" &&
    o.accessCodeRedeemed !== base.accessCodeRedeemed
  ) {
    sanitized.accessCodeRedeemed = o.accessCodeRedeemed;
  }
  if (Object.hasOwn(o, "cardRedeemed") && o.cardRedeemed === true) {
    sanitized.cardRedeemed = true;
    const redeemedAt = sanitizeIsoTimestamp(o.cardRedeemedAt);
    if (redeemedAt) sanitized.cardRedeemedAt = redeemedAt;
  }

  const signedInCount = sanitizeCounter(o.signedInCount);
  if (signedInCount !== undefined) sanitized.signedInCount = signedInCount;

  const lastSignedInAt = sanitizeIsoTimestamp(o.lastSignedInAt);
  if (lastSignedInAt) sanitized.lastSignedInAt = lastSignedInAt;

  const downloadCount = sanitizeCounter(o.downloadCount);
  if (downloadCount !== undefined) sanitized.downloadCount = downloadCount;

  const lastDownloadedAt = sanitizeIsoTimestamp(o.lastDownloadedAt);
  if (lastDownloadedAt) sanitized.lastDownloadedAt = lastDownloadedAt;

  if (Object.hasOwn(o, "lastCustomCardName") && typeof o.lastCustomCardName === "string") {
    const cleaned = normalizeDisplayName(o.lastCustomCardName);
    if (cleaned) sanitized.lastCustomCardName = cleaned;
  }

  if (Object.hasOwn(o, "notes") && typeof o.notes === "string") {
    const cleanedNotes = sanitizeNotes(o.notes);
    if (cleanedNotes) sanitized.notes = cleanedNotes;
  }

  const updatedAt = sanitizeIsoTimestamp(o.updatedAt);
  if (updatedAt) sanitized.updatedAt = updatedAt;

  return isOverrideEmpty(sanitized) ? undefined : sanitized;
}

function sanitizeOverridesMap(raw: unknown, enforceLimit: boolean): { map: OverridesMap; count: number } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid overrides payload.");
  }

  const entries = Object.entries(raw as Record<string, unknown>);
  if (enforceLimit && entries.length > MAX_IMPORT_ENTRIES) {
    throw new Error(`Overrides backup contains too many entries (max ${MAX_IMPORT_ENTRIES}).`);
  }

  const nextStore = createEmptyStore();
  let count = 0;

  for (const [rawEmail, rawOverride] of entries) {
    if (FORBIDDEN_KEYS.has(rawEmail) || rawEmail.length > MAX_EMAIL_LENGTH) continue;
    const base = findFullReportParticipant(rawEmail);
    if (!base) continue;

    const sanitized = sanitizeOverrideEntry(base, rawOverride);
    if (sanitized) {
      nextStore[base.email] = sanitized;
      count += 1;
    }
  }

  return { map: nextStore, count };
}

function loadStore(): { data: OverridesMap; mode: StorageMode } {
  if (memoryStore) {
    return { data: memoryStore, mode: activeStorageMode };
  }

  const candidates: Array<readonly [string, StorageMode, boolean]> = [
    [WORKSPACE_STORE_PATH, "workspace", false],
    [TMP_STORE_PATH, "tmp", true],
  ];

  for (const [candidatePath, mode, checkParent] of candidates) {
    try {
      if (checkParent && !isSafePathNoSymlink(path.dirname(candidatePath), true)) {
        continue;
      }
      if (!fs.existsSync(candidatePath) || !isSafePathNoSymlink(candidatePath, false)) {
        continue;
      }
      const raw = fs.readFileSync(candidatePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const { map } = sanitizeOverridesMap(parsed, false);
        memoryStore = map;
        activeStorageMode = mode;
        return { data: memoryStore, mode: activeStorageMode };
      }
    } catch {
      // Ignore unreadable or malformed candidate and try next fallback.
    }
  }

  memoryStore = createEmptyStore();
  activeStorageMode = detectWritableMode();
  return { data: memoryStore, mode: activeStorageMode };
}

function detectWritableMode(): StorageMode {
  try {
    fs.accessSync(path.dirname(WORKSPACE_STORE_PATH), fs.constants.W_OK);
    return "workspace";
  } catch {
    if (ensureSafeTmpDir()) {
      try {
        fs.accessSync(TMP_STORE_DIR, fs.constants.W_OK);
        return "tmp";
      } catch {
        return "memory";
      }
    }
    return "memory";
  }
}

function writeFileAtomically(targetPath: string, content: string): void {
  const dir = path.dirname(targetPath);
  if (fs.existsSync(targetPath) && !isSafePathNoSymlink(targetPath, false)) {
    throw new Error("Refusing to overwrite symlink or non-regular store file.");
  }

  const tempPath = path.join(
    dir,
    `.${path.basename(targetPath)}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`,
  );

  try {
    fs.writeFileSync(tempPath, content, { encoding: "utf8", mode: 0o600, flag: "wx" });
    fs.renameSync(tempPath, targetPath);
  } catch (error) {
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    } catch {
      // Best-effort cleanup of temp file.
    }
    throw error;
  }
}

function persistStore(data: OverridesMap): StorageMode {
  memoryStore = data;
  const serialized = JSON.stringify(data, null, 2);

  try {
    fs.mkdirSync(path.dirname(WORKSPACE_STORE_PATH), { recursive: true });
    writeFileAtomically(WORKSPACE_STORE_PATH, serialized);
    activeStorageMode = "workspace";
    return activeStorageMode;
  } catch {
    try {
      if (!ensureSafeTmpDir()) {
        throw new Error("Unsafe temporary store directory.");
      }
      writeFileAtomically(TMP_STORE_PATH, serialized);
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
    const cleanedNotes = sanitizeNotes(patch.notes);
    if (cleanedNotes) {
      next.notes = cleanedNotes;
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
  const nextStore = cloneStore(data);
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
  const nextStore = cloneStore(data);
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
  return persistStore(createEmptyStore());
}

export function importOverrides(incoming: unknown): { importedCount: number; storageMode: StorageMode } {
  const { map: nextStore, count: importedCount } = sanitizeOverridesMap(incoming, true);
  const storageMode = persistStore(nextStore);
  return { importedCount, storageMode };
}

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

  const nextStore = cloneStore(data);
  nextStore[base.email] = {
    ...(existing ?? {}),
    signedInCount: Math.min((existing?.signedInCount ?? 0) + 1, MAX_COUNTER_VALUE),
    lastSignedInAt: nowIso,
    updatedAt: nowIso,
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

  const nextStore = cloneStore(data);
  nextStore[base.email] = {
    ...(existing ?? {}),
    cardRedeemed: true,
    cardRedeemedAt: existing?.cardRedeemedAt ?? nowIso,
    downloadCount: Math.min((existing?.downloadCount ?? 0) + 1, MAX_COUNTER_VALUE),
    lastDownloadedAt: nowIso,
    ...(cleanedName ? { lastCustomCardName: cleanedName } : {}),
    updatedAt: nowIso,
  };
  persistStore(nextStore);
  return true;
}
