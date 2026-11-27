import en from "./en.json";
import hi from "./hi.json";
import hinglish from "./hinglish.json";
import te from "./te.json";
import type { Lang } from "@/lib/validation/auth";

export type MessageKey = Exclude<keyof typeof en, "_meta">;
type Dict = Record<MessageKey, string>;

export const dictionaries: Record<Lang, Dict> = { en, hi, hinglish, te } as Record<Lang, Dict>;

export const LANG_COOKIE = "sethu_lang";

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "hi" || v === "hinglish" || v === "te";
}

/** HTML lang attribute per UI language. */
export const htmlLang: Record<Lang, string> = { en: "en", hi: "hi", hinglish: "hi-Latn", te: "te" };

/** Look up a UI string; falls back to English if a translation is missing. */
export function t(lang: Lang, key: MessageKey): string {
  return dictionaries[lang][key] ?? dictionaries.en[key];
}

export function translator(lang: Lang) {
  return (key: MessageKey) => t(lang, key);
}

/** Look up a UI string and fill `{placeholders}`. */
export function tf(lang: Lang, key: MessageKey, vars: Record<string, string | number>): string {
  return t(lang, key).replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

/** Locale for Intl date formatting per UI language. */
export const dateLocale: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", hinglish: "en-IN", te: "te-IN" };
