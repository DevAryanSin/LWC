import fs from "node:fs";
import path from "node:path";

const csvPath = path.join(process.cwd(), "Learn with communities - FinalFinalReport.csv");
const fullReportOutPath = path.join(process.cwd(), "data", "full-report.ts");

function sanitizeControlChars(value) {
  return value.replace(/[\u0000-\u001F\u007F-\u009F\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, "");
}

function assertSafeProfileUrl(raw, fieldName) {
  if (!raw || raw.toLowerCase() === "not applicable") {
    return raw;
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid URL in ${fieldName}: ${raw}`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`Unsafe URL protocol in ${fieldName}: ${parsed.protocol}`);
  }
  return parsed.toString();
}

function parseCsv(source) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

const source = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
const [header, ...rows] = parseCsv(source);

const column = (name) => {
  const index = header.findIndex((value) => value.trim() === name);
  if (index === -1) throw new Error(`Missing CSV column: ${name}`);
  return index;
};

const nameIndex = column("User Name");
const emailIndex = column("User Email");
const skillsUrlIndex = column("Google Skills Profile URL");
const skillsStatusIndex = column("Google Skills Profile Status");
const devUrlIndex = column("Google Developer Profile URL");
const devStatusIndex = column("Google Developer Profile Status");
const codeIndex = column("Access Code");
const redemptionIndex = column("Access Code Redemption Status");
const milestoneIndex = column("Milestone Completed");
const gearIndex = column("GEAR Digital Badges");
const badgesIndex = column("Skill Badges Completed Count");
const badgeNamesIndex = column("Skill Badges Completed Names");

const participants = rows
  .filter((row) => row.some((value) => value.trim() !== ""))
  .map((row, index) => {
    const name = sanitizeControlChars(row[nameIndex].trim());
    const email = sanitizeControlChars(row[emailIndex].trim().toLowerCase());
    const skillsProfileUrl = assertSafeProfileUrl(row[skillsUrlIndex].trim(), "Google Skills Profile URL");
    const skillsProfileStatus = sanitizeControlChars(row[skillsStatusIndex].trim());
    const developerProfileUrl = assertSafeProfileUrl(row[devUrlIndex].trim(), "Google Developer Profile URL");
    const developerProfileStatus = sanitizeControlChars(row[devStatusIndex].trim());
    const accessCode = sanitizeControlChars(row[codeIndex].trim());
    const accessCodeRedemptionStatus = sanitizeControlChars(row[redemptionIndex].trim());
    const accessCodeRedeemed = accessCodeRedemptionStatus.toLowerCase() === "yes";
    const milestoneLabel = sanitizeControlChars(row[milestoneIndex].trim());
    const milestoneRaw = milestoneLabel.toLowerCase();
    const gearDigitalBadges = sanitizeControlChars(row[gearIndex].trim());
    const skillBadges = Number.parseInt(row[badgesIndex].trim(), 10);
    const COMMA_BADGE = "Store, Process, and Manage Data on Google Cloud - Console";
    const COMMA_TOKEN = "Store__COMMA__ Process__COMMA__ and Manage Data on Google Cloud - Console";
    const skillBadgeNames = row[badgeNamesIndex]
      .replaceAll(COMMA_BADGE, COMMA_TOKEN)
      .split(",")
      .map((item) => sanitizeControlChars(item.trim().replaceAll("__COMMA__", ",")))
      .filter(Boolean);

    const milestone = milestoneRaw === "milestone 1" ? 1 : milestoneRaw === "milestone 2" ? 2 : null;

    if (!name || !email || !accessCode || !milestone || Number.isNaN(skillBadges)) {
      throw new Error(`Invalid participant row: ${JSON.stringify(row.slice(0, 11))}`);
    }

    return {
      id: index + 1,
      name,
      originalName: name,
      email,
      skillsProfileUrl,
      skillsProfileStatus,
      developerProfileUrl,
      developerProfileStatus,
      accessCode,
      accessCodeRedeemed,
      accessCodeRedemptionStatus,
      milestone,
      milestoneLabel,
      gearDigitalBadges,
      skillBadges,
      skillBadgeNames,
    };
  });

const seen = new Set();
for (const participant of participants) {
  const key = `${participant.email}::${participant.accessCode}`;
  if (seen.has(key)) {
    throw new Error(`Duplicate credentials for ${participant.email}`);
  }
  seen.add(key);
}

const fullReportRecords = participants
  .map(
    (participant) => `  {
    id: ${participant.id},
    name: ${JSON.stringify(participant.name)},
    originalName: ${JSON.stringify(participant.originalName)},
    email: ${JSON.stringify(participant.email)},
    skillsProfileUrl: ${JSON.stringify(participant.skillsProfileUrl)},
    skillsProfileStatus: ${JSON.stringify(participant.skillsProfileStatus)},
    developerProfileUrl: ${JSON.stringify(participant.developerProfileUrl)},
    developerProfileStatus: ${JSON.stringify(participant.developerProfileStatus)},
    accessCode: ${JSON.stringify(participant.accessCode)},
    accessCodeRedeemed: ${participant.accessCodeRedeemed},
    accessCodeRedemptionStatus: ${JSON.stringify(participant.accessCodeRedemptionStatus)},
    milestone: ${participant.milestone},
    milestoneLabel: ${JSON.stringify(participant.milestoneLabel)},
    gearDigitalBadges: ${JSON.stringify(participant.gearDigitalBadges)},
    skillBadges: ${participant.skillBadges},
    skillBadgeNames: ${JSON.stringify(participant.skillBadgeNames)},
  },`,
  )
  .join("\n");

const fullReportFile = `import type { FullReportParticipant } from "@/lib/types";

if (typeof window !== "undefined") {
  throw new Error("data/full-report must only be imported on the server.");
}

/**
 * Full participant report exported from
 * "Learn with communities - FinalFinalReport.csv".
 *
 * Keep this module server-only (import only from API routes / server helpers)
 * so complete report details stay off public client bundles.
 */
export const fullReportParticipants: FullReportParticipant[] = [
${fullReportRecords}
];

export function findFullReportParticipant(email: string): FullReportParticipant | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  return fullReportParticipants.find((participant) => participant.email === normalizedEmail);
}
`;

fs.mkdirSync(path.dirname(fullReportOutPath), { recursive: true });
fs.writeFileSync(fullReportOutPath, fullReportFile, "utf8");

const goldCount = participants.filter((participant) => participant.milestone === 1).length;
const diamondCount = participants.length - goldCount;
console.log(
  `Wrote ${participants.length} participants (${goldCount} Gold, ${diamondCount} Diamond) to ${path.relative(process.cwd(), fullReportOutPath)}`,
);
