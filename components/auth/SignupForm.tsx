"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Lang } from "@/lib/validation/auth";
import { Alert, Button, Card, FieldError, Input, Label } from "@/components/ui";
import { Brand, LanguageSelect, PasswordInput, readApiError, useLang } from "./shared";

export function SignupForm({ initialLang }: { initialLang: Lang }) {
  const router = useRouter();
  const { lang, setLang, t } = useLang(initialLang);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bad, setBad] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const clientBad = new Set<string>();
    if (password.length < 8) clientBad.add("password");
    if (!consent) clientBad.add("consent");
    if (clientBad.size) {
      setBad(clientBad);
      setError(clientBad.has("password") ? t("auth.error.passwordShort") : t("auth.error.consent"));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, password, language: lang, consent }),
      });
      if (res.status === 201) {
        router.replace("/onboarding/child");
        router.refresh();
        return;
      }
      const { code, fields } = await readApiError(res);
      setBad(fields);
      setError(
        res.status === 409 ? t("auth.error.emailExists") : code === "invalid_input" ? t("auth.error.invalid") : t("auth.error.generic"),
      );
    } catch {
      setError(t("auth.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Brand />
      <h1 className="text-2xl font-extrabold">{t("auth.signup.title")}</h1>
      <p className="mt-1 mb-6 text-muted">{t("auth.signup.subtitle")}</p>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? <Alert>{error}</Alert> : null}
        <LanguageSelect id="language" lang={lang} onChange={setLang} />
        <div>
          <Label htmlFor="name">{t("auth.field.name")}</Label>
          <Input id="name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required aria-invalid={bad.has("name") || undefined} />
        </div>
        <div>
          <Label htmlFor="email">{t("auth.field.email")}</Label>
          <Input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={bad.has("email") || undefined} />
        </div>
        <div>
          <Label htmlFor="password">{t("auth.field.password")}</Label>
          <PasswordInput id="password" lang={lang} value={password} onChange={setPassword} autoComplete="new-password" invalid={bad.has("password")} describedBy="password-hint" />
          <p id="password-hint" className="mt-1.5 text-sm text-muted">{t("auth.field.passwordHint")}</p>
        </div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-paper p-3">
          <input
            type="checkbox"
            name="consent"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 accent-teal"
            aria-invalid={bad.has("consent") || undefined}
            aria-describedby="consent-error"
          />
          <span className="text-sm font-semibold">{t("auth.consent")}</span>
        </label>
        <FieldError id="consent-error">{bad.has("consent") ? t("auth.error.consent") : null}</FieldError>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? t("common.saving") : t("auth.signup.submit")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.signup.haveAccount")}{" "}
        <Link href="/login" className="font-bold text-teal underline-offset-2 hover:underline">
          {t("auth.login.loginLink")}
        </Link>
      </p>
    </Card>
  );
}
