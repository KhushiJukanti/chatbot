import { getUiLang } from "@/lib/i18n/server";
import { SignupForm } from "@/components/auth/SignupForm";

export default async function SignupPage() {
  return <SignupForm initialLang={await getUiLang()} />;
}
