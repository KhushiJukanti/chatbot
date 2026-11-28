/** Normalises a behaviour name for matching: "Hand-flapping" ≈ "hand flapping" ≈ "Hand flappings". */
export function behaviourKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^a-z0-9ऀ-ॿఀ-౿]+/g, " ")
    .trim()
    .replace(/(?<=[a-z]{3})(es|s)$/, "");
}
