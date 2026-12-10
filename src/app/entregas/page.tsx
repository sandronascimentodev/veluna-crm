"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  MessageCircle,
  PackageCheck,
  Search,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import { Delivery, DeliveryStatus } from "@/types/crm";
import {
  buildWhatsappUrl,
  DELIVERY_STATUS_META,
  formatCurrency,
  formatTime,
} from "@/lib/formatters";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/StateViews";

export default function EntregasPage() {
  const { deliveries, updateDelivery } = useCrm();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");

  // Modal editar entrega
  const [editing, setEditing] = useState<Delivery | null>(null);
  const [scheduledWindow, setScheduledWindow] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [discreetOk, setDiscreetOk] = useState(true);
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deliveries.filter((d) => {
      if (statusFilter !== "todos" && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.orderNumber.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.neighborhood.toLowerCase().includes(q)
      );
    });
  }, [deliveries, search, statusFilter]);

  const counts = useMemo(
    () => ({
      aguardando: deliveries.filter((d) => d.status === "aguardando").length,
      em_rota: deliveries.filter((d) => d.status === "em_rota").length,
      entregue: deliveries.filter((d) => d.status === "entregue").length,
    }),
    [deliveries]
  );

  function openEdit(d: Delivery) {
    setEditing(d);
    setScheduledWindow(d.scheduledWindow);
    setDeliveryFee(String(d.deliveryFee));
    setDiscreetOk(d.discreetPackagingConfirmed);
    setNotes(d.notes);
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    updateDelivery(editing.id, {
      scheduledWindow: scheduledWindow.trim() || "19h - 21h",
      deliveryFee: Math.max(0, Number(deliveryFee || 0)),
      discreetPackagingConfirmed: discreetOk,
      notes: notes.trim(),
    });
    setEditing(null);
  }

  return (
    <AppShell
      title="Entregas — Porto Velho"
      subtitle="Roteiro de delivery discreto, horários, taxas e confirmação de entrega"
    >
      {/* Resumo rápido */}
      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4">
          <span className="text-[11px] font-semibold uppercase text-[#5A665E]">
            Aguardando
          </span>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#8E6520]">
            {counts.aguardando}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4">
          <span className="text-[11px] font-semibold uppercase text-[#5A665E]">
            Em rota
          </span>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#235469]">
            {counts.em_rota}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4">
          <span className="text-[11px] font-semibold uppercase text-[#5A665E]">
            Entregues
          </span>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#225C41]">
            {counts.entregue}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A665E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar pedido, cliente ou bairro..."
            className="w-full rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 py-2 pr-3 pl-9 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
        >
          <option value="todos">Todos os status de entrega</option>
          {(Object.keys(DELIVERY_STATUS_META) as DeliveryStatus[]).map((st) => (
            <option key={st} value={st}>
              {DELIVERY_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de entregas */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Nenhuma entrega na lista"
          description="As entregas são geradas automaticamente ao criar novos pedidos."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((delivery) => {
            const st = DELIVERY_STATUS_META[delivery.status];
            return (
              <div
                key={delivery.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5 shadow-[0_1px_2px_rgba(28,58,47,0.04)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-serif text-xl font-semibold text-[#1C3A2F]">
                        {delivery.orderNumber} • {delivery.customerName}
                      </span>
                      <p className="mt-0.5 text-xs text-[#5A665E]">
                        Taxa de entrega:{" "}
                        <strong>{formatCurrency(delivery.deliveryFee)}</strong>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <div className="mt-3 rounded-xl bg-[#F7F4EE] p-3.5 text-xs">
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B6935A]" />
                      <div>
                        <p className="font-semibold text-[#1F2A24]">
                          {delivery.addressLine} — {delivery.neighborhood}
                        </p>
                        {delivery.referencePoint ? (
                          <p className="mt-0.5 text-[#5A665E]">
                            Ref.: {delivery.referencePoint}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#E2DACB] pt-2 text-[11px] text-[#5A665E]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#B6935A]" />
                        Janela: <strong>{delivery.scheduledWindow}</strong>
                      </span>
                      <span>Saída: {formatTime(delivery.dispatchedAt)}</span>
                      <span>Entrega: {formatTime(delivery.deliveredAt)}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        delivery.discreetPackagingConfirmed
                          ? "bg-[#E6EFEA] text-[#1C3A2F]"
                          : "bg-[#F6E6E3] text-[#943E33]"
                      }`}
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                      {delivery.discreetPackagingConfirmed
                        ? "Embalagem discreta conferida"
                        : "Conferir embalagem discreta"}
                    </span>
                  </div>

                  {delivery.notes ? (
                    <p className="mt-2.5 text-xs text-[#5A665E]">
                      <strong>Obs.:</strong> {delivery.notes}
                    </p>
                  ) : null}
                </div>

                {/* Ações rápidas */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EDE7DC] pt-3.5">
                  {delivery.status === "aguardando" ||
                  delivery.status === "tentativa_falha" ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateDelivery(delivery.id, { status: "em_rota" })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
                    >
                      <Truck className="h-3.5 w-3.5 text-[#D1B37A]" />
                      Marcar Em rota
                    </button>
                  ) : null}

                  {delivery.status === "em_rota" ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateDelivery(delivery.id, { status: "entregue" })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#225C41] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1C3A2F]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirmar Entregue
                    </button>
                  ) : null}

                  <a
                    href={buildWhatsappUrl(
                      delivery.customerWhatsapp,
                      `Olá ${delivery.customerName}, sua entrega da Veluna (${delivery.orderNumber}) está com status "${st.label}" (janela ${delivery.scheduledWindow}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-[#F7F4EE] px-3 py-2 text-xs font-semibold text-[#245A43] hover:bg-[#E2F0E8]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>

                  <button
                    type="button"
                    onClick={() => openEdit(delivery)}
                    className="rounded-xl border border-[#D8CEBC] bg-white p-2 text-[#1C3A2F] hover:bg-[#EFEAE0]"
                    title="Editar detalhes da entrega"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Editar Entrega */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Entrega ${editing.orderNumber}` : "Editar Entrega"}
        subtitle={editing ? `${editing.customerName} — ${editing.neighborhood}` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Janela de horário
            </label>
            <input
              type="text"
              value={scheduledWindow}
              onChange={(e) => setScheduledWindow(e.target.value)}
              placeholder="Ex: 19h - 20h30"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Taxa de entrega (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#1F2A24]">
            <input
              type="checkbox"
              checked={discreetOk}
              onChange={(e) => setDiscreetOk(e.target.checked)}
              className="h-4 w-4 accent-[#1C3A2F]"
            />
            Embalagem neutra e lacrada confirmada
          </label>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Observações da entrega
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              Salvar entrega
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
