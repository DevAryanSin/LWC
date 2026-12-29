export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_NOTES_LENGTH = 500;

const CONTROL_AND_BIDI_PATTERN = /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const MULTILINE_CONTROL_AND_BIDI_PATTERN =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/** Strip control and Unicode bidi override characters to prevent spoofing. */
export function stripUnsafeChars(value: string): string {
  return value.replace(CONTROL_AND_BIDI_PATTERN, "");
}

/** Collapse whitespace and strip control/bidi chars so cards stay clean and safe. */
export function normalizeDisplayName(value: string): string {
  return stripUnsafeChars(value.replace(/\s+/g, " ")).trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
}

/** Sanitize multi-line organizer notes while removing control/bidi characters. */
export function sanitizeNotes(value: string, maxLength = MAX_NOTES_LENGTH): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(MULTILINE_CONTROL_AND_BIDI_PATTERN, "")
    .trim()
    .slice(0, maxLength);
}

export function getInitials(name: string): string {
  const parts = normalizeDisplayName(name).split(" ").filter(Boolean);
  if (parts.length === 0) return "G";

  const first = Array.from(parts[0])[0] ?? "";
  const last =
    parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : (Array.from(parts[0])[1] ?? "");

  return `${first}${last}`.toUpperCase();
}

/**
 * The card is a fixed 1076px canvas, so long names step down to stay within two
 * balanced lines inside the 886px-wide name zone.
 */
export function getCardNameFontSize(name: string): number {
  const length = Array.from(normalizeDisplayName(name)).length;

  if (length <= 14) return 82;
  if (length <= 18) return 74;
  if (length <= 24) return 64;
  if (length <= 30) return 56;
  if (length <= 36) return 50;
  return 46;
}
