export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-start justify-center px-4 py-10 md:items-center">
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
