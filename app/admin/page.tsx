import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { currentParent } from "@/lib/auth";
import { translator } from "@/lib/i18n";
import { PageHeader } from "@/components/ui";
import { AdminEditor } from "@/components/admin/AdminEditor";

// Directory editor for centres, sessions and approved tips. Admin role only (also enforced by middleware and the API).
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
      <AdminEditor />
    </main>
  );
}
