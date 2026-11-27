"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
  step?: number;
}

export function NavLinks({ primary, secondary }: { primary: NavItem[]; secondary: NavItem[] }) {
  const pathname = usePathname();
  const item = (n: NavItem) => {
    const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
    return (
      <li key={n.href}>
        <Link
          href={n.href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-bold transition-colors ${
            active ? "bg-teal text-white" : "text-ink hover:bg-teal-soft hover:text-teal-dark"
          }`}
        >
          {n.step ? (
            <span
              aria-hidden
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${
                active ? "bg-white/20 text-white" : "bg-paper text-muted"
              }`}
            >
              {n.step}
            </span>
          ) : null}
          {n.label}
        </Link>
      </li>
    );
  };
  return (
    <>
      <ul className="flex flex-wrap gap-1 md:flex-col">{primary.map(item)}</ul>
      <ul className="mt-2 flex flex-wrap gap-1 border-t border-line pt-2 md:mt-4 md:flex-col md:pt-4">
        {secondary.map(item)}
      </ul>
    </>
  );
}
