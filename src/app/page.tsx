"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  Package,
  Plus,
  ShoppingBag,
  TrendingUp,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import {
  formatCurrency,
  formatDateTime,
  ORDER_STATUS_META,
} from "@/lib/formatters";
import { OrderStatus } from "@/types/crm";
import { EmptyState } from "@/components/ui/StateViews";

export default function DashboardPage() {
  const { orders, products, deliveries, isAdmin } = useCrm();

  const metrics = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const validOrders = orders.filter((o) => o.status !== "cancelado");

    const salesToday = validOrders
      .filter((o) => o.createdAt.slice(0, 10) === todayStr)
      .reduce((sum, o) => sum + o.total, 0);

    const salesWeek = validOrders
      .filter((o) => new Date(o.createdAt) >= weekAgo)
      .reduce((sum, o) => sum + o.total, 0);

    const salesMonth = validOrders
      .filter((o) => new Date(o.createdAt) >= monthStart)
      .reduce((sum, o) => sum + o.total, 0);

    const totalRevenue = validOrders.reduce((sum, o) => sum + o.total, 0);
    const averageTicket =
      validOrders.length > 0 ? totalRevenue / validOrders.length : 0;

    // Pedidos por status
    const statusOrder: OrderStatus[] = [
      "novo",
      "confirmado",
      "separando",
      "em_rota",
      "entregue",
      "cancelado",
    ];
    const byStatus = statusOrder.map((st) => ({
      status: st,
      count: orders.filter((o) => o.status === st).length,
    }));

    // Produtos mais vendidos
    const productStats = new Map<
      string,
      { name: string; quantity: number; revenue: number }
    >();
    for (const order of validOrders) {
      for (const item of order.items) {
        const current = productStats.get(item.productId) || {
          name: item.productName,
          quantity: 0,
          revenue: 0,
        };
        current.quantity += item.quantity;
        current.revenue += item.totalPrice;
        productStats.set(item.productId, current);
      }
    }
    const topProducts = Array.from(productStats.entries())
      .map(([id, st]) => ({ id, ...st }))
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 5);

    // Alertas de estoque baixo
    const lowStockProducts = products
      .filter((p) => p.active && p.stockQuantity <= p.minStock)
      .sort((a, b) => a.stockQuantity - b.stockQuantity);

    const activeDeliveries = deliveries.filter(
      (d) => d.status === "aguardando" || d.status === "em_rota"
    );

    return {
      salesToday,
      salesWeek,
      salesMonth,
      averageTicket,
      validOrdersCount: validOrders.length,
      byStatus,
      topProducts,
      lowStockProducts,
      activeDeliveries,
    };
  }, [orders, products, deliveries]);

  return (
    <AppShell
      title="Visão Geral"
      subtitle="Operação de delivery exclusivo — Porto Velho, RO"
      actions={
        <Link
          href="/pedidos?novo=1"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] sm:text-sm"
        >
          <Plus className="h-4 w-4 text-[#D1B37A]" />
          <span>Novo Pedido</span>
        </Link>
      }
    >
      {/* KPIs principais */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Vendas Hoje"
          value={formatCurrency(metrics.salesToday)}
          helper="Pedidos válidos do dia"
          icon={<CalendarDays className="h-5 w-5 text-[#B6935A]" />}
        />
        <KpiCard
          label="Vendas (7 dias)"
          value={formatCurrency(metrics.salesWeek)}
          helper="Última semana operacional"
          icon={<TrendingUp className="h-5 w-5 text-[#B6935A]" />}
        />
        <KpiCard
          label="Vendas no Mês"
          value={formatCurrency(metrics.salesMonth)}
          helper="Mês atual consolidado"
          icon={<ShoppingBag className="h-5 w-5 text-[#B6935A]" />}
        />
        <KpiCard
          label="Ticket Médio"
          value={formatCurrency(metrics.averageTicket)}
          helper={`${metrics.validOrdersCount} pedidos válidos`}
          icon={<ArrowUpRight className="h-5 w-5 text-[#B6935A]" />}
        />
      </section>

      {/* Pedidos por Status + Entregas em andamento */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                Pedidos por Status
              </h2>
              <p className="text-xs text-[#5A665E]">
                Acompanhamento do funil operacional de delivery
              </p>
            </div>
            <Link
              href="/pedidos"
              className="text-xs font-semibold text-[#1C3A2F] underline decoration-[#B6935A] underline-offset-4 hover:text-[#264D3E]"
            >
              Ver todos
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {metrics.byStatus.map(({ status, count }) => {
              const meta = ORDER_STATUS_META[status];
              return (
                <Link
                  key={status}
                  href={`/pedidos?status=${status}`}
                  className="group rounded-xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-3.5 transition hover:border-[#B6935A] hover:bg-[#FFFDF9]"
                >
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                  >
                    {meta.label}
                  </span>
                  <p className="mt-2.5 text-2xl font-bold text-[#1C3A2F]">
                    {count}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Entregas ativas */}
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
              Fila de Entregas
            </h2>
            <Link
              href="/entregas"
              className="text-xs font-semibold text-[#1C3A2F] underline decoration-[#B6935A] underline-offset-4"
            >
              Abrir rota
            </Link>
          </div>
          {metrics.activeDeliveries.length === 0 ? (
            <p className="mt-4 text-sm text-[#5A665E]">
              Nenhuma entrega pendente no momento.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {metrics.activeDeliveries.slice(0, 4).map((del) => (
                <div
                  key={del.id}
                  className="rounded-xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1C3A2F]">
                      {del.orderNumber} • {del.customerName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1E9DA] px-2 py-0.5 text-[10px] font-semibold text-[#8E6520]">
                      <Truck className="h-3 w-3" />
                      {del.status === "em_rota" ? "Em rota" : "Aguardando"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5A665E]">
                    {del.neighborhood} • Janela {del.scheduledWindow}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Mais Vendidos + Alertas de Estoque Baixo */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Produtos */}
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                Produtos Mais Vendidos
              </h2>
              <p className="text-xs text-[#5A665E]">
                Ranking por unidades vendidas em pedidos válidos
              </p>
            </div>
            <Package className="h-5 w-5 text-[#B6935A]" />
          </div>

          {metrics.topProducts.length === 0 ? (
            <EmptyState
              title="Sem vendas registradas"
              description="Assim que pedidos forem criados, os produtos mais vendidos aparecerão aqui."
            />
          ) : (
            <div className="space-y-3">
              {metrics.topProducts.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#EDE7DC] bg-[#F7F4EE]/50 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1C3A2F] text-xs font-semibold text-[#D1B37A]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1F2A24]">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#5A665E]">
                        {item.quantity} {item.quantity === 1 ? "unidade" : "unidades"}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-[#1C3A2F]">
                    {formatCurrency(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alertas de Estoque Baixo */}
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                Alertas de Estoque Baixo
              </h2>
              <p className="text-xs text-[#5A665E]">
                Produtos ativos no limite ou abaixo do estoque mínimo
              </p>
            </div>
            <AlertTriangle className="h-5 w-5 text-[#A87628]" />
          </div>

          {metrics.lowStockProducts.length === 0 ? (
            <div className="rounded-xl border border-[#C3D8CE] bg-[#E6EFEA]/60 p-4 text-sm text-[#1C3A2F]">
              Todos os produtos ativos estão com estoque saudável acima do mínimo.
            </div>
          ) : (
            <div className="space-y-3">
              {metrics.lowStockProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D3A8] bg-[#FAF4E6] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2A24]">
                      {prod.name}
                    </p>
                    <p className="text-xs text-[#8E6520]">
                      Atual: <strong>{prod.stockQuantity} un.</strong> • Mínimo:{" "}
                      {prod.minStock} un.
                    </p>
                  </div>
                  <Link
                    href="/produtos?baixo=1"
                    className="shrink-0 rounded-lg border border-[#D8C08B] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-semibold text-[#1C3A2F] transition hover:bg-[#F1E9DA]"
                  >
                    Repor
                  </Link>
                </div>
              ))}
            </div>
          )}

          {isAdmin ? (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[#E2DACB] bg-[#F7F4EE] px-4 py-3 text-xs">
              <span className="text-[#5A665E]">
                Deseja conferir margem bruta e fechamento do dia?
              </span>
              <Link
                href="/financeiro"
                className="font-semibold text-[#1C3A2F] underline decoration-[#B6935A] underline-offset-4"
              >
                Ir ao Financeiro
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* Últimos Pedidos */}
      <section className="mt-6 rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
            Pedidos Recentes
          </h2>
          <Link
            href="/pedidos"
            className="text-xs font-semibold text-[#1C3A2F] underline decoration-[#B6935A] underline-offset-4"
          >
            Gerenciar pedidos
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2DACB] text-xs uppercase text-[#5A665E]">
                <th className="pb-2.5 font-semibold">Pedido</th>
                <th className="pb-2.5 font-semibold">Cliente</th>
                <th className="pb-2.5 font-semibold">Bairro</th>
                <th className="pb-2.5 font-semibold">Status</th>
                <th className="pb-2.5 font-semibold">Data</th>
                <th className="pb-2.5 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7DC]">
              {orders.slice(0, 5).map((ord) => {
                const st = ORDER_STATUS_META[ord.status];
                return (
                  <tr key={ord.id} className="hover:bg-[#F7F4EE]/60">
                    <td className="py-3 font-semibold text-[#1C3A2F]">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3">{ord.customerName}</td>
                    <td className="py-3 text-[#5A665E]">
                      {ord.address.neighborhood}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-[#5A665E]">
                      {formatDateTime(ord.createdAt)}
                    </td>
                    <td className="py-3 text-right font-semibold text-[#1C3A2F]">
                      {formatCurrency(ord.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  helper,
  icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5 shadow-[0_1px_2px_rgba(28,58,47,0.04)]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-[#5A665E] uppercase">
          {label}
        </span>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F7F4EE]">
          {icon}
        </div>
      </div>
      <p className="mt-3 font-serif text-3xl font-semibold text-[#1C3A2F]">
        {value}
      </p>
      <p className="mt-1 text-xs text-[#5A665E]">{helper}</p>
    </div>
  );
}
