// Small shared UI primitives. Every interactive control is at least 44px tall.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-teal text-white hover:bg-teal-dark disabled:opacity-60",
  secondary: "bg-white text-ink border border-line hover:border-teal hover:text-teal disabled:opacity-60",
  danger: "bg-warm-ink text-white hover:opacity-90 disabled:opacity-60",
  ghost: "text-teal hover:bg-teal-soft",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-bold transition-colors disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-card p-6 shadow-sm ${className}`}>{children}</section>;
}

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-bold text-ink">
      {children}
    </label>
  );
}

const fieldClass =
  "block min-h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base text-ink placeholder:text-muted/70 focus:border-teal focus:outline-none aria-[invalid=true]:border-warm-ink";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClass} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldClass} ${props.className ?? ""}`} />;
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-sm font-semibold text-warm-ink">
      {children}
    </p>
  );
}

export function Alert({ children, tone = "warm" }: { children: ReactNode; tone?: "warm" | "teal" }) {
  const cls = tone === "warm" ? "bg-warm text-warm-ink" : "bg-teal-soft text-teal-dark";
  return (
    <div role="alert" className={`rounded-xl px-4 py-3 text-sm font-semibold ${cls}`}>
      {children}
    </div>
  );
}

export function DemoBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-bold text-muted">
      {label}
    </span>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-extrabold text-ink md:text-3xl">{title}</h1>
      {subtitle ? <p className="mt-1 text-muted">{subtitle}</p> : null}
    </header>
  );
}
