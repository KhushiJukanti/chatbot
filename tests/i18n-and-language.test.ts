import { describe, expect, it } from "vitest";
import { dictionaries, t } from "@/lib/i18n";
import { LANGS } from "@/lib/validation/auth";
import { safeNextPath } from "@/lib/safe-redirect";
import { clearFailures, isLimited, LOGIN_WINDOW_MS, recordFailure } from "@/lib/auth/rate-limit";

describe("i18n", () => {
  const enKeys = Object.keys(dictionaries.en).sort();

  it.each(LANGS)("%s has exactly the English keys and no empty strings", (lang) => {
    expect(Object.keys(dictionaries[lang]).sort()).toEqual(enKeys);
    for (const [k, v] of Object.entries(dictionaries[lang])) expect(v.trim(), `${lang}.${k}`).not.toBe("");
  });

  it("Telugu strings use Telugu script and Hindi strings use Devanagari", () => {
    expect(t("te", "nav.track")).toMatch(/[ఀ-౿]/);
    expect(t("hi", "nav.track")).toMatch(/[ऀ-ॿ]/);
    expect(t("hinglish", "auth.consent")).toMatch(/^[\x20-\x7E]+$/); // Roman script only
  });

  it("uses the exact consent and login error copy from the spec", () => {
    expect(t("en", "auth.consent")).toBe("Sethu keeps my child's logs private to me. I can delete them any time.");
    expect(t("en", "auth.error.invalidCredentials")).toBe("Email or password is incorrect");
  });
});

describe("safeNextPath", () => {
  it.each([
    [undefined, "/track"],
    ["/sessions?type=behaviour", "/sessions?type=behaviour"],
    ["//evil.example", "/track"],
    ["/\\evil.example", "/track"],
    ["https://evil.example", "/track"],
    ["/login", "/track"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("rate limit window", () => {
  it("forgets failures after 15 minutes", () => {
    const key = "x@example.com|1.2.3.4";
    clearFailures(key);
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) recordFailure(key, t0);
    expect(isLimited(key, t0 + 1)).toBe(true);
    expect(isLimited(key, t0 + LOGIN_WINDOW_MS + 1)).toBe(false);
  });
});
