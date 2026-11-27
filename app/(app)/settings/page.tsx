import { redirect } from "next/navigation";
import { currentParent } from "@/lib/auth";
import { SettingsForm } from "@/components/app/SettingsForm";

export default async function SettingsPage() {
  const parent = await currentParent();
  if (!parent) redirect("/login");
  return (
    <SettingsForm
      initial={{ lang: parent.preferredLang, area: parent.area ?? "", lat: parent.lat, lng: parent.lng }}
      email={parent.email}
    />
  );
}
