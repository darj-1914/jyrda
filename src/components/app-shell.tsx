"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import {
  IconBriefcase,
  IconCalendar,
  IconDashboard,
  IconLogout,
  IconRepeat,
  IconSettings,
  IconWallet,
} from "./icons";
import { LoginScreen, SetupNotice } from "./login";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: IconDashboard },
  { href: "/mensal", label: "Mensal", icon: IconCalendar },
  { href: "/gastos", label: "Gastos", icon: IconWallet },
  { href: "/fixos", label: "Fixos", icon: IconRepeat },
  { href: "/investimentos", label: "Investir", icon: IconBriefcase },
  { href: "/config", label: "Ajustes", icon: IconSettings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { session, signOut } = useAuth();

  return (
    <div id="app-shell" className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/" className="shrink-0 text-lg font-semibold tracking-tight text-slate-900">
            jyrda
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] transition ${
                    active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon width={16} height={16} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => signOut()}
            title={session?.user.email ?? "Sair"}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <span className="hidden max-w-[140px] truncate text-xs lg:inline">
              {session?.user.email}
            </span>
            <IconLogout width={18} height={18} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-4">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div
          className="mx-auto flex max-w-3xl items-stretch justify-around px-2"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${
                  active ? "text-slate-900" : "text-slate-400"
                }`}
              >
                <Icon width={22} height={22} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading, configured } = useAuth();

  if (!configured) {
    return <SetupNotice />;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Carregando...
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  return <>{children}</>;
}
