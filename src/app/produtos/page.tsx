"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownUp,
  Edit3,
  History,
  Plus,
  Search,
  Upload,
  Power,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useCrm } from "@/context/CrmContext";
import { Product, ProductVariation, StockMovementType } from "@/types/crm";
import {
  formatCurrency,
  formatDateTime,
  PRODUCT_CATEGORIES,
} from "@/lib/formatters";
import { uploadProductImage } from "@/lib/supabase/storage";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorBanner } from "@/components/ui/StateViews";

export default function ProdutosPage() {
  const {
    products,
    stockMovements,
    isAdmin,
    saveProduct,
    toggleProductActive,
    adjustStock,
  } = useCrm();

  const [tab, setTab] = useState<"catalogo" | "movimentacoes">("catalogo");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("todas");
  const [statusFilter, setStatusFilter] = useState<"todos" | "ativos" | "inativos" | "baixo">(
    "todos"
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("baixo") === "1") {
      setStatusFilter("baixo");
    }
  }, []);

  // Modal produto
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [price, setPrice] = useState("0");
  const [cost, setCost] = useState("0");
  const [stockQuantity, setStockQuantity] = useState("0");
  const [minStock, setMinStock] = useState("3");
  const [active, setActive] = useState(true);
  const [variations, setVariations] = useState<ProductVariation[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal movimentação estoque
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [movType, setMovType] = useState<Extract<StockMovementType, "in" | "out" | "adjustment">>(
    "in"
  );
  const [movQty, setMovQty] = useState("1");
  const [movReason, setMovReason] = useState("");
  const [movError, setMovError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "todas" && p.category !== categoryFilter) return false;
      if (statusFilter === "ativos" && !p.active) return false;
      if (statusFilter === "inativos" && p.active) return false;
      if (statusFilter === "baixo" && !(p.active && p.stockQuantity <= p.minStock))
        return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.variations.some((v) => v.label.toLowerCase().includes(q))
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  function openNewProduct() {
    setEditing(null);
    setName("");
    setCategory(PRODUCT_CATEGORIES[0]);
    setDescription("");
    setImageUrl("");
    setPrice("");
    setCost("");
    setStockQuantity("0");
    setMinStock("3");
    setActive(true);
    setVariations([{ id: `v-${Date.now()}`, label: "Padrão", sku: "" }]);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditProduct(p: Product) {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setDescription(p.description);
    setImageUrl(p.imageUrl);
    setPrice(String(p.price));
    setCost(String(p.cost));
    setStockQuantity(String(p.stockQuantity));
    setMinStock(String(p.minStock));
    setActive(p.active);
    setVariations(p.variations.length > 0 ? p.variations.map((v) => ({ ...v })) : []);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const url = await uploadProductImage(file);
      setImageUrl(url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setUploading(false);
    }
  }

  function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsedPrice = Number(price);
    const parsedCost = Number(cost || 0);
    const parsedStock = Number(stockQuantity);
    const parsedMin = Number(minStock);

    if (!name.trim()) {
      setFormError("Informe o nome do produto.");
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError("Informe um preço de venda válido maior que zero.");
      return;
    }
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      setFormError("O estoque não pode ser negativo.");
      return;
    }

    const cleanVariations = variations.filter((v) => v.label.trim());

    const res = saveProduct(
      {
        name: name.trim(),
        category,
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        price: parsedPrice,
        cost: isAdmin ? Math.max(0, parsedCost) : editing?.cost || 0,
        stockQuantity: Math.floor(parsedStock),
        minStock: Math.max(0, Math.floor(parsedMin || 0)),
        variations: cleanVariations,
        active,
      },
      editing?.id
    );

    if (!res.ok) {
      setFormError(res.error || "Erro ao salvar produto.");
      return;
    }
    setFormOpen(false);
  }

  function handleStockAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!stockModalProduct) return;
    setMovError(null);
    const qty = Math.floor(Number(movQty));
    const res = adjustStock(stockModalProduct.id, movType, qty, movReason);
    if (!res.ok) {
      setMovError(res.error || "Não foi possível movimentar o estoque.");
      return;
    }
    setStockModalProduct(null);
    setMovReason("");
    setMovQty("1");
  }

  return (
    <AppShell
      title="Produtos & Estoque"
      subtitle="Catálogo discreto, variações, controle de mínimo e histórico de movimentações"
      actions={
        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] sm:text-sm"
        >
          <Plus className="h-4 w-4 text-[#D1B37A]" />
          <span>Novo Produto</span>
        </button>
      }
    >
      {/* Abas */}
      <div className="mb-5 flex gap-2 border-b border-[#E2DACB]">
        <button
          type="button"
          onClick={() => setTab("catalogo")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === "catalogo"
              ? "border-[#1C3A2F] text-[#1C3A2F]"
              : "border-transparent text-[#5A665E] hover:text-[#1C3A2F]"
          }`}
        >
          Catálogo ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("movimentacoes")}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === "movimentacoes"
              ? "border-[#1C3A2F] text-[#1C3A2F]"
              : "border-transparent text-[#5A665E] hover:text-[#1C3A2F]"
          }`}
        >
          <History className="h-4 w-4" />
          Movimentações ({stockMovements.length})
        </button>
      </div>

      {tab === "catalogo" ? (
        <>
          {/* Filtros */}
          <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-4 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A665E]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar produto, aroma ou variação..."
                className="w-full rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 py-2 pr-3 pl-9 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
            >
              <option value="todas">Todas as categorias</option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "todos" | "ativos" | "inativos" | "baixo"
                )
              }
              className="rounded-xl border border-[#D8CEBC] bg-[#F7F4EE]/60 px-3 py-2 text-sm outline-none focus:border-[#1C3A2F] focus:bg-white"
            >
              <option value="todos">Todos os status</option>
              <option value="ativos">Somente ativos</option>
              <option value="inativos">Somente inativos</option>
              <option value="baixo">Alerta de estoque baixo</option>
            </select>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              title="Nenhum produto encontrado"
              description="Altere os filtros ou adicione um novo item ao catálogo."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const isLow = product.active && product.stockQuantity <= product.minStock;
                const marginPct =
                  isAdmin && product.price > 0
                    ? Math.round(((product.price - product.cost) / product.price) * 100)
                    : null;

                return (
                  <div
                    key={product.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-[#FFFDF9] shadow-[0_1px_2px_rgba(28,58,47,0.04)] ${
                      product.active ? "border-[#E2DACB]" : "border-[#D8CEBC] opacity-75"
                    }`}
                  >
                    <div className="flex gap-4 p-4">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E2DACB] bg-[#1C3A2F]">
                        {product.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-serif text-xs text-[#D1B37A]">
                            Veluna
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#9B7B47]">
                            {product.category}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              product.active
                                ? "bg-[#E2F0E8] text-[#225C41]"
                                : "bg-[#EFEAE0] text-[#5A665E]"
                            }`}
                          >
                            {product.active ? "Ativo" : "Inativo"}
                          </span>
                        </div>
                        <h3 className="mt-1 line-clamp-2 font-serif text-lg leading-snug font-semibold text-[#1C3A2F]">
                          {product.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-[#5A665E]">
                          {product.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-auto border-t border-[#EDE7DC] bg-[#F7F4EE]/50 px-4 py-3.5">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <span className="block text-[10px] uppercase text-[#5A665E]">
                            Preço de venda
                          </span>
                          <span className="text-lg font-bold text-[#1C3A2F]">
                            {formatCurrency(product.price)}
                          </span>
                          {isAdmin ? (
                            <span className="ml-2 text-[11px] text-[#5A665E]">
                              Custo {formatCurrency(product.cost)} ({marginPct}%)
                            </span>
                          ) : null}
                        </div>

                        <div className="text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isLow
                                ? "border border-[#E5D3A8] bg-[#FAF4E6] text-[#8E6520]"
                                : "bg-[#E6EFEA] text-[#1C3A2F]"
                            }`}
                          >
                            {isLow ? <AlertTriangle className="h-3 w-3" /> : null}
                            {product.stockQuantity} un.
                          </span>
                          <span className="mt-0.5 block text-[10px] text-[#5A665E]">
                            Mín: {product.minStock}
                          </span>
                        </div>
                      </div>

                      {product.variations.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {product.variations.map((v) => (
                            <span
                              key={v.id}
                              className="rounded-md border border-[#E2DACB] bg-white px-2 py-0.5 text-[11px] text-[#5A665E]"
                            >
                              {v.label}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStockModalProduct(product);
                            setMovType("in");
                            setMovQty("1");
                            setMovReason("");
                            setMovError(null);
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1C3A2F] px-3 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
                        >
                          <ArrowDownUp className="h-3.5 w-3.5 text-[#D1B37A]" />
                          Movimentar
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProduct(product)}
                          className="rounded-xl border border-[#D8CEBC] bg-white p-2 text-[#1C3A2F] hover:bg-[#EFEAE0]"
                          title="Editar produto"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductActive(product.id)}
                          className="rounded-xl border border-[#D8CEBC] bg-white p-2 text-[#5A665E] hover:bg-[#EFEAE0] hover:text-[#1C3A2F]"
                          title={product.active ? "Desativar" : "Reativar"}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Aba de histórico de movimentações */
        <div className="rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5">
          {stockMovements.length === 0 ? (
            <EmptyState
              title="Sem movimentações de estoque"
              description="Entradas, saídas manuais e baixas de pedidos serão registradas aqui."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2DACB] text-xs uppercase text-[#5A665E]">
                    <th className="pb-2.5 font-semibold">Data</th>
                    <th className="pb-2.5 font-semibold">Produto</th>
                    <th className="pb-2.5 font-semibold">Tipo</th>
                    <th className="pb-2.5 font-semibold">Saldo</th>
                    <th className="pb-2.5 font-semibold">Motivo</th>
                    <th className="pb-2.5 font-semibold">Responsável</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE7DC]">
                  {stockMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F7F4EE]/50">
                      <td className="py-3 text-xs text-[#5A665E]">
                        {formatDateTime(m.createdAt)}
                      </td>
                      <td className="py-3 font-medium text-[#1C3A2F]">
                        {m.productName}
                      </td>
                      <td className="py-3 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            m.type === "in" || m.type === "order_return"
                              ? "bg-[#E2F0E8] text-[#225C41]"
                              : m.type === "adjustment"
                                ? "bg-[#F5EEDB] text-[#8E6520]"
                                : "bg-[#F6E6E3] text-[#943E33]"
                          }`}
                        >
                          {m.type === "in"
                            ? `+${m.quantity} Entrada`
                            : m.type === "order_return"
                              ? `+${m.quantity} Estorno`
                              : m.type === "order_deduction"
                                ? `-${m.quantity} Pedido`
                                : m.type === "out"
                                  ? `-${m.quantity} Saída`
                                  : `Ajuste`}
                        </span>
                      </td>
                      <td className="py-3 text-xs text-[#5A665E]">
                        {m.previousStock} →{" "}
                        <strong className="text-[#1C3A2F]">{m.newStock}</strong>
                      </td>
                      <td className="py-3 text-xs text-[#5A665E]">{m.reason}</td>
                      <td className="py-3 text-xs text-[#5A665E]">{m.createdByName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Criar/Editar Produto */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Editar Produto" : "Novo Produto"}
        subtitle="Fotos podem ser enviadas ao Supabase Storage ou inseridas via URL."
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Nome do produto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Óleo de Massagem Botânico Sândalo"
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Categoria *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Foto do produto
              </label>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-[#F7F4EE] px-3 py-2 text-xs font-semibold text-[#1C3A2F] hover:bg-[#EFEAE0]">
                  <Upload className="h-3.5 w-3.5 text-[#B6935A]" />
                  {uploading ? "Enviando..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="ou cole URL da imagem"
                  className="min-w-0 flex-1 rounded-xl border border-[#D8CEBC] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#1C3A2F]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Descrição
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição discreta, notas aromáticas, material, volume..."
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Preço (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>

            {isAdmin ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                  Custo (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
                />
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Estoque *
              </label>
              <input
                type="number"
                min="0"
                required
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
                Estoque mínimo
              </label>
              <input
                type="number"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
              />
            </div>
          </div>

          {/* Variações */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1C3A2F]">
                Variações (aroma, cor, tamanho)
              </span>
              <button
                type="button"
                onClick={() =>
                  setVariations((prev) => [
                    ...prev,
                    { id: `v-${Date.now()}`, label: "", sku: "" },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1C3A2F]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar variação
              </button>
            </div>
            {variations.map((v, idx) => (
              <div key={v.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={v.label}
                  onChange={(e) =>
                    setVariations((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Ex: Sândalo 120ml"
                  className="flex-1 rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F]"
                />
                <input
                  type="text"
                  value={v.sku || ""}
                  onChange={(e) =>
                    setVariations((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, sku: e.target.value } : item
                      )
                    )
                  }
                  placeholder="SKU (opcional)"
                  className="w-28 rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1C3A2F]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setVariations((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded p-1.5 text-[#A6493D] hover:bg-[#F6E6E3]"
                  aria-label="Remover variação"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#1F2A24]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-[#1C3A2F]"
            />
            Produto ativo e disponível para novos pedidos
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              {editing ? "Salvar produto" : "Cadastrar produto"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Movimentação de Estoque */}
      <Modal
        open={Boolean(stockModalProduct)}
        onClose={() => setStockModalProduct(null)}
        title="Movimentar Estoque"
        subtitle={
          stockModalProduct
            ? `${stockModalProduct.name} — Saldo atual: ${stockModalProduct.stockQuantity} un.`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleStockAdjust} className="space-y-4">
          {movError ? <ErrorBanner message={movError} /> : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Tipo de movimentação
            </label>
            <select
              value={movType}
              onChange={(e) =>
                setMovType(
                  e.target.value as Extract<
                    StockMovementType,
                    "in" | "out" | "adjustment"
                  >
                )
              }
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            >
              <option value="in">Entrada (Reposição)</option>
              <option value="out">Saída manual (Avaria / Brinde)</option>
              <option value="adjustment">Ajuste para saldo exato</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              {movType === "adjustment" ? "Novo saldo exato *" : "Quantidade *"}
            </label>
            <input
              type="number"
              min={movType === "adjustment" ? "0" : "1"}
              required
              value={movQty}
              onChange={(e) => setMovQty(e.target.value)}
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1C3A2F]">
              Motivo *
            </label>
            <input
              type="text"
              required
              value={movReason}
              onChange={(e) => setMovReason(e.target.value)}
              placeholder="Ex: Reposição fornecedor NF 4520"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm outline-none focus:border-[#1C3A2F]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStockModalProduct(null)}
              className="rounded-xl border border-[#D8CEBC] px-4 py-2 text-sm font-medium text-[#5A665E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1C3A2F] px-5 py-2 text-sm font-semibold text-[#FFFDF9] hover:bg-[#264D3E]"
            >
              Confirmar
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
