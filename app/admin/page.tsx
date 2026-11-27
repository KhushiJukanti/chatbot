import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { currentParent } from "@/lib/auth";
import { translator } from "@/lib/i18n";
import { Card, DemoBadge, PageHeader } from "@/components/ui";

// Phase 1: role-guarded shell. The table editor for centres, sessions and tips arrives in Phase 3.
export default async function AdminPage() {
  const parent = await currentParent();
  if (!parent) redirect("/login");
  if (parent.role !== "admin") notFound();
  const t = translator(parent.preferredLang);
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/track" className="mb-4 inline-flex min-h-11 items-center font-bold text-teal">
        ← Sethu
      </Link>
      <PageHeader title={t("admin.title")} subtitle={t("admin.subtitle")} />
      <Card>
        <DemoBadge label={t("app.demoData")} />
        <p className="mt-3 text-muted">{t("common.comingSoon")}</p>
      </Card>
    </main>
  );
}
