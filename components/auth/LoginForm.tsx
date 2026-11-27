"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Lang } from "@/lib/validation/auth";
import { Alert, Button, Card, Input, Label } from "@/components/ui";
import { Brand, LanguageSelect, PasswordInput, useLang } from "./shared";

export function LoginForm({ initialLang, next }: { initialLang: Lang; next: string }) {
  const router = useRouter();
  const { lang, setLang, t } = useLang(initialLang);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      // One generic message for any wrong email or password; never say which one.
      setError(
        res.status === 429
          ? t("auth.error.rateLimited")
          : res.status === 401 || res.status === 422
            ? t("auth.error.invalidCredentials")
            : t("auth.error.generic"),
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
      <h1 className="text-2xl font-extrabold">{t("auth.login.title")}</h1>
      <p className="mt-1 mb-6 text-muted">{t("auth.login.subtitle")}</p>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? <Alert>{error}</Alert> : null}
        <div>
          <Label htmlFor="email">{t("auth.field.email")}</Label>
          <Input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="password">{t("auth.field.password")}</Label>
          <PasswordInput id="password" lang={lang} value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "…" : t("auth.login.submit")}
        </Button>
        <LanguageSelect id="language" lang={lang} onChange={setLang} />
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.login.noAccount")}{" "}
        <Link href="/signup" className="font-bold text-teal underline-offset-2 hover:underline">
          {t("auth.login.signupLink")}
        </Link>
      </p>
    </Card>
  );
}
