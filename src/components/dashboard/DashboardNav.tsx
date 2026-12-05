"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilePlus2, LayoutList, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/components/dashboard/LogoutButton";

const links = [
  { href: "/dashboard", label: "Мои КП", icon: LayoutList, exact: true },
  { href: "/dashboard/proposals/new", label: "Создать КП", icon: FilePlus2 },
  { href: "/dashboard/settings", label: "Настройки", icon: Settings },
];

export function DashboardNav({ companyName }: { companyName?: string | null }) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link href="/dashboard" className="shrink-0">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              КП-за-Минуту
            </span>
            {companyName ? (
              <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                {companyName}
              </span>
            ) : null}
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              const active = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 py-2 text-sm transition",
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <LogoutButton />
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
        {links.map((link) => {
          const active = link.exact
            ? pathname === link.href
            : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "min-h-11 whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-medium",
                active
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700"
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
