"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

type NavLink = { href: string; label: string };

const SALESMAN_LINKS: NavLink[] = [{ href: "/invoices", label: "Invoices" }];

const ADMIN_LINKS: NavLink[] = [
  { href: "/invoices", label: "Invoices" },
  { href: "/review", label: "Price Review" },
  { href: "/customers", label: "Customers" },
  { href: "/items", label: "Items" },
  { href: "/categories", label: "Categories" },
  { href: "/pricing", label: "Pricing" },
  { href: "/tax-jurisdictions", label: "Tax Jurisdictions" },
  { href: "/expenses", label: "Expenses" },
  { href: "/reports/commissions", label: "Commissions" },
  { href: "/reports/expenses", label: "Expense Report" },
  { href: "/reports/sales-tax", label: "Sales Tax Report" },
  { href: "/users", label: "Users" },
];

// Persistent horizontal nav — built for tablet/laptop (Surface devices in
// the field), not phone, so there's no hamburger toggle: every link stays
// visible, with the strip scrolling horizontally only if it has to.
export function NavBar({ name, role }: { name: string; role: "ADMIN" | "SALESMAN" }) {
  const pathname = usePathname();
  const links = role === "ADMIN" ? ADMIN_LINKS : SALESMAN_LINKS;

  return (
    <header className="sticky top-0 z-20 bg-white shadow-card">
      <div className="flex items-center justify-between gap-4 px-6 py-3">
        <Link href="/invoices" className="flex items-center gap-2.5 font-head text-lg font-bold text-ink">
          <span className="h-6 w-6 rounded-lg bg-brand-600" aria-hidden="true" />
          Invoicing
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm text-ink-muted">
            {name} <span className="text-line">&middot;</span> {role === "ADMIN" ? "Admin" : "Salesman"}
          </span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="text-sm font-semibold text-ink-muted hover:text-brand-700"
          >
            Sign out
          </button>
        </div>
      </div>
      <nav className="border-t border-line px-6" aria-label="Sections">
        <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:thin]">
          {links.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <li key={link.href} className="shrink-0">
                <Link
                  href={link.href}
                  className={`block rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap ${
                    active ? "bg-brand-100 text-brand-700" : "text-ink-muted hover:bg-surface-2 hover:text-ink"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
