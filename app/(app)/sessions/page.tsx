import { getUiLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";
import { Placeholder } from "@/components/app/Placeholder";

export default async function Page() {
  const t = translator(await getUiLang());
  return <Placeholder title={t("sessions.title")} subtitle={t("sessions.subtitle")} note={t("common.comingSoon")} />;
}
