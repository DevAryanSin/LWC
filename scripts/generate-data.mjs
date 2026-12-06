import fs from "node:fs";
import path from "node:path";

const csvPath = path.join(process.cwd(), "Learn with communities - FinalFinalReport.csv");
const outPath = path.join(process.cwd(), "data", "participants.ts");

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
const codeIndex = column("Access Code");
const milestoneIndex = column("Milestone Completed");
const badgesIndex = column("Skill Badges Completed Count");

const participants = rows
  .filter((row) => row.some((value) => value.trim() !== ""))
  .map((row) => {
    const name = row[nameIndex].trim();
    const email = row[emailIndex].trim().toLowerCase();
    const accessCode = row[codeIndex].trim();
    const milestoneRaw = row[milestoneIndex].trim().toLowerCase();
    const skillBadges = Number.parseInt(row[badgesIndex].trim(), 10);

    const milestone = milestoneRaw === "milestone 1" ? 1 : milestoneRaw === "milestone 2" ? 2 : null;

    if (!name || !email || !accessCode || !milestone || Number.isNaN(skillBadges)) {
      throw new Error(`Invalid participant row: ${JSON.stringify(row.slice(0, 11))}`);
    }

    return { name, email, accessCode, milestone, skillBadges };
  });

const seen = new Set();
for (const participant of participants) {
  const key = `${participant.email}::${participant.accessCode}`;
  if (seen.has(key)) {
    throw new Error(`Duplicate credentials for ${participant.email}`);
  }
  seen.add(key);
}

const records = participants
  .map(
    (participant) => `  {
    name: ${JSON.stringify(participant.name)},
    email: ${JSON.stringify(participant.email)},
    accessCode: ${JSON.stringify(participant.accessCode)},
    milestone: ${participant.milestone},
    skillBadges: ${participant.skillBadges},
  },`,
  )
  .join("\n");

const file = `import type { Participant } from "@/lib/types";

/**
 * Registrations exported from
 * "Learn with communities - FinalFinalReport.csv".
 *
 * This data is intentionally bundled with the client for this MVP. Do not add
 * real credentials to a public build without moving verification server-side.
 */
export const participants: Participant[] = [
${records}
];

export function findParticipant(email: string, accessCode: string): Participant | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = accessCode.trim();

  return participants.find(
    (participant) =>
      participant.email === normalizedEmail && participant.accessCode === normalizedCode,
  );
}
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, file, "utf8");

const goldCount = participants.filter((participant) => participant.milestone === 1).length;
const diamondCount = participants.length - goldCount;
console.log(
  `Wrote ${participants.length} participants (${goldCount} Gold, ${diamondCount} Diamond) to ${path.relative(process.cwd(), outPath)}`,
);
