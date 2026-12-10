"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingBag,
  Truck,
  Wallet,
  Sparkles,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import { useCrm } from "@/context/CrmContext";
import { ErrorBanner, LoadingState } from "@/components/ui/StateViews";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/produtos", label: "Produtos & Estoque", icon: Package },
  { href: "/pedidos", label: "Pedidos", icon: ShoppingBag },
  { href: "/entregas", label: "Entregas", icon: Truck },
  { href: "/financeiro", label: "Financeiro", icon: Wallet, adminOnly: true },
  { href: "/marketing", label: "Cupons & Recompra", icon: Sparkles },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, isLoading, error, reloadData, logout, isAdmin, isDemoMode, resetDemoData } =
    useCrm();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F4EE] p-6 sm:p-10">
        <div className="mx-auto max-w-6xl">
          <LoadingState label="Preparando Veluna CRM..." />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#1C3A2F] text-[#F7F4EE]">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <div>
          <p className="font-serif text-xl font-semibold tracking-wide text-[#F7F4EE]">
            Veluna
          </p>
          <p className="mt-0.5 text-[11px] tracking-[0.14em] text-[#D1B37A] uppercase">
            Delivery • Porto Velho
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#F7F4EE]/80 hover:bg-white/10 lg:hidden"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-[#264D3E] text-[#FFFDF9] shadow-sm ring-1 ring-[#B6935A]/45"
                  : "text-[#E6E2D8]/80 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? "text-[#D1B37A]" : "text-[#C5BFA8]"}`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer / User profile */}
      <div className="border-t border-white/10 p-4">
        {isDemoMode ? (
          <div className="mb-3 rounded-xl border border-[#B6935A]/30 bg-[#142A22] px-3 py-2 text-[11px] text-[#E6DFD1]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[#D1B37A]">Modo Demonstração</span>
              <button
                type="button"
                onClick={resetDemoData}
                title="Restaurar dados iniciais"
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#E6DFD1]/80 hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                Resetar
              </button>
            </div>
            <p className="mt-0.5 text-[#C5BFA8]">
              Configure o `.env.local` para conectar ao Supabase.
            </p>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#142A22] px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#FFFDF9]">
              {user.fullName}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-[#D1B37A]">
              <ShieldCheck className="h-3 w-3" />
              {isAdmin ? "Administrador" : "Atendente"}
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
            title="Sair"
            className="rounded-lg p-2 text-[#E6E2D8]/80 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1F2A24]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-[#132820]/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="h-full w-72 max-w-[85vw] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-[#E2DACB] bg-[#FFFDF9]/90 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Abrir menu"
                className="rounded-xl border border-[#E2DACB] bg-[#F7F4EE] p-2 text-[#1C3A2F] hover:bg-[#EFEAE0] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-serif text-xl font-semibold text-[#1C3A2F] sm:text-2xl">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="truncate text-xs text-[#5A665E] sm:text-sm">
                    {subtitle}
                  </p>
                ) : null}
              </div>
            </div>
            {actions ? (
              <div className="flex shrink-0 items-center gap-2">{actions}</div>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {error ? (
            <div className="mb-5">
              <ErrorBanner message={error} onRetry={reloadData} />
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
