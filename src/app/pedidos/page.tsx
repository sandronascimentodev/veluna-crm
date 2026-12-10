"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Eye,
  MessageCircle,
  Plus,
  Search,
  Tag,
  Trash2,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/crm";
import {
  buildWhatsappUrl,
  formatCurrency,
  formatDateTime,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
} from "@/lib/formatters";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorBanner } from "@/components/ui/StateViews";

interface DraftItem {
  id: string;
  productId: string;
  variationLabel: string;
  quantity: number;
}

const ALL_ORDER_STATUSES: OrderStatus[] = [
  "novo",
  "confirmado",
  "separando",
  "em_rota",
  "entregue",
  "cancelado",
];

export default function PedidosPage() {
  const {
    orders,
    customers,
    products,
    coupons,
    createOrder,
    updateOrderStatus,
  } = useCrm();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [paymentFilter, setPaymentFilter] = useState<string>("todos");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const st = params.get("status");
    if (st && ALL_ORDER_STATUSES.includes(st as OrderStatus)) {
      setStatusFilter(st);
    }
    if (params.get("novo") === "1") {
      openNewOrderModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Modal detalhes
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const selectedOrder: Order | null = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  // Modal novo pedido
  const [newOpen, setNewOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [addressId, setAddressId] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | undefined>(
    undefined
  );
  const [discountAmount, setDiscountAmount] = useState("0");
  const [deliveryFee, setDeliveryFee] = useState("12");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("pago");
  const [scheduledWindow, setScheduledWindow] = useState("19h - 21h");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => p.active && p.stockQuantity > 0),
    [products]
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId]
  );

  const selectedAddress = useMemo(() => {
    if (!selectedCustomer) return null;
    return (
      selectedCustomer.addresses.find((a) => a.id === addressId) ||
      selectedCustomer.addresses.find((a) => a.isPrimary) ||
      selectedCustomer.addresses[0] ||
      null
    );
  }, [selectedCustomer, addressId]);

  const draftSubtotal = useMemo(() => {
    return draftItems.reduce((sum, item) => {
      const prod = products.find((p) => p.id === item.productId);
      return sum + (prod ? prod.price * item.quantity : 0);
    }, 0);
  }, [draftItems, products]);

  const draftTotal = useMemo(() => {
    const disc = Math.min(Math.max(0, Number(discountAmount || 0)), draftSubtotal);
    const fee = Math.max(0, Number(deliveryFee || 0));
    return Math.max(0, draftSubtotal - disc + fee);
  }, [draftSubtotal, discountAmount, deliveryFee]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "todos" && o.status !== statusFilter) return false;
      if (paymentFilter !== "todos" && o.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.address.neighborhood.toLowerCase().includes(q) ||
        o.items.some((i) => i.productName.toLowerCase().includes(q))
      );
    });
  }, [orders, search, statusFilter, paymentFilter]);

  function openNewOrderModal() {
    const firstCustomer = customers[0];
    const firstAddr =
      firstCustomer?.addresses.find((a) => a.isPrimary) ||
      firstCustomer?.addresses[0];
    const firstProd = activeProducts[0];

    setCustomerId(firstCustomer?.id || "");
    setAddressId(firstAddr?.id || "");
    setDeliveryFee(String(firstAddr?.deliveryFeeDefault ?? 12));
    setDraftItems(
      firstProd
        ? [
            {
              id: `di-${Date.now()}`,
              productId: firstProd.id,
              variationLabel: firstProd.variations[0]?.label || "",
              quantity: 1,
            },
          ]
        : []
    );
    setCouponInput("");
    setAppliedCouponCode(undefined);
    setDiscountAmount("0");
    setPaymentMethod("pix");
    setPaymentStatus("pago");
    setScheduledWindow("19h - 21h");
    setNotes("");
    setFormError(null);
    setNewOpen(true);
  }

  function handleCustomerChange(newCustId: string) {
    setCustomerId(newCustId);
    const cust = customers.find((c) => c.id === newCustId);
    const addr =
      cust?.addresses.find((a) => a.isPrimary) || cust?.addresses[0];
    setAddressId(addr?.id || "");
    if (addr) {
      setDeliveryFee(String(addr.deliveryFeeDefault));
    }
  }

  function handleAddressChange(newAddrId: string) {
    setAddressId(newAddrId);
    const addr = selectedCustomer?.addresses.find((a) => a.id === newAddrId);
    if (addr) {
      setDeliveryFee(String(addr.deliveryFeeDefault));
    }
  }

  function handleApplyCoupon() {
    setFormError(null);
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = coupons.find((c) => c.code.toUpperCase() === code);
    if (!found || !found.active) {
      setFormError(`Cupom "${code}" não encontrado ou inativo.`);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    if (found.validUntil && found.validUntil < today) {
      setFormError(`O cupom "${code}" expirou em ${found.validUntil}.`);
      return;
    }
    if (found.maxUses && found.usedCount >= found.maxUses) {
      setFormError(`O cupom "${code}" atingiu o limite máximo de usos.`);
      return;
    }
    if (draftSubtotal < found.minOrderValue) {
      setFormError(
        `O cupom "${code}" exige subtotal mínimo de ${formatCurrency(found.minOrderValue)}.`
      );
      return;
    }
    const computed =
      found.discountType === "percentage"
        ? Number(((draftSubtotal * found.discountValue) / 100).toFixed(2))
        : Math.min(found.discountValue, draftSubtotal);

    setDiscountAmount(String(computed));
    setAppliedCouponCode(found.code);
  }

  function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!selectedCustomer || !selectedAddress) {
      setFormError("Selecione um cliente com endereço válido.");
      return;
    }
    if (draftItems.length === 0) {
      setFormError("Adicione pelo menos um produto ao pedido.");
      return;
    }

    const res = createOrder({
      customerId: selectedCustomer.id,
      address: {
        label: selectedAddress.label,
        street: selectedAddress.street,
        number: selectedAddress.number,
        complement: selectedAddress.complement,
        neighborhood: selectedAddress.neighborhood,
        referencePoint: selectedAddress.referencePoint,
      },
      items: draftItems.map((it) => ({
        productId: it.productId,
        variationLabel: it.variationLabel || undefined,
        quantity: it.quantity,
      })),
      discountAmount: Number(discountAmount || 0),
      couponCode: appliedCouponCode,
      deliveryFee: Number(deliveryFee || 0),
      paymentMethod,
      paymentStatus,
      scheduledWindow,
      notes,
    });

    if (!res.ok) {
      setFormError(res.error || "Não foi possível criar o pedido.");
      return;
    }
    setNewOpen(false);
  }

  return (
    <AppShell
      title="Pedidos"
      subtitle="Criação manual, baixa automática de estoque e rastreio completo de auditoria"
      actions={
        <button
          type="button"
          onClick={openNewOrderModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] sm:text-sm"
        >
          <Plus className="h-4 w-4 text-[#D1B37A]" />
          <span>Novo Pedido</span>
        </button>
      }
    >
      {/* Filtros */}
      <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A665E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nº pedido, cliente, bairro ou produto..."
            className="w-full rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 py-2 pr-3 pl-9 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
        >
          <option value="todos">Todos os status</option>
          {ALL_ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_META[st].label}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
        >
          <option value="todos">Todas as formas de pagamento</option>
          {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[])
            .filter((k) => k !== ("transferencia" as never))
            .map((pm) => (
              <option key={pm} value={pm}>
                {PAYMENT_METHOD_LABELS[pm]}
              </option>
            ))}
        </select>
      </div>

      {/* Tabela / Cards responsivos */}
      {filteredOrders.length === 0 ? (
        <EmptyState
          title="Nenhum pedido encontrado"
          description="Ajuste os filtros ou crie um novo pedido manual."
          action={
            <button
              type="button"
              onClick={openNewOrderModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-4 py-2 text-sm font-semibold text-[#FFFDF9]"
            >
              <Plus className="h-4 w-4 text-[#D1B37A]" />
              Criar pedido
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const st = ORDER_STATUS_META[order.status];
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4 shadow-[0_1px_2px_rgba(28,58,47,0.04)] transition hover:border-[#B6935A]/60 sm:p-5"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-lg font-semibold text-[#1C3A2F]">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}
                      >
                        {st.label}
                      </span>
                      <span className="rounded-full bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#5A665E]">
                        {PAYMENT_METHOD_LABELS[order.paymentMethod]} •{" "}
                        {order.paymentStatus === "pago"
                          ? "Pago"
                          : order.paymentStatus === "estornado"
                            ? "Estornado"
                            : "Pendente"}
                      </span>
                    </div>

                    <p className="mt-1 text-sm font-medium text-[#1F2A24]">
                      {order.customerName}{" "}
                      <span className="text-xs font-normal text-[#5A665E]">
                        • {order.address.neighborhood} •{" "}
                        {formatDateTime(order.createdAt)}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[#5A665E]">
                      {order.items
                        .map((i) => `${i.quantity}x ${i.productName}`)
                        .join(" • ")}
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A665E]">
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3 w-3 text-[#B6935A]" />
                        Criado por: <strong>{order.createdByName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#B6935A]" />
                        Última alteração: <strong>{order.updatedByName}</strong>
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#EDE7DC] pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <span className="block text-[10px] uppercase text-[#5A665E]">
                        Total do pedido
                      </span>
                      <span className="font-serif text-xl font-bold text-[#1C3A2F]">
                        {formatCurrency(order.total)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={buildWhatsappUrl(
                          order.customerWhatsapp,
                          `Olá ${order.customerName}, atualizando sobre seu pedido ${order.orderNumber} na Veluna: status atual "${st.label}".`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE] p-2 text-[#245A43] hover:bg-[#E2F0E8]"
                        title="Enviar atualização no WhatsApp"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#D1B37A]" />
                        Gerenciar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Criar Pedido Manual */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Novo Pedido Manual"
        subtitle="A criação deduz automaticamente o estoque e envia a entrega para a fila."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateOrder} className="space-y-5">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Cliente *
              </label>
              <select
                required
                value={customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                <option value="">Selecione...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Endereço de entrega *
              </label>
              <select
                required
                value={selectedAddress?.id || ""}
                onChange={(e) => handleAddressChange(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                {selectedCustomer?.addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.neighborhood} ({a.street}, {a.number})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Itens do pedido */}
          <div className="space-y-2.5 rounded-2xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Itens do Pedido
              </span>
              <button
                type="button"
                onClick={() => {
                  const p = activeProducts[0];
                  if (!p) return;
                  setDraftItems((prev) => [
                    ...prev,
                    {
                      id: `di-${Date.now()}-${Math.random()}`,
                      productId: p.id,
                      variationLabel: p.variations[0]?.label || "",
                      quantity: 1,
                    },
                  ]);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1C3A2F]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar item
              </button>
            </div>

            {draftItems.length === 0 ? (
              <p className="text-xs text-[#5A665E]">
                Nenhum produto disponível com estoque positivo.
              </p>
            ) : (
              draftItems.map((item, idx) => {
                const prod = products.find((p) => p.id === item.productId);
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2DACB] bg-white p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <select
                      value={item.productId}
                      onChange={(e) => {
                        const nextProd = products.find(
                          (p) => p.id === e.target.value
                        );
                        setDraftItems((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? {
                                  ...d,
                                  productId: e.target.value,
                                  variationLabel:
                                    nextProd?.variations[0]?.label || "",
                                  quantity: 1,
                                }
                              : d
                          )
                        );
                      }}
                      className="rounded-lg border border-[#D8CEBC] px-2.5 py-1.5 text-xs outline-none sm:col-span-5"
                    >
                      {activeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatCurrency(p.price)} • est: {p.stockQuantity})
                        </option>
                      ))}
                    </select>

                    <select
                      value={item.variationLabel}
                      onChange={(e) =>
                        setDraftItems((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, variationLabel: e.target.value } : d
                          )
                        )
                      }
                      className="rounded-lg border border-[#D8CEBC] px-2.5 py-1.5 text-xs outline-none sm:col-span-4"
                    >
                      {prod && prod.variations.length > 0 ? (
                        prod.variations.map((v) => (
                          <option key={v.id} value={v.label}>
                            {v.label}
                          </option>
                        ))
                      ) : (
                        <option value="">Padrão</option>
                      )}
                    </select>

                    <div className="flex items-center gap-2 sm:col-span-3">
                      <input
                        type="number"
                        min={1}
                        max={prod?.stockQuantity || 1}
                        value={item.quantity}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((d, i) =>
                              i === idx
                                ? { ...d, quantity: Math.max(1, Number(e.target.value)) }
                                : d
                            )
                          )
                        }
                        className="w-16 rounded-lg border border-[#D8CEBC] px-2 py-1.5 text-center text-xs outline-none"
                      />
                      <span className="flex-1 text-right text-xs font-semibold text-[#1C3A2F]">
                        {formatCurrency((prod?.price || 0) * item.quantity)}
                      </span>
                      {draftItems.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftItems((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1 text-[#A6493D] hover:bg-[#F6E6E3]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Cupom, Desconto e Taxa */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Cupom de desconto
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Ex: BEMVINDO10"
                  className="min-w-0 flex-1 rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-xs uppercase outline-none focus:border-[#1C3A2F]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#B6935A] bg-[#F1E9DA] px-2.5 py-2 text-xs font-semibold text-[#1C3A2F]"
                >
                  <Tag className="h-3.5 w-3.5" />
                  Aplicar
                </button>
              </div>
              {appliedCouponCode ? (
                <p className="mt-1 text-[11px] text-[#225C41]">
                  Cupom {appliedCouponCode} aplicado.
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Desconto (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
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
          </div>

          {/* Pagamento e Entrega */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Forma de pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                <option value="pix">Pix</option>
                <option value="cartao_credito">Cartão de Crédito</option>
                <option value="cartao_debito">Cartão de Débito</option>
                <option value="link_pagamento">Link de Pagamento</option>
                <option value="dinheiro">Dinheiro</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Status pagamento
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                <option value="pago">Pago</option>
                <option value="pendente">Pendente (na entrega)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Janela de entrega
              </label>
              <input
                type="text"
                value={scheduledWindow}
                onChange={(e) => setScheduledWindow(e.target.value)}
                placeholder="Ex: 19h - 20h30"
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Observações do pedido
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Embalagem neutra, avisar na portaria"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          {/* Resumo Total */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl bg-[#1C3A2F] p-4 text-[#F7F4EE] sm:flex-row sm:items-center">
            <div className="space-y-0.5 text-xs text-[#E6DFD1]">
              <p>Subtotal: {formatCurrency(draftSubtotal)}</p>
              <p>
                Desconto: -{formatCurrency(Number(discountAmount || 0))} • Entrega: +
                {formatCurrency(Number(deliveryFee || 0))}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <span className="block text-[11px] text-[#D1B37A] uppercase">
                Total a cobrar
              </span>
              <span className="font-serif text-2xl font-semibold">
                {formatCurrency(draftTotal)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              Confirmar pedido e baixar estoque
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detalhes & Auditoria do Pedido */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrderId(null)}
        title={
          selectedOrder ? `Pedido ${selectedOrder.orderNumber}` : "Detalhes"
        }
        subtitle={
          selectedOrder
            ? `${selectedOrder.customerName} • Criado em ${formatDateTime(selectedOrder.createdAt)}`
            : undefined
        }
      >
        {selectedOrder ? (
          <div className="space-y-5">
            {/* Alterar status */}
            <div className="rounded-2xl border border-[#E2DACB] bg-[#F7F4EE] p-4">
              <p className="text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Atualizar Status do Pedido
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {ALL_ORDER_STATUSES.map((st) => {
                  const active = selectedOrder.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateOrderStatus(selectedOrder.id, st)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-[#1C3A2F] text-[#FFFDF9] shadow-sm"
                          : "border border-[#D8CEBC] bg-white text-[#1F2A24] hover:bg-[#EFEAE0]"
                      }`}
                    >
                      {ORDER_STATUS_META[st].label}
                    </button>
                  );
                })}
              </div>
              {selectedOrder.status !== "cancelado" ? (
                <div className="mt-3 flex items-center gap-2 border-t border-[#E2DACB] pt-3">
                  <span className="text-xs text-[#5A665E]">Pagamento:</span>
                  {(["pendente", "pago"] as PaymentStatus[]).map((ps) => (
                    <button
                      key={ps}
                      type="button"
                      onClick={() =>
                        updateOrderStatus(selectedOrder.id, selectedOrder.status, ps)
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        selectedOrder.paymentStatus === ps
                          ? "bg-[#B6935A] text-white"
                          : "border border-[#D8CEBC] bg-white text-[#5A665E]"
                      }`}
                    >
                      {ps === "pago" ? "Pago" : "Pendente"}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Itens e valores */}
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Itens
              </h3>
              <div className="mt-2 divide-y divide-[#EDE7DC] rounded-xl border border-[#E2DACB] bg-white px-3.5">
                {selectedOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#1F2A24]">
                        {item.quantity}x {item.productName}
                      </p>
                      {item.variationLabel ? (
                        <p className="text-xs text-[#5A665E]">
                          Variação: {item.variationLabel}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-semibold text-[#1C3A2F]">
                      {formatCurrency(item.totalPrice)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-2 space-y-1 text-right text-xs text-[#5A665E]">
                <p>Subtotal: {formatCurrency(selectedOrder.subtotal)}</p>
                {selectedOrder.discountAmount > 0 ? (
                  <p>
                    Desconto{selectedOrder.couponCode ? ` (${selectedOrder.couponCode})` : ""}: -
                    {formatCurrency(selectedOrder.discountAmount)}
                  </p>
                ) : null}
                <p>Entrega: {formatCurrency(selectedOrder.deliveryFee)}</p>
                <p className="text-base font-bold text-[#1C3A2F]">
                  Total: {formatCurrency(selectedOrder.total)}
                </p>
              </div>
            </div>

            {/* Endereço */}
            <div className="rounded-xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-3.5 text-xs">
              <p className="font-semibold text-[#1C3A2F]">
                Entrega — {selectedOrder.address.neighborhood} (Porto Velho)
              </p>
              <p className="mt-1 text-[#1F2A24]">
                {selectedOrder.address.street}, {selectedOrder.address.number}
                {selectedOrder.address.complement
                  ? ` — ${selectedOrder.address.complement}`
                  : ""}
              </p>
              {selectedOrder.address.referencePoint ? (
                <p className="mt-0.5 text-[#5A665E]">
                  Ref.: {selectedOrder.address.referencePoint}
                </p>
              ) : null}
            </div>

            {/* Trilha de auditoria */}
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Auditoria (quem criou e alterou)
              </h3>
              <ul className="mt-2 space-y-2">
                {selectedOrder.auditLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EDE7DC] bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#1F2A24]">{log.action}</p>
                      <p className="text-[#5A665E]">Por {log.actorName}</p>
                    </div>
                    <span className="text-[11px] text-[#5A665E]">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </Modal>
    </AppShell>
  );
}
