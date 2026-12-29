import type { AdminParticipantRecord } from "@/lib/types";

export function maskAccessCode(code: string): string {
  const parts = code.split("::");
  if (parts.length !== 2) {
    if (code.length <= 8) return "••••••••";
    return `${code.slice(0, 4)}••••${code.slice(-4)}`;
  }
  const [prefix, secret] = parts;
  const tail = secret.length > 5 ? secret.slice(-5) : secret;
  return `${prefix}::••••••${tail}`;
}

export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === "not applicable") return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function safePortalOrigin(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Fall through to empty string.
  }
  return "";
}

export function buildInviteMessage(participant: AdminParticipantRecord, portalUrl: string): string {
  const tier = participant.milestone === 1 ? "Gold (Milestone 1)" : "Diamond (Milestone 2)";
  const safeOrigin = safePortalOrigin(portalUrl);
  return [
    `Hi ${participant.name},`,
    "",
    `Congratulations on completing ${tier} in GDG on Campus Galgotias University · Learn with Communities (${participant.skillBadges} skill badges)!`,
    "",
    ...(safeOrigin ? [`Claim your personalized milestone card here: ${safeOrigin}`] : []),
    `Email: ${participant.email}`,
    `Access Code: ${participant.accessCode}`,
  ].join("\n");
}

const CSV_FORMULA_PREFIX_PATTERN = /^(?:[\t\r]|[=+\-@]|\s+[=+\-@])/;

function neutralizeCsvFormula(str: string): string {
  return CSV_FORMULA_PREFIX_PATTERN.test(str) ? `'${str}` : str;
}

function escapeCsvField(value: string | number | boolean): string {
  const raw =
    typeof value === "number" || typeof value === "boolean"
      ? String(value)
      : neutralizeCsvFormula(String(value ?? ""));

  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replaceAll('"', '""')}"`;
  }
  return raw;
}

export function buildAdminExportCsv(records: AdminParticipantRecord[]): string {
  const headers = [
    "User Name",
    "Original CSV Name",
    "User Email",
    "Google Skills Profile URL",
    "Google Skills Profile Status",
    "Google Developer Profile URL",
    "Google Developer Profile Status",
    "Access Code",
    "Access Code Redemption Status",
    "Milestone Completed",
    "GEAR Digital Badges",
    "Skill Badges Completed Count",
    "Skill Badges Completed Names",
    "Card Redeemed",
    "Card Redeemed At",
    "Sign-In Count",
    "Download Count",
    "Last Custom Card Name",
    "Admin Notes",
  ];

  const lines = records.map((row) =>
    [
      row.name,
      row.originalName,
      row.email,
      row.skillsProfileUrl,
      row.skillsProfileStatus,
      row.developerProfileUrl,
      row.developerProfileStatus,
      row.accessCode,
      row.accessCodeRedeemed ? "Yes" : "No",
      row.milestoneLabel,
      row.gearDigitalBadges,
      row.skillBadges,
      row.skillBadgeNames.join(", "),
      row.cardRedeemed ? "Yes" : "No",
      row.cardRedeemedAt ?? "",
      row.signedInCount,
      row.downloadCount,
      row.lastCustomCardName ?? "",
      row.notes,
    ]
      .map(escapeCsvField)
      .join(","),
  );

  return [headers.map(escapeCsvField).join(","), ...lines].join("\r\n");
}

export function formatShortTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
