/** Only allow same-site relative paths after login (prevents open redirects like "//evil.com"). */
export function safeNextPath(next: string | undefined | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/track";
  if (next.startsWith("/login") || next.startsWith("/signup") || next.startsWith("/api/")) return "/track";
  return next;
}
