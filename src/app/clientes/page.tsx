"use client";

import React, { useMemo, useState } from "react";
import {
  MapPin,
  MessageCircle,
  Plus,
  Search,
  ShieldAlert,
  History,
  Edit3,
  Trash2,
  Download,
  UserX,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import { Customer, CustomerAddress } from "@/types/crm";
import {
  buildWhatsappUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatWhatsappDisplay,
  ORDER_STATUS_META,
  PORTO_VELHO_NEIGHBORHOODS,
} from "@/lib/formatters";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorBanner } from "@/components/ui/StateViews";

function emptyAddress(): CustomerAddress {
  return {
    id: `addr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: "Residência",
    street: "",
    number: "",
    complement: "",
    neighborhood: "Olaria",
    referencePoint: "",
    deliveryFeeDefault: 10,
    isPrimary: true,
  };
}

export default function ClientesPage() {
  const { customers, orders, isAdmin, saveCustomer, anonymizeCustomer } = useCrm();

  const [search, setSearch] = useState("");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState("todos");
  const [consentFilter, setConsentFilter] = useState<"todos" | "sim" | "nao">("todos");

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [confirmAnonymize, setConfirmAnonymize] = useState<Customer | null>(null);

  // Form state
  const [displayName, setDisplayName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [operationalNotes, setOperationalNotes] = useState("");
  const [addresses, setAddresses] = useState<CustomerAddress[]>([emptyAddress()]);
  const [formError, setFormError] = useState<string | null>(null);

  // Calcula métricas por cliente (histórico, total gasto, última compra)
  const customerStats = useMemo(() => {
    const map = new Map<
      string,
      { orderCount: number; totalSpent: number; lastOrderAt: string | null }
    >();
    for (const c of customers) {
      const custOrders = orders.filter(
        (o) => o.customerId === c.id && o.status !== "cancelado"
      );
      const totalSpent = custOrders.reduce((acc, o) => acc + o.total, 0);
      const sorted = [...custOrders].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      map.set(c.id, {
        orderCount: custOrders.length,
        totalSpent,
        lastOrderAt: sorted[0]?.createdAt ?? null,
      });
    }
    return map;
  }, [customers, orders]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (consentFilter === "sim" && !c.marketingConsent) return false;
      if (consentFilter === "nao" && c.marketingConsent) return false;
      if (
        neighborhoodFilter !== "todos" &&
        !c.addresses.some((a) => a.neighborhood === neighborhoodFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const inName = c.displayName.toLowerCase().includes(q);
      const inPhone = c.whatsapp.replace(/\D/g, "").includes(q.replace(/\D/g, "") || q);
      const inAddr = c.addresses.some(
        (a) =>
          a.neighborhood.toLowerCase().includes(q) ||
          a.street.toLowerCase().includes(q) ||
          a.referencePoint.toLowerCase().includes(q)
      );
      return inName || inPhone || inAddr;
    });
  }, [customers, search, neighborhoodFilter, consentFilter]);

  function openNewModal() {
    setEditingCustomer(null);
    setDisplayName("");
    setWhatsapp("");
    setMarketingConsent(false);
    setOperationalNotes("");
    setAddresses([emptyAddress()]);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(customer: Customer) {
    setEditingCustomer(customer);
    setDisplayName(customer.displayName);
    setWhatsapp(customer.whatsapp);
    setMarketingConsent(customer.marketingConsent);
    setOperationalNotes(customer.operationalNotes);
    setAddresses(
      customer.addresses.length > 0 ? customer.addresses.map((a) => ({ ...a })) : [emptyAddress()]
    );
    setFormError(null);
    setFormOpen(true);
  }

  function updateAddressField(
    idx: number,
    field: keyof CustomerAddress,
    value: string | number | boolean
  ) {
    setAddresses((prev) =>
      prev.map((addr, i) => {
        if (field === "isPrimary" && value === true) {
          return { ...addr, isPrimary: i === idx };
        }
        if (i !== idx) return addr;
        if (field === "neighborhood" && typeof value === "string") {
          const found = PORTO_VELHO_NEIGHBORHOODS.find((n) => n.name === value);
          return {
            ...addr,
            neighborhood: value,
            deliveryFeeDefault: found ? found.defaultFee : addr.deliveryFeeDefault,
          };
        }
        return { ...addr, [field]: value };
      })
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const digits = whatsapp.replace(/\D/g, "");
    if (!displayName.trim()) {
      setFormError("Informe o nome ou apelido do cliente.");
      return;
    }
    if (digits.length < 10) {
      setFormError("Informe um número de WhatsApp válido com DDD (ex: 69 99999-0000).");
      return;
    }
    const validAddresses = addresses.filter((a) => a.street.trim() && a.neighborhood.trim());
    if (validAddresses.length === 0) {
      setFormError("Adicione pelo menos um endereço completo (rua e bairro).");
      return;
    }
    if (!validAddresses.some((a) => a.isPrimary)) {
      validAddresses[0].isPrimary = true;
    }

    saveCustomer(
      {
        displayName: displayName.trim(),
        whatsapp: digits,
        marketingConsent,
        operationalNotes: operationalNotes.trim(),
        addresses: validAddresses,
      },
      editingCustomer?.id
    );
    setFormOpen(false);
  }

  const historyOrders = useMemo(() => {
    if (!historyCustomer) return [];
    return orders.filter((o) => o.customerId === historyCustomer.id);
  }, [historyCustomer, orders]);

  function exportCustomerDataLgpd(customer: Customer) {
    const custOrders = orders.filter((o) => o.customerId === customer.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      controller: "Veluna — Porto Velho, RO",
      legalBasis: "LGPD (Lei nº 13.709/2018) — Art. 18 (Acesso e Portabilidade)",
      customer: {
        id: customer.id,
        displayName: customer.displayName,
        whatsapp: customer.whatsapp,
        marketingConsent: customer.marketingConsent,
        marketingConsentAt: customer.marketingConsentAt || null,
        operationalNotes: customer.operationalNotes,
        addresses: customer.addresses,
        createdAt: customer.createdAt,
      },
      orders: custOrders.map((o) => ({
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        status: o.status,
        total: o.total,
        paymentMethod: o.paymentMethod,
        neighborhood: o.address.neighborhood,
        items: o.items.map((i) => ({
          productName: i.productName,
          variationLabel: i.variationLabel || null,
          quantity: i.quantity,
          totalPrice: i.totalPrice,
        })),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lgpd-dados-${customer.displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      title="Clientes"
      subtitle="Cadastro discreto, endereços em Porto Velho e histórico de compras"
      actions={
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] sm:text-sm"
        >
          <Plus className="h-4 w-4 text-[#D1B37A]" />
          <span>Novo Cliente</span>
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
            placeholder="Buscar nome, apelido, WhatsApp ou rua..."
            className="w-full rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 py-2 pr-3 pl-9 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
          />
        </div>

        <select
          value={neighborhoodFilter}
          onChange={(e) => setNeighborhoodFilter(e.target.value)}
          className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
        >
          <option value="todos">Todos os bairros (Porto Velho)</option>
          {PORTO_VELHO_NEIGHBORHOODS.map((n) => (
            <option key={n.name} value={n.name}>
              {n.name}
            </option>
          ))}
        </select>

        <select
          value={consentFilter}
          onChange={(e) => setConsentFilter(e.target.value as "todos" | "sim" | "nao")}
          className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
        >
          <option value="todos">Consentimento marketing: Todos</option>
          <option value="sim">Com consentimento de marketing</option>
          <option value="nao">Sem consentimento (somente entrega)</option>
        </select>
      </div>

      {/* Lista de clientes */}
      {filteredCustomers.length === 0 ? (
        <EmptyState
          title="Nenhum cliente encontrado"
          description="Ajuste os filtros de busca ou cadastre um novo cliente."
          action={
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-4 py-2 text-sm font-semibold text-[#FFFDF9]"
            >
              <Plus className="h-4 w-4 text-[#D1B37A]" />
              Cadastrar cliente
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredCustomers.map((customer) => {
            const stats = customerStats.get(customer.id) || {
              orderCount: 0,
              totalSpent: 0,
              lastOrderAt: null,
            };
            const primaryAddr =
              customer.addresses.find((a) => a.isPrimary) || customer.addresses[0];

            return (
              <div
                key={customer.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5 shadow-[0_1px_2px_rgba(28,58,47,0.04)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-[#1C3A2F]">
                        {customer.displayName}
                      </h3>
                      <p className="text-xs text-[#5A665E]">
                        {customer.anonymizedAt
                          ? `Anonimizado em ${formatDateTime(customer.anonymizedAt)}`
                          : formatWhatsappDisplay(customer.whatsapp)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          customer.anonymizedAt
                            ? "border border-[#D8CEBC] bg-[#EFEAE0] text-[#5A665E]"
                            : customer.marketingConsent
                              ? "border border-[#B8DAC7] bg-[#E2F0E8] text-[#225C41]"
                              : "border border-[#D8CEBC] bg-[#EFEAE0] text-[#5A665E]"
                        }`}
                      >
                        {customer.anonymizedAt
                          ? "Anonimizado (LGPD)"
                          : customer.marketingConsent
                            ? "Marketing autorizado"
                            : "Sem marketing"}
                      </span>
                      {!customer.anonymizedAt && customer.marketingConsentAt ? (
                        <span className="mt-0.5 block text-[10px] text-[#5A665E]">
                          Reg.: {formatDateTime(customer.marketingConsentAt)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {primaryAddr ? (
                    <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F7F4EE] p-3 text-xs text-[#1F2A24]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B6935A]" />
                      <div>
                        <p className="font-medium">
                          {primaryAddr.street}, {primaryAddr.number}
                          {primaryAddr.complement ? ` — ${primaryAddr.complement}` : ""}
                        </p>
                        <p className="text-[#5A665E]">
                          Bairro {primaryAddr.neighborhood}
                          {primaryAddr.referencePoint
                            ? ` • Ref.: ${primaryAddr.referencePoint}`
                            : ""}
                        </p>
                        {customer.addresses.length > 1 ? (
                          <p className="mt-0.5 text-[11px] text-[#9B7B47]">
                            +{customer.addresses.length - 1} endereço(s) cadastrado(s)
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {customer.operationalNotes ? (
                    <p className="mt-3 text-xs text-[#5A665E]">
                      <span className="font-semibold text-[#1C3A2F]">Obs.:</span>{" "}
                      {customer.operationalNotes}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 border-t border-[#EDE7DC] pt-3.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#F7F4EE]/80 px-2 py-1.5">
                      <span className="block text-[10px] uppercase text-[#5A665E]">
                        Pedidos
                      </span>
                      <span className="text-sm font-semibold text-[#1C3A2F]">
                        {stats.orderCount}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F7F4EE]/80 px-2 py-1.5">
                      <span className="block text-[10px] uppercase text-[#5A665E]">
                        Total gasto
                      </span>
                      <span className="text-sm font-semibold text-[#1C3A2F]">
                        {formatCurrency(stats.totalSpent)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F7F4EE]/80 px-2 py-1.5">
                      <span className="block text-[10px] uppercase text-[#5A665E]">
                        Última compra
                      </span>
                      <span className="text-xs font-semibold text-[#1C3A2F]">
                        {stats.lastOrderAt ? formatDate(stats.lastOrderAt) : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {!customer.anonymizedAt ? (
                      <a
                        href={buildWhatsappUrl(
                          customer.whatsapp,
                          `Olá ${customer.displayName}, aqui é da Veluna. Como podemos ajudar hoje?`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#245A43] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1C3A2F]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setHistoryCustomer(customer)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#1C3A2F] transition hover:bg-[#EFEAE0]"
                    >
                      <History className="h-3.5 w-3.5 text-[#B6935A]" />
                      Histórico
                    </button>
                    {!customer.anonymizedAt ? (
                      <button
                        type="button"
                        onClick={() => openEditModal(customer)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#1C3A2F] transition hover:bg-[#EFEAE0]"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[#B6935A]" />
                        Editar
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Cadastro / Edição de Cliente */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCustomer ? "Editar Cliente" : "Novo Cliente"}
        subtitle="Armazene apenas informações operacionais necessárias para entrega discreta."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div className="flex items-start gap-2.5 rounded-xl border border-[#E2DACB] bg-[#F7F4EE] p-3 text-xs text-[#5A665E]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B6935A]" />
            <span>
              <strong>Política de privacidade:</strong> utilize nome ou apelido e evite
              registrar preferências íntimas desnecessárias nas observações.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Nome ou apelido *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ex: Mariana S."
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                WhatsApp (com DDD) *
              </label>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="69 99234-1122"
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
          </div>

          {/* Endereços */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Endereços em Porto Velho
              </span>
              <button
                type="button"
                onClick={() =>
                  setAddresses((prev) => [
                    ...prev,
                    { ...emptyAddress(), label: "Outro", isPrimary: false },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1C3A2F] hover:text-[#9B7B47]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar endereço
              </button>
            </div>

            {addresses.map((addr, idx) => (
              <div
                key={addr.id}
                className="space-y-3 rounded-xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={addr.label}
                      onChange={(e) => updateAddressField(idx, "label", e.target.value)}
                      placeholder="Rótulo (Casa, Trabalho)"
                      className="w-36 rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1 text-xs font-medium outline-none focus:border-[#1C3A2F]"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-[#5A665E]">
                      <input
                        type="radio"
                        name="primaryAddress"
                        checked={addr.isPrimary}
                        onChange={() => updateAddressField(idx, "isPrimary", true)}
                      />
                      Principal
                    </label>
                  </div>
                  {addresses.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setAddresses((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1 text-[#A6493D] hover:bg-[#F6E6E3]"
                      aria-label="Remover endereço"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={addr.street}
                    onChange={(e) => updateAddressField(idx, "street", e.target.value)}
                    placeholder="Rua / Avenida *"
                    className="rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F] sm:col-span-2"
                  />
                  <input
                    type="text"
                    required
                    value={addr.number}
                    onChange={(e) => updateAddressField(idx, "number", e.target.value)}
                    placeholder="Número *"
                    className="rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={addr.complement || ""}
                    onChange={(e) =>
                      updateAddressField(idx, "complement", e.target.value)
                    }
                    placeholder="Complemento (Apto, Bloco...)"
                    className="rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F]"
                  />
                  <select
                    value={addr.neighborhood}
                    onChange={(e) =>
                      updateAddressField(idx, "neighborhood", e.target.value)
                    }
                    className="rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F]"
                  >
                    {PORTO_VELHO_NEIGHBORHOODS.map((n) => (
                      <option key={n.name} value={n.name}>
                        {n.name} (taxa sug. {formatCurrency(n.defaultFee)})
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={addr.referencePoint}
                  onChange={(e) =>
                    updateAddressField(idx, "referencePoint", e.target.value)
                  }
                  placeholder="Ponto de referência para a entrega"
                  className="w-full rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F]"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Observações operacionais (horário, portaria, embalagem)
            </label>
            <textarea
              rows={2}
              value={operationalNotes}
              onChange={(e) => setOperationalNotes(e.target.value)}
              placeholder="Ex: Entregar após 18h30. Deixar na portaria em embalagem neutra."
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#E2DACB] bg-[#FFFDF9] p-3 text-xs text-[#1F2A24]">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1C3A2F]"
            />
            <span>
              <strong>Consentimento para marketing:</strong> cliente autorizou receber
              cupons e avisos discretos de novidades/recompra no WhatsApp.
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E] hover:bg-[#EFEAE0]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              {editingCustomer ? "Salvar alterações" : "Cadastrar cliente"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Histórico do Cliente */}
      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={
          historyCustomer ? `Histórico — ${historyCustomer.displayName}` : "Histórico"
        }
        subtitle={
          historyCustomer ? formatWhatsappDisplay(historyCustomer.whatsapp) : undefined
        }
      >
        {historyCustomer ? (
          <div className="space-y-4">
            {isAdmin && !historyCustomer.anonymizedAt ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2DACB] bg-[#F7F4EE] p-3">
                <div className="text-xs text-[#5A665E]">
                  <strong className="text-[#1C3A2F]">Direitos do Titular (LGPD)</strong>
                  {historyCustomer.marketingConsentAt ? (
                    <span className="block text-[11px]">
                      Consentimento registrado em{" "}
                      {formatDateTime(historyCustomer.marketingConsentAt)}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => exportCustomerDataLgpd(historyCustomer)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C3A2F] hover:bg-[#EFEAE0]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#B6935A]" />
                    Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAnonymize(historyCustomer)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5C2BC] bg-[#FBF2F0] px-2.5 py-1.5 text-xs font-semibold text-[#943E33] hover:bg-[#F6E6E3]"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Anonimizar (LGPD)
                  </button>
                </div>
              </div>
            ) : null}

            {historyOrders.length === 0 ? (
              <EmptyState
                title="Sem pedidos registrados"
                description="Este cliente ainda não possui pedidos no histórico."
              />
            ) : (
              <div className="space-y-3">
                {historyOrders.map((ord) => {
                  const st = ORDER_STATUS_META[ord.status];
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[#E2DACB] bg-[#F7F4EE]/60 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#1C3A2F]">
                          {ord.orderNumber} • {formatDate(ord.createdAt)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-[#5A665E]">
                        {ord.items.map((item) => (
                          <li key={item.id}>
                            {item.quantity}x {item.productName}
                            {item.variationLabel ? ` (${item.variationLabel})` : ""}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 flex items-center justify-between border-t border-[#E2DACB] pt-2 text-xs">
                        <span className="text-[#5A665E]">
                          Bairro: {ord.address.neighborhood}
                        </span>
                        <span className="font-semibold text-[#1C3A2F]">
                          {formatCurrency(ord.total)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Modal Confirmação de Anonimização LGPD */}
      <Modal
        open={Boolean(confirmAnonymize)}
        onClose={() => setConfirmAnonymize(null)}
        title="Anonimizar dados do cliente (LGPD)"
        subtitle="Ação irreversível conforme Art. 18 da LGPD."
        maxWidthClass="max-w-md"
      >
        {confirmAnonymize ? (
          <div className="space-y-4">
            <p className="text-sm text-[#1F2A24]">
              Tem certeza que deseja anonimizar os dados pessoais de{" "}
              <strong>{confirmAnonymize.displayName}</strong>?
            </p>
            <div className="rounded-xl border border-[#E5C2BC] bg-[#FBF2F0] p-3 text-xs text-[#8F3A2F]">
              Serão removidos permanentemente: <strong>nome/apelido, WhatsApp, endereços, ponto de referência e observações</strong>. Os valores e itens dos pedidos continuam preservados de forma anônima para controle financeiro e de estoque.
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAnonymize(null)}
                className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  anonymizeCustomer(confirmAnonymize.id);
                  setConfirmAnonymize(null);
                  setHistoryCustomer(null);
                }}
                className="rounded-xl bg-[#943E33] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7D3329]"
              >
                Confirmar anonimização
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AppShell>
  );
}
