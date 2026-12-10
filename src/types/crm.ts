export type UserRole = "admin" | "attendant";

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface CustomerAddress {
  id: string;
  label: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  referencePoint: string;
  deliveryFeeDefault: number;
  isPrimary: boolean;
}

export interface Customer {
  id: string;
  displayName: string;
  whatsapp: string;
  addresses: CustomerAddress[];
  marketingConsent: boolean;
  marketingConsentAt?: string;
  anonymizedAt?: string;
  operationalNotes: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariation {
  id: string;
  label: string;
  sku?: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  price: number;
  cost: number; // Oculto na UI para Atendente e protegido por RLS/View no Supabase
  stockQuantity: number;
  minStock: number;
  variations: ProductVariation[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | "in"
  | "out"
  | "adjustment"
  | "order_deduction"
  | "order_return";

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderId?: string;
  createdByName: string;
  createdAt: string;
}

export type OrderStatus =
  | "novo"
  | "confirmado"
  | "separando"
  | "em_rota"
  | "entregue"
  | "cancelado";

export type PaymentMethod =
  | "pix"
  | "cartao_credito"
  | "cartao_debito"
  | "dinheiro"
  | "link_pagamento";

export type PaymentStatus = "pendente" | "pago" | "estornado";

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  variationLabel?: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  totalPrice: number;
}

export interface OrderAuditLog {
  id: string;
  action: string;
  previousStatus?: OrderStatus;
  newStatus?: OrderStatus;
  actorName: string;
  createdAt: string;
}

export interface OrderAddressSnapshot {
  label: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  referencePoint: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerWhatsapp: string;
  address: OrderAddressSnapshot;
  items: OrderItem[];
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  notes: string;
  createdBy: string;
  createdByName: string;
  updatedBy: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  auditLogs: OrderAuditLog[];
}

export type DeliveryStatus =
  | "aguardando"
  | "em_rota"
  | "entregue"
  | "tentativa_falha";

export interface Delivery {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerWhatsapp: string;
  addressLine: string;
  neighborhood: string;
  referencePoint: string;
  scheduledWindow: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  status: DeliveryStatus;
  deliveryFee: number;
  discreetPackagingConfirmed: boolean;
  notes: string;
  updatedByName: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderValue: number;
  maxUses: number | null;
  usedCount: number;
  validUntil: string;
  active: boolean;
  createdAt: string;
}

export type ExpenseCategory =
  | "embalagem_discreta"
  | "entrega"
  | "marketing"
  | "reposicao"
  | "sistema"
  | "outros";

export interface Expense {
  id: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  paymentMethod: PaymentMethod | "transferencia";
  createdByName: string;
  createdAt: string;
}

export interface DailyClosing {
  id: string;
  closingDate: string;
  totalRevenue: number;
  totalExpenses: number;
  grossProfit: number;
  ordersCount: number;
  notes: string;
  closedByName: string;
  closedAt: string;
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  description?: string;
}
