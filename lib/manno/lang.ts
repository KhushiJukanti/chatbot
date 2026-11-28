// Reply-language detection. Script decides Telugu and Hindi; Roman text is Hinglish if it uses
// common Hindi words, else English. Falls back to the language chosen in the header.
import type { Lang } from "@/lib/validation/auth";

const TELUGU = /[ఀ-౿]/g;
const DEVANAGARI = /[ऀ-ॿ]/g;
const LATIN = /[A-Za-z]/g;

const HINGLISH_WORDS = [
  "hai", "hain", "tha", "thi", "kal", "aaj", "parso", "raat", "subah", "shaam", "baje", "baar", "kiya", "kiye",
  "kar", "karta", "karti", "karna", "soya", "soyi", "utha", "uthi", "khaya", "khana", "roya", "royi", "nahi",
  "bahut", "kya", "kaise", "mera", "meri", "uska", "usne", "wo", "woh", "bas", "diya", "gaya", "gayi", "abhi",
  "bolna", "band", "chhod", "bachcha", "beta", "beti", "kuch", "koi", "aur", "bhi", "dopahar",
];

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

export function detectLang(text: string, fallback: Lang): Lang {
  const te = count(text, TELUGU);
  const hi = count(text, DEVANAGARI);
  const latin = count(text, LATIN);
  if (te > 0 && te >= hi) return "te";
  if (hi > 0) return "hi";
  if (latin === 0) return fallback;
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hits = words.filter((w) => HINGLISH_WORDS.includes(w)).length;
  if (hits >= 2 || (hits >= 1 && hits / Math.max(words.length, 1) >= 0.15)) return "hinglish";
  if (hits >= 1 && fallback === "hinglish") return "hinglish";
  return "en";
}

/** True if a reply is written in the expected script (numbers, names and punctuation are ignored). */
export function isInScript(text: string, lang: Lang): boolean {
  const te = count(text, TELUGU);
  const hi = count(text, DEVANAGARI);
  const latin = count(text, LATIN);
  switch (lang) {
    case "te":
      return te > 0 && te >= latin && hi === 0;
    case "hi":
      return hi > 0 && hi >= latin && te === 0;
    default:
      return te === 0 && hi === 0 && latin > 0;
  }
}
