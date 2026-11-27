import { cookies } from "next/headers";
import { currentParent } from "@/lib/auth";
import { LANG_COOKIE, isLang } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";

/** UI language: the parent's saved preference, else the pre-login language cookie, else English. */
export async function getUiLang(): Promise<Lang> {
  const parent = await currentParent().catch(() => null);
  if (parent) return parent.preferredLang;
  const fromCookie = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(fromCookie) ? fromCookie : "en";
}
