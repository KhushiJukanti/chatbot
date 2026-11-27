import { redirect } from "next/navigation";
import { currentParent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ChildForm } from "@/components/app/ChildForm";

export default async function AddChildPage() {
  const parent = await currentParent();
  if (!parent) redirect("/login");
  const count = await prisma.child.count({ where: { parentId: parent.id } });
  if (count > 0) redirect("/track");
  return (
    <main className="flex min-h-screen items-start justify-center px-4 py-10 md:items-center">
      <div className="w-full max-w-md">
        <ChildForm lang={parent.preferredLang} />
      </div>
    </main>
  );
}
