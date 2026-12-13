export const MAX_DISPLAY_NAME_LENGTH = 40;

/** Collapse whitespace so the card never receives accidental line breaks. */
export function normalizeDisplayName(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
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
