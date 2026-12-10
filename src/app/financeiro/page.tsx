"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarCheck,
  CreditCard,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import { ExpenseCategory, PaymentMethod } from "@/types/crm";
import {
  EXPENSE_CATEGORY_LABELS,
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
} from "@/lib/formatters";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorBanner,
  RestrictedAccessState,
} from "@/components/ui/StateViews";

export default function FinanceiroPage() {
  const {
    isAdmin,
    orders,
    expenses,
    dailyClosings,
    addExpense,
    deleteExpense,
    closeDay,
  } = useCrm();

  const [periodDays, setPeriodDays] = useState<number>(30);

  // Modal nova despesa
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expDesc, setExpDesc] = useState("");
  const [expCat, setExpCat] = useState<ExpenseCategory>("embalagem_discreta");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expPay, setExpPay] = useState<PaymentMethod | "transferencia">("pix");
  const [expError, setExpError] = useState<string | null>(null);

  // Fechamento diário
  const [closingDate, setClosingDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [closingNotes, setClosingNotes] = useState("");
  const [closingError, setClosingError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - periodDays);

    const validOrders = orders.filter((o) => {
      if (o.status === "cancelado") return false;
      if (periodDays === 0) return true;
      return new Date(o.createdAt) >= cutoff;
    });

    const filteredExpenses = expenses.filter((e) => {
      if (periodDays === 0) return true;
      return new Date(`${e.expenseDate}T12:00:00`) >= cutoff;
    });

    const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
    const totalDeliveryFees = validOrders.reduce((s, o) => s + o.deliveryFee, 0);
    const totalCogs = validOrders.reduce(
      (s, o) =>
        s + o.items.reduce((ia, item) => ia + item.unitCost * item.quantity, 0),
      0
    );
    const grossMargin = totalRevenue - totalCogs;
    const grossMarginPct =
      totalRevenue > 0 ? (grossMargin / totalRevenue) * 100 : 0;

    const totalExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const netResult = grossMargin - totalExpenses;

    // Por forma de pagamento
    const byPaymentMap = new Map<PaymentMethod, { count: number; total: number }>();
    for (const o of validOrders) {
      const cur = byPaymentMap.get(o.paymentMethod) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += o.total;
      byPaymentMap.set(o.paymentMethod, cur);
    }
    const byPayment = Array.from(byPaymentMap.entries())
      .map(([method, data]) => ({ method, ...data }))
      .sort((a, b) => b.total - a.total);

    return {
      totalRevenue,
      totalDeliveryFees,
      totalCogs,
      grossMargin,
      grossMarginPct,
      totalExpenses,
      netResult,
      byPayment,
      filteredExpenses,
      ordersCount: validOrders.length,
    };
  }, [orders, expenses, periodDays]);

  function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setExpError(null);
    const res = addExpense({
      description: expDesc.trim(),
      category: expCat,
      amount: Number(expAmount),
      expenseDate: expDate,
      paymentMethod: expPay,
    });
    if (!res.ok) {
      setExpError(res.error || "Erro ao registrar despesa.");
      return;
    }
    setExpDesc("");
    setExpAmount("");
    setExpModalOpen(false);
  }

  function handleCloseDay(e: React.FormEvent) {
    e.preventDefault();
    setClosingError(null);
    const res = closeDay(closingDate, closingNotes);
    if (!res.ok) {
      setClosingError(res.error || "Erro ao fechar o dia.");
      return;
    }
    setClosingNotes("");
  }

  return (
    <AppShell
      title="Financeiro"
      subtitle="Receitas, margem bruta, despesas operacionais e fechamento diário"
      actions={
        isAdmin ? (
          <button
            type="button"
            onClick={() => {
              setExpError(null);
              setExpModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] sm:text-sm"
          >
            <Plus className="h-4 w-4 text-[#D1B37A]" />
            <span>Nova Despesa</span>
          </button>
        ) : null
      }
    >
      {!isAdmin ? (
        <RestrictedAccessState />
      ) : (
        <div className="space-y-6">
          {/* Seletor de período */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] px-4 py-3">
            <span className="text-xs font-semibold tracking-wide text-[#5A665E] uppercase">
              Período de análise
            </span>
            <div className="flex gap-2">
              {[
                { label: "7 dias", value: 7 },
                { label: "30 dias", value: 30 },
                { label: "Todo o histórico", value: 0 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPeriodDays(opt.value)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    periodDays === opt.value
                      ? "bg-[#1C3A2F] text-[#FFFDF9]"
                      : "border border-[#D8CEBC] bg-[#F7F4EE] text-[#1F2A24] hover:bg-[#EFEAE0]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* KPIs financeiros */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-[#5A665E]">
                  Receita Bruta
                </span>
                <Wallet className="h-4 w-4 text-[#B6935A]" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-[#1C3A2F]">
                {formatCurrency(summary.totalRevenue)}
              </p>
              <p className="mt-1 text-xs text-[#5A665E]">
                {summary.ordersCount} pedidos • Taxas: {formatCurrency(summary.totalDeliveryFees)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-[#5A665E]">
                  Margem Bruta
                </span>
                <TrendingUp className="h-4 w-4 text-[#2E6F52]" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-[#225C41]">
                {formatCurrency(summary.grossMargin)}
              </p>
              <p className="mt-1 text-xs text-[#5A665E]">
                {summary.grossMarginPct.toFixed(1)}% sobre receita (CPV:{" "}
                {formatCurrency(summary.totalCogs)})
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-[#5A665E]">
                  Despesas Simples
                </span>
                <CreditCard className="h-4 w-4 text-[#A6493D]" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-[#943E33]">
                {formatCurrency(summary.totalExpenses)}
              </p>
              <p className="mt-1 text-xs text-[#5A665E]">
                {summary.filteredExpenses.length} lançamento(s) no período
              </p>
            </div>

            <div className="rounded-2xl border border-[#B6935A]/50 bg-[#1C3A2F] p-5 text-[#F7F4EE]">
              <span className="text-xs font-semibold uppercase text-[#D1B37A]">
                Resultado Operacional
              </span>
              <p className="mt-2 font-serif text-3xl font-semibold">
                {formatCurrency(summary.netResult)}
              </p>
              <p className="mt-1 text-xs text-[#E6DFD1]/80">
                Margem bruta menos despesas do período
              </p>
            </div>
          </section>

          {/* Formas de pagamento + Fechamento diário */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Receitas por forma de pagamento */}
            <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
              <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                Receitas por Forma de Pagamento
              </h2>
              <p className="text-xs text-[#5A665E]">
                Distribuição dos pedidos válidos no período selecionado
              </p>
              {summary.byPayment.length === 0 ? (
                <p className="mt-4 text-sm text-[#5A665E]">
                  Sem receitas no período selecionado.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {summary.byPayment.map((row) => {
                    const pct =
                      summary.totalRevenue > 0
                        ? (row.total / summary.totalRevenue) * 100
                        : 0;
                    return (
                      <div key={row.method} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#1C3A2F]">
                            {PAYMENT_METHOD_LABELS[row.method]} ({row.count})
                          </span>
                          <span className="font-semibold text-[#1F2A24]">
                            {formatCurrency(row.total)} ({pct.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEAE0]">
                          <div
                            className="h-full rounded-full bg-[#1C3A2F]"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Fechamento diário */}
            <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                    Fechamento Diário
                  </h2>
                  <p className="text-xs text-[#5A665E]">
                    Consolide vendas, margem e despesas do dia
                  </p>
                </div>
                <CalendarCheck className="h-5 w-5 text-[#B6935A]" />
              </div>

              <form onSubmit={handleCloseDay} className="mt-4 space-y-3">
                {closingError ? <ErrorBanner message={closingError} /> : null}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                      Data do fechamento
                    </label>
                    <input
                      type="date"
                      required
                      value={closingDate}
                      onChange={(e) => setClosingDate(e.target.value)}
                      className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                      Observação do caixa
                    </label>
                    <input
                      type="text"
                      value={closingNotes}
                      onChange={(e) => setClosingNotes(e.target.value)}
                      placeholder="Ex: Conferido Pix e maquininha"
                      className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#1C3A2F] px-4 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
                >
                  Consolidar fechamento do dia
                </button>
              </form>

              <div className="mt-4 space-y-2 border-t border-[#EDE7DC] pt-3">
                <span className="text-[11px] font-semibold uppercase text-[#5A665E]">
                  Últimos fechamentos
                </span>
                {dailyClosings.length === 0 ? (
                  <p className="text-xs text-[#5A665E]">
                    Nenhum fechamento registrado ainda.
                  </p>
                ) : (
                  dailyClosings.slice(0, 4).map((dc) => (
                    <div
                      key={dc.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EDE7DC] bg-[#F7F4EE]/60 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#1C3A2F]">
                          {formatDate(`${dc.closingDate}T12:00:00`)} • {dc.ordersCount}{" "}
                          pedido(s)
                        </p>
                        {dc.notes ? (
                          <p className="text-[#5A665E]">{dc.notes}</p>
                        ) : null}
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-[#1C3A2F]">
                          Rec.: {formatCurrency(dc.totalRevenue)}
                        </p>
                        <p className="text-[11px] text-[#5A665E]">
                          Margem: {formatCurrency(dc.grossProfit)} • Desp.:{" "}
                          {formatCurrency(dc.totalExpenses)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Lista de despesas */}
          <section className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
            <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
              Despesas Registradas
            </h2>
            {summary.filteredExpenses.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="Sem despesas no período"
                  description="Registre custos com embalagens discretas, entregas ou anúncios."
                />
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2DACB] text-xs uppercase text-[#5A665E]">
                      <th className="pb-2.5 font-semibold">Data</th>
                      <th className="pb-2.5 font-semibold">Descrição</th>
                      <th className="pb-2.5 font-semibold">Categoria</th>
                      <th className="pb-2.5 font-semibold">Pagamento</th>
                      <th className="pb-2.5 text-right font-semibold">Valor</th>
                      <th className="pb-2.5 text-right font-semibold">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE7DC]">
                    {summary.filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#F7F4EE]/50">
                        <td className="py-3 text-xs text-[#5A665E]">
                          {formatDate(`${exp.expenseDate}T12:00:00`)}
                        </td>
                        <td className="py-3 font-medium text-[#1F2A24]">
                          {exp.description}
                        </td>
                        <td className="py-3 text-xs text-[#5A665E]">
                          {EXPENSE_CATEGORY_LABELS[exp.category]}
                        </td>
                        <td className="py-3 text-xs text-[#5A665E]">
                          {PAYMENT_METHOD_LABELS[exp.paymentMethod]}
                        </td>
                        <td className="py-3 text-right font-semibold text-[#943E33]">
                          -{formatCurrency(exp.amount)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteExpense(exp.id)}
                            className="rounded-lg p-1.5 text-[#A6493D] hover:bg-[#F6E6E3]"
                            title="Remover despesa"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal Nova Despesa */}
      <Modal
        open={expModalOpen}
        onClose={() => setExpModalOpen(false)}
        title="Registrar Despesa"
        subtitle="Lançamento simples para controle do resultado operacional."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddExpense} className="space-y-4">
          {expError ? <ErrorBanner message={expError} /> : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Descrição *
            </label>
            <input
              type="text"
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Ex: Envelopes pardos + fita lacre"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Categoria
              </label>
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {EXPENSE_CATEGORY_LABELS[cat]}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Valor (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Data
              </label>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Forma de pagamento
              </label>
              <select
                value={expPay}
                onChange={(e) =>
                  setExpPay(e.target.value as PaymentMethod | "transferencia")
                }
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                <option value="pix">Pix</option>
                <option value="cartao_credito">Cartão de Crédito</option>
                <option value="cartao_debito">Cartão de Débito</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="transferencia">Transferência</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExpModalOpen(false)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              Salvar despesa
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
