// Rule 1: diagnostic words that must never appear in UI strings, approved tips or Manno replies.
// The spec's English words plus common Hindi / Telugu equivalents. TODO: review.
export const BANNED_PATTERNS: RegExp[] = [
  /\babnormal/i,
  /\bsymptom/i,
  /\bdisorder/i,
  /असामान्य/,
  /लक्षण/,
  /विकार/,
  /అసాధారణ/,
  /లక్షణ/,
  /రుగ్మత/,
];

export function findBannedWord(text: string): RegExp | null {
  return BANNED_PATTERNS.find((re) => re.test(text)) ?? null;
}
