"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { translator } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import { Button, Input } from "@/components/ui";

export function SearchBar({
  lang,
  initialArea,
  keep,
}: {
  lang: Lang;
  initialArea: string;
  keep: Record<string, string | undefined>;
}) {
  const t = translator(lang);
  const router = useRouter();
  const [area, setArea] = useState(initialArea);
  const [message, setMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const go = (place: Record<string, string>) => {
    const qs = new URLSearchParams(
      Object.entries({ ...keep, ...place }).filter((e): e is [string, string] => Boolean(e[1])),
    );
    router.push(`/sessions?${qs}`);
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    go(area.trim() ? { area: area.trim() } : {});
  }

  function onUseLocation() {
    setMessage(null);
    if (!("geolocation" in navigator)) {
      setMessage(t("settings.locationDenied"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        go({ lat: pos.coords.latitude.toFixed(3), lng: pos.coords.longitude.toFixed(3) });
      },
      () => {
        setLocating(false);
        setMessage(t("settings.locationDenied"));
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-2" role="search">
      <label htmlFor="area" className="sr-only">
        {t("sessions.areaLabel")}
      </label>
      <Input
        id="area"
        value={area}
        onChange={(e) => setArea(e.target.value)}
        placeholder={t("settings.areaPlaceholder")}
        className="min-w-0 flex-1 basis-56"
        maxLength={120}
      />
      <Button type="submit">{t("sessions.search")}</Button>
      <Button type="button" variant="secondary" onClick={onUseLocation} disabled={locating}>
        {locating ? "…" : t("settings.useLocation")}
      </Button>
      {message ? <p className="w-full text-sm font-semibold text-warm-ink">{message}</p> : null}
    </form>
  );
}
