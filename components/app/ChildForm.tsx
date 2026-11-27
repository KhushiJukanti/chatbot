"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DateTime } from "luxon";
import { translator } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import { Alert, Button, Card, Input, Label } from "@/components/ui";
import { Brand, readApiError } from "@/components/auth/shared";

export function ChildForm({ lang }: { lang: Lang }) {
  const t = translator(lang);
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [nickname, setNickname] = useState("");
  const [dob, setDob] = useState("");
  const [bad, setBad] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = DateTime.now().setZone("Asia/Kolkata").toISODate() ?? undefined;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/children", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ firstName, nickname, dob: dob || null }),
      });
      if (res.status === 201) {
        router.replace("/track");
        router.refresh();
        return;
      }
      const { fields } = await readApiError(res);
      setBad(fields);
      setError(res.status === 422 ? t("auth.error.invalid") : t("auth.error.generic"));
    } catch {
      setError(t("auth.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Brand />
      <h1 className="text-2xl font-extrabold">{t("onboarding.title")}</h1>
      <p className="mt-1 mb-6 text-muted">{t("onboarding.subtitle")}</p>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? <Alert>{error}</Alert> : null}
        <div>
          <Label htmlFor="firstName">{t("onboarding.firstName")}</Label>
          <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} required maxLength={40} aria-invalid={bad.has("firstName") || undefined} />
        </div>
        <div>
          <Label htmlFor="nickname">{t("onboarding.nickname")}</Label>
          <Input id="nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={40} />
        </div>
        <div>
          <Label htmlFor="dob">{t("onboarding.dob")}</Label>
          <Input id="dob" type="date" value={dob} max={today} onChange={(e) => setDob(e.target.value)} aria-invalid={bad.has("dob") || undefined} />
        </div>
        <Button type="submit" disabled={busy || !firstName.trim()} className="w-full">
          {busy ? t("common.saving") : t("onboarding.submit")}
        </Button>
      </form>
    </Card>
  );
}
