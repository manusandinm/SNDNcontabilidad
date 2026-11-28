"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, ChartColumnBig, FileText, LayoutDashboard, Printer, Settings } from "lucide-react";
import { cx } from "./ui";

const ITEMS = [
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/presupuestos", label: "Presupuestos", icon: FileText },
  { href: "/produccion", label: "Producción", icon: Printer },
  { href: "/movimientos", label: "Movimientos", icon: ArrowLeftRight },
  { href: "/informes", label: "Informes", icon: ChartColumnBig },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

function isActive(pathname: string, href: string) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Menú lateral sin estado: se usa como fallback mientras se conoce la URL. */
export function SideNavLinks({ pathname = "" }: { pathname?: string }) {
  return (
    <nav className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className={cx(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.95rem] font-semibold transition-colors",
              active ? "bg-brand text-ink" : "text-ink-soft hover:bg-[#f4efe7]",
            )}
          >
            <Icon size={19} strokeWidth={2} className={active ? "text-ink" : "text-brand-strong"} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SideNav() {
  return <SideNavLinks pathname={usePathname()} />;
}

export function BottomNavLinks({ pathname = "" }: { pathname?: string }) {
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className={cx(
              "flex min-w-0 flex-col items-center gap-0.5 py-2 text-[0.62rem] font-semibold",
              active ? "text-ink" : "text-muted",
            )}
          >
            <span className={cx("rounded-full px-2.5 py-1", active && "bg-brand")}>
              <Icon size={19} />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  return <BottomNavLinks pathname={usePathname()} />;
}
