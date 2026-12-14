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

export function buildInviteMessage(participant: AdminParticipantRecord, portalUrl: string): string {
  const tier = participant.milestone === 1 ? "Gold (Milestone 1)" : "Diamond (Milestone 2)";
  return [
    `Hi ${participant.name},`,
    "",
    `Congratulations on completing ${tier} in GDG on Campus Galgotias University · Learn with Communities (${participant.skillBadges} skill badges)!`,
    "",
    `Claim your personalized milestone card here: ${portalUrl}`,
    `Email: ${participant.email}`,
    `Access Code: ${participant.accessCode}`,
  ].join("\n");
}

function escapeCsvField(value: string | number | boolean): string {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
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
