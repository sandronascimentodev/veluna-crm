import {
  DeliveryStatus,
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
} from "@/types/crm";

export const PORTO_VELHO_NEIGHBORHOODS = [
  { name: "Olaria", defaultFee: 10 },
  { name: "Centro", defaultFee: 10 },
  { name: "Arigolândia", defaultFee: 10 },
  { name: "Caiari", defaultFee: 10 },
  { name: "Baixa da União", defaultFee: 12 },
  { name: "São João Bosco", defaultFee: 12 },
  { name: "Pedrinhas", defaultFee: 12 },
  { name: "Nossa Senhora das Graças", defaultFee: 12 },
  { name: "Liberdade", defaultFee: 12 },
  { name: "Nova Porto Velho", defaultFee: 14 },
  { name: "Embratel", defaultFee: 14 },
  { name: "Flodoardo Pontes Pinto", defaultFee: 15 },
  { name: "Rio Madeira", defaultFee: 15 },
  { name: "Costa e Silva", defaultFee: 15 },
  { name: "Areal", defaultFee: 14 },
  { name: "Lagoa", defaultFee: 16 },
  { name: "Agenor de Carvalho", defaultFee: 16 },
  { name: "Igarapé", defaultFee: 16 },
  { name: "Teixeirão", defaultFee: 18 },
  { name: "Escola de Polícia", defaultFee: 18 },
  { name: "Cohab Floresta", defaultFee: 18 },
  { name: "Caladinho", defaultFee: 18 },
  { name: "JK", defaultFee: 20 },
  { name: "Ulisses Guimarães", defaultFee: 22 },
];

export const PRODUCT_CATEGORIES = [
  "Óleos & Massagem",
  "Aromaterapia & Ambiente",
  "Autocuidado Íntimo",
  "Acessórios Wellness",
  "Kits Presenteáveis",
  "Cosmética Sensorial",
];

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function sanitizeWhatsapp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("55")) return digits;
  return `55${digits}`;
}

export function buildWhatsappUrl(phone: string, message?: string): string {
  const clean = sanitizeWhatsapp(phone);
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${clean}${text}`;
}

export function formatWhatsappDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^55/, "");
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; className: string }
> = {
  novo: {
    label: "Novo",
    className: "bg-[#EFEAE0] text-[#1F2A24] border border-[#D8CEBC]",
  },
  confirmado: {
    label: "Confirmado",
    className: "bg-[#E6EFEA] text-[#1C3A2F] border border-[#C3D8CE]",
  },
  separando: {
    label: "Separando",
    className: "bg-[#F5EEDB] text-[#8E6520] border border-[#E5D3A8]",
  },
  em_rota: {
    label: "Em rota",
    className: "bg-[#E4EEF2] text-[#235469] border border-[#BFD6E0]",
  },
  entregue: {
    label: "Entregue",
    className: "bg-[#E2F0E8] text-[#225C41] border border-[#B8DAC7]",
  },
  cancelado: {
    label: "Cancelado",
    className: "bg-[#F6E6E3] text-[#943E33] border border-[#E5C2BC]",
  },
};

export const DELIVERY_STATUS_META: Record<
  DeliveryStatus,
  { label: string; className: string }
> = {
  aguardando: {
    label: "Aguardando saída",
    className: "bg-[#F5EEDB] text-[#8E6520] border border-[#E5D3A8]",
  },
  em_rota: {
    label: "Em rota",
    className: "bg-[#E4EEF2] text-[#235469] border border-[#BFD6E0]",
  },
  entregue: {
    label: "Entregue",
    className: "bg-[#E2F0E8] text-[#225C41] border border-[#B8DAC7]",
  },
  tentativa_falha: {
    label: "Tentativa sem sucesso",
    className: "bg-[#F6E6E3] text-[#943E33] border border-[#E5C2BC]",
  },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod | "transferencia", string> = {
  pix: "Pix",
  cartao_credito: "Cartão de Crédito",
  cartao_debito: "Cartão de Débito",
  dinheiro: "Dinheiro",
  link_pagamento: "Link de Pagamento",
  transferencia: "Transferência",
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  embalagem_discreta: "Embalagem Discreta",
  entrega: "Custos de Entrega",
  marketing: "Marketing & Anúncios",
  reposicao: "Reposição de Estoque",
  sistema: "Sistema & Ferramentas",
  outros: "Outros",
};
