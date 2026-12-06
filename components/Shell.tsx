"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, ArrowLeftRight, Users, Percent, Coins, Globe2, BarChart3, UserCog, Settings,
  LogOut, Menu, X, Plus, Search,
} from "lucide-react";
import { useT } from "./I18nProvider";
import { LangToggle } from "./LangToggle";
import { logoutAction } from "@/app/login/actions";
import type { Dict } from "@/lib/i18n";

type Item = { href: string; key: keyof Dict; icon: React.ElementType; admin?: boolean };
const NAV: Item[] = [
  { href: "/", key: "dashboard", icon: LayoutDashboard },
  { href: "/transactions", key: "transactions", icon: ArrowLeftRight },
  { href: "/agents", key: "agents", icon: Users },
  { href: "/reports", key: "reports", icon: BarChart3 },
  { href: "/commissions", key: "commissions", icon: Percent, admin: true },
  { href: "/currencies", key: "currencies", icon: Coins, admin: true },
  { href: "/countries", key: "countries", icon: Globe2, admin: true },
  { href: "/users", key: "users", icon: UserCog, admin: true },
  { href: "/settings", key: "settings", icon: Settings },
];

export function Shell({
  user, company, children,
}: { user: { name: string; role: string }; company: string; children: React.ReactNode }) {
  const { t } = useT();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((i) => !i.admin || user.role === "admin");
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const NavList = ({ onClick }: { onClick?: () => void }) => (
    <nav className="flex flex-col gap-0.5">
      {items.map((i) => {
        const Icon = i.icon;
        return (
          <Link
            key={i.href}
            href={i.href}
            prefetch
            onClick={onClick}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
              isActive(i.href) ? "bg-white/15 text-white font-semibold" : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon size={18} />
            {t[i.key]}
          </Link>
        );
      })}
    </nav>
  );

  function onSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get("q");
    if (v) router.push(`/search?q=${encodeURIComponent(String(v))}`);
  }

  return (
    <div className="min-h-dvh lg:pl-60">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-brand-700 p-3 lg:flex">
        <Link href="/" className="mb-4 flex items-center gap-2 px-2 py-2 text-white">
          <div className="grid size-9 place-items-center rounded-lg bg-white/15"><ArrowLeftRight size={18} /></div>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight">{t.appShort}</div>
            <div className="truncate text-[11px] text-white/70">{company}</div>
          </div>
        </Link>
        <Link href="/transactions/new" className="mb-3 btn bg-white text-brand-700 hover:bg-brand-50">
          <Plus size={16} /> {t.newTransaction}
        </Link>
        <NavList />
        <div className="mt-auto border-t border-white/15 pt-3">
          <div className="px-3 text-xs text-white/70">{user.name} · {user.role === "admin" ? t.roleAdmin : t.roleStaff}</div>
          <form action={logoutAction}>
            <button className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10">
              <LogOut size={18} /> {t.logout}
            </button>
          </form>
        </div>
      </aside>

      {/* Top bar */}
      <header className="no-print sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-white/90 px-3 py-2 backdrop-blur lg:px-6">
        <button className="btn-ghost p-2 lg:hidden" onClick={() => setOpen(true)} aria-label={t.menu}><Menu size={18} /></button>
        <form onSubmit={onSearch} className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
          <input name="q" className="input pl-9" placeholder={t.searchPlaceholder} />
        </form>
        <LangToggle className="ml-auto" />
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand-700 p-3">
            <div className="mb-3 flex items-center justify-between px-2 text-white">
              <div>
                <div className="font-bold">{t.appShort}</div>
                <div className="text-xs text-white/70">{company}</div>
              </div>
              <button onClick={() => setOpen(false)} className="p-1"><X size={20} /></button>
            </div>
            <NavList onClick={() => setOpen(false)} />
            <div className="mt-auto border-t border-white/15 pt-3">
              <div className="px-3 text-xs text-white/70">{user.name}</div>
              <form action={logoutAction}>
                <button className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/80"><LogOut size={18} /> {t.logout}</button>
              </form>
            </div>
          </aside>
        </div>
      )}

      <main className="print-area mx-auto max-w-7xl p-3 pb-24 lg:p-6 lg:pb-6">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[
          { href: "/", icon: LayoutDashboard, label: t.dashboard },
          { href: "/transactions", icon: ArrowLeftRight, label: t.transactions },
          { href: "/transactions/new", icon: Plus, label: t.add, primary: true },
          { href: "/agents", icon: Users, label: t.agentsShort },
          { href: "/reports", icon: BarChart3, label: t.reports },
        ].map((i) => {
          const Icon = i.icon;
          const act = i.href === "/transactions" ? path === "/transactions" : isActive(i.href) && i.href !== "/transactions/new" ? true : path === i.href;
          return (
            <Link key={i.href} href={i.href} className="flex flex-col items-center gap-0.5 py-1.5 text-[10px]">
              {i.primary ? (
                <span className="-mt-5 grid size-11 place-items-center rounded-full bg-brand-500 text-white shadow-lg"><Icon size={22} /></span>
              ) : (
                <Icon size={20} className={act ? "text-brand-500" : "text-ink-2"} />
              )}
              <span className={act ? "text-brand-500 font-semibold" : "text-ink-2"}>{i.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
