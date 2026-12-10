"use client";

import React, { useMemo, useState } from "react";
import {
  MessageCircle,
  Plus,
  Power,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import {
  buildWhatsappUrl,
  formatCurrency,
  formatDate,
  formatWhatsappDisplay,
} from "@/lib/formatters";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorBanner } from "@/components/ui/StateViews";

export default function MarketingPage() {
  const { coupons, customers, orders, saveCoupon, toggleCouponActive } = useCrm();

  const [inactivityDays, setInactivityDays] = useState(30);
  const [selectedCouponForMsg, setSelectedCouponForMsg] = useState<string>(
    coupons.find((c) => c.active)?.code || ""
  );

  // Modal criar cupom
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">(
    "percentage"
  );
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderValue, setMinOrderValue] = useState("80");
  const [maxUses, setMaxUses] = useState("50");
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return d.toISOString().slice(0, 10);
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Calcula clientes inativos respeitando consentimento de marketing
  const reactivationData = useMemo(() => {
    const now = Date.now();
    const eligible: {
      id: string;
      displayName: string;
      whatsapp: string;
      neighborhood: string;
      daysSinceLastOrder: number;
      lastOrderAt: string;
      totalSpent: number;
    }[] = [];

    let excludedNoConsent = 0;

    for (const c of customers) {
      if (c.anonymizedAt) continue;
      const custOrders = orders
        .filter((o) => o.customerId === c.id && o.status !== "cancelado")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (custOrders.length === 0) continue;

      const lastOrderAt = custOrders[0].createdAt;
      const diffDays = Math.floor(
        (now - new Date(lastOrderAt).getTime()) / (1000 * 60 * 60 * 24)
      );

      if (diffDays >= inactivityDays) {
        if (!c.marketingConsent) {
          excludedNoConsent += 1;
          continue;
        }
        const primaryAddr =
          c.addresses.find((a) => a.isPrimary) || c.addresses[0];
        eligible.push({
          id: c.id,
          displayName: c.displayName,
          whatsapp: c.whatsapp,
          neighborhood: primaryAddr?.neighborhood || "Porto Velho",
          daysSinceLastOrder: diffDays,
          lastOrderAt,
          totalSpent: custOrders.reduce((s, o) => s + o.total, 0),
        });
      }
    }

    return {
      eligible: eligible.sort((a, b) => b.daysSinceLastOrder - a.daysSinceLastOrder),
      excludedNoConsent,
    };
  }, [customers, orders, inactivityDays]);

  function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const res = saveCoupon({
      code,
      description: description.trim(),
      discountType,
      discountValue: Number(discountValue),
      minOrderValue: Number(minOrderValue || 0),
      maxUses: maxUses ? Number(maxUses) : null,
      validUntil,
      active: true,
    });
    if (!res.ok) {
      setFormError(res.error || "Não foi possível salvar o cupom.");
      return;
    }
    setCode("");
    setDescription("");
    setModalOpen(false);
  }

  return (
    <AppShell
      title="Cupons & Recompra"
      subtitle="Campanhas discretas respeitando integralmente o consentimento de marketing"
      actions={
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] sm:text-sm"
        >
          <Plus className="h-4 w-4 text-[#D1B37A]" />
          <span>Novo Cupom</span>
        </button>
      }
    >
      {/* Cupons de desconto */}
      <section className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
              Cupons de Desconto
            </h2>
            <p className="text-xs text-[#5A665E]">
              Disponíveis para aplicação direta na tela de criação de pedidos
            </p>
          </div>
          <Tag className="h-5 w-5 text-[#B6935A]" />
        </div>

        {coupons.length === 0 ? (
          <EmptyState
            title="Nenhum cupom criado"
            description="Crie seu primeiro cupom para incentivar primeiras compras ou recompras."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className={`rounded-2xl border p-4 ${
                  c.active
                    ? "border-[#E2DACB] bg-[#F7F4EE]/70"
                    : "border-[#E2DACB] bg-[#F7F4EE]/30 opacity-70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-lg bg-[#1C3A2F] px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-[#D1B37A]">
                      {c.code}
                    </span>
                    <p className="mt-2 text-sm font-semibold text-[#1C3A2F]">
                      {c.discountType === "percentage"
                        ? `${c.discountValue}% de desconto`
                        : `${formatCurrency(c.discountValue)} de desconto`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCouponActive(c.id)}
                    title={c.active ? "Desativar cupom" : "Ativar cupom"}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                      c.active
                        ? "border-[#B8DAC7] bg-[#E2F0E8] text-[#225C41]"
                        : "border-[#D8CEBC] bg-white text-[#5A665E]"
                    }`}
                  >
                    <Power className="mr-1 inline h-3 w-3" />
                    {c.active ? "Ativo" : "Inativo"}
                  </button>
                </div>

                {c.description ? (
                  <p className="mt-1.5 text-xs text-[#5A665E]">{c.description}</p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DACB] pt-2.5 text-[11px] text-[#5A665E]">
                  <span>Mín.: {formatCurrency(c.minOrderValue)}</span>
                  <span>
                    Usos: {c.usedCount}
                    {c.maxUses ? `/${c.maxUses}` : ""}
                  </span>
                  <span>Val.: {formatDate(`${c.validUntil}T12:00:00`)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Clientes inativos para recompra */}
      <section className="mt-6 rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#B6935A]" />
              <h2 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                Clientes Inativos para Recompra
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#5A665E]">
              Exibe somente clientes que marcaram consentimento de marketing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={inactivityDays}
              onChange={(e) => setInactivityDays(Number(e.target.value))}
              className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE] px-3 py-2 text-xs font-semibold text-[#1C3A2F] outline-none"
            >
              <option value={15}>Inativos há 15+ dias</option>
              <option value={30}>Inativos há 30+ dias</option>
              <option value={45}>Inativos há 45+ dias</option>
              <option value={60}>Inativos há 60+ dias</option>
            </select>

            <select
              value={selectedCouponForMsg}
              onChange={(e) => setSelectedCouponForMsg(e.target.value)}
              className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE] px-3 py-2 text-xs font-semibold text-[#1C3A2F] outline-none"
            >
              <option value="">Mensagem sem cupom</option>
              {coupons
                .filter((c) => c.active)
                .map((c) => (
                  <option key={c.id} value={c.code}>
                    Incluir cupom {c.code}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C3D8CE] bg-[#E6EFEA]/60 px-3.5 py-2.5 text-xs text-[#1C3A2F]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#225C41]" />
          <span>
            <strong>Privacidade respeitada:</strong> {reactivationData.eligible.length}{" "}
            cliente(s) elegível(is) com consentimento ativo.
            {reactivationData.excludedNoConsent > 0
              ? ` (${reactivationData.excludedNoConsent} inativo(s) ocultado(s) por não autorizarem marketing).`
              : ""}
          </span>
        </div>

        <div className="mt-4">
          {reactivationData.eligible.length === 0 ? (
            <EmptyState
              title="Nenhum cliente elegível nesta janela"
              description="Reduza o filtro de dias de inatividade para visualizar outros clientes com consentimento."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {reactivationData.eligible.map((item) => {
                const msg = selectedCouponForMsg
                  ? `Olá ${item.displayName}, tudo bem? Passando discretamente da Veluna para avisar que chegaram novidades de bem-estar com entrega rápida em Porto Velho. Se quiser aproveitar, use o cupom ${selectedCouponForMsg} no seu próximo pedido.`
                  : `Olá ${item.displayName}, tudo bem? Passando discretamente da Veluna para avisar que estamos com novidades de bem-estar e entrega discreta em Porto Velho. Qualquer dúvida, estamos por aqui.`;

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-serif text-lg font-semibold text-[#1C3A2F]">
                        {item.displayName}
                      </p>
                      <p className="text-xs text-[#5A665E]">
                        {formatWhatsappDisplay(item.whatsapp)} • {item.neighborhood}
                      </p>
                      <p className="mt-1 text-xs text-[#8E6520]">
                        Última compra há{" "}
                        <strong>{item.daysSinceLastOrder} dias</strong> (
                        {formatDate(item.lastOrderAt)}) • Total:{" "}
                        {formatCurrency(item.totalSpent)}
                      </p>
                    </div>
                    <a
                      href={buildWhatsappUrl(item.whatsapp, msg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#245A43] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1C3A2F]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Reativar
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Modal Novo Cupom */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo Cupom de Desconto"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateCoupon} className="space-y-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Código do cupom *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ex: BEMVINDO10"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 font-mono text-sm uppercase outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Descrição
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Desconto especial para recompra"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Tipo
              </label>
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as "percentage" | "fixed")
                }
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                <option value="percentage">Percentual (%)</option>
                <option value="fixed">Valor fixo (R$)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Valor *
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Mínimo (R$)
              </label>
              <input
                type="number"
                min="0"
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Máx. usos
              </label>
              <input
                type="number"
                min="1"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Validade
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-2 py-2 text-xs outline-none focus:border-[#1C3A2F]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              Criar cupom
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
