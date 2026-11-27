"use client";

import { useState } from "react";
import { LANG_COOKIE, translator } from "@/lib/i18n";
import { LANGS, type Lang } from "@/lib/validation/auth";
import { Input, Label, Select } from "@/components/ui";

export function useLang(initial: Lang) {
  const [lang, setLangState] = useState<Lang>(initial);
  function setLang(next: Lang) {
    setLangState(next);
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next === "hinglish" ? "hi-Latn" : next;
  }
  return { lang, setLang, t: translator(lang) };
}

export function LanguageSelect({
  id,
  lang,
  onChange,
  name,
}: {
  id: string;
  lang: Lang;
  onChange: (l: Lang) => void;
  name?: string;
}) {
  const t = translator(lang);
  return (
    <div>
      <Label htmlFor={id}>{t("lang.label")}</Label>
      <Select id={id} name={name} value={lang} onChange={(e) => onChange(e.target.value as Lang)}>
        {LANGS.map((l) => (
          <option key={l} value={l}>
            {t(`lang.${l}`)}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function PasswordInput({
  id,
  lang,
  value,
  onChange,
  autoComplete,
  invalid,
  describedBy,
}: {
  id: string;
  lang: Lang;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const t = translator(lang);
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        name="password"
        type={shown ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="pr-24"
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-pressed={shown}
        aria-controls={id}
        className="absolute inset-y-0 right-1 my-auto min-h-11 rounded-lg px-3 text-sm font-bold text-teal hover:bg-teal-soft"
      >
        {shown ? t("auth.field.hide") : t("auth.field.show")}
      </button>
    </div>
  );
}

export function Brand() {
  return (
    <div className="mb-6 flex items-center gap-2.5">
      <span aria-hidden className="grid h-10 w-10 place-items-center rounded-xl bg-teal text-lg font-extrabold text-white">
        S
      </span>
      <span className="text-2xl font-extrabold tracking-tight text-ink">Sethu</span>
    </div>
  );
}

/** Reads `{ error: { code, details } }` from an API response. */
export async function readApiError(res: Response): Promise<{ code: string; fields: Set<string> }> {
  try {
    const body = (await res.json()) as { error?: { code?: string; details?: { path: string }[] } };
    return {
      code: body.error?.code ?? "server_error",
      fields: new Set((body.error?.details ?? []).map((d) => d.path)),
    };
  } catch {
    return { code: "server_error", fields: new Set() };
  }
}
