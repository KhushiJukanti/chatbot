import { getUiLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";
import { Card, PageHeader } from "@/components/ui";

// Phase 1: landing page after sign-up. The weekly grid, Quick add and badges arrive in Phase 2.
export default async function TrackPage() {
  const t = translator(await getUiLang());
  return (
    <>
      <PageHeader title={t("track.title")} />
      <Card className="text-center">
        <h2 className="text-xl font-extrabold">{t("track.empty")}</h2>
        <p className="mx-auto mt-2 max-w-md text-muted">{t("track.emptyHint")}</p>
        <p className="mt-4 text-sm text-muted">{t("common.comingSoon")}</p>
      </Card>
    </>
  );
}
