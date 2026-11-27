import { getUiLang } from "@/lib/i18n/server";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/safe-redirect";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <LoginForm initialLang={await getUiLang()} next={safeNextPath(next)} />;
}
