"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Coupon,
  Customer,
  DailyClosing,
  Delivery,
  DeliveryStatus,
  Expense,
  Order,
  OrderAddressSnapshot,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  StockMovement,
  StockMovementType,
  ToastMessage,
  UserProfile,
} from "@/types/crm";
import {
  DEMO_USERS,
  INITIAL_COUPONS,
  INITIAL_CUSTOMERS,
  INITIAL_DAILY_CLOSINGS,
  INITIAL_DELIVERIES,
  INITIAL_EXPENSES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_MOVEMENTS,
} from "@/lib/demo-data";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  addExpenseSupabase,
  adjustStockSupabase,
  anonymizeCustomerSupabase,
  closeDaySupabase,
  createOrderSupabase,
  fetchAllCrmData,
  saveCouponSupabase,
  saveCustomerSupabase,
  saveProductSupabase,
  updateDeliverySupabase,
  updateOrderStatusSupabase,
} from "@/lib/supabase/repository";

const STORAGE_KEY_DATA = "veluna_crm_data_v1";
const STORAGE_KEY_USER = "veluna_crm_user_v1";

interface PersistedState {
  customers: Customer[];
  products: Product[];
  stockMovements: StockMovement[];
  orders: Order[];
  deliveries: Delivery[];
  coupons: Coupon[];
  expenses: Expense[];
  dailyClosings: DailyClosing[];
}

export interface CreateOrderInput {
  customerId: string;
  address: OrderAddressSnapshot;
  items: {
    productId: string;
    variationLabel?: string;
    quantity: number;
  }[];
  discountAmount: number;
  couponCode?: string;
  deliveryFee: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  scheduledWindow: string;
  notes?: string;
}

interface CrmContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  error: string | null;
  isDemoMode: boolean;
  isAdmin: boolean;
  customers: Customer[];
  products: Product[];
  stockMovements: StockMovement[];
  orders: Order[];
  deliveries: Delivery[];
  coupons: Coupon[];
  expenses: Expense[];
  dailyClosings: DailyClosing[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage["type"], title: string, description?: string) => void;
  clearError: () => void;
  reloadData: () => Promise<void>;
  resetDemoData: () => void;

  // Auth
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;

  // Customers
  saveCustomer: (
    data: Omit<Customer, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy">,
    existingId?: string
  ) => void;
  anonymizeCustomer: (customerId: string) => { ok: boolean; error?: string };

  // Products & Stock
  saveProduct: (
    data: Omit<Product, "id" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => { ok: boolean; error?: string };
  toggleProductActive: (productId: string) => void;
  adjustStock: (
    productId: string,
    type: Extract<StockMovementType, "in" | "out" | "adjustment">,
    quantity: number,
    reason: string
  ) => { ok: boolean; error?: string };

  // Orders
  createOrder: (input: CreateOrderInput) => { ok: boolean; error?: string; order?: Order };
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    paymentStatus?: PaymentStatus
  ) => { ok: boolean; error?: string };

  // Deliveries
  updateDelivery: (
    deliveryId: string,
    patch: Partial<
      Pick<
        Delivery,
        | "status"
        | "scheduledWindow"
        | "discreetPackagingConfirmed"
        | "notes"
        | "deliveryFee"
      >
    >
  ) => void;

  // Coupons
  saveCoupon: (
    data: Omit<Coupon, "id" | "usedCount" | "createdAt">,
    existingId?: string
  ) => { ok: boolean; error?: string };
  toggleCouponActive: (couponId: string) => void;

  // Financial (Admin only)
  addExpense: (
    data: Omit<Expense, "id" | "createdByName" | "createdAt">
  ) => { ok: boolean; error?: string };
  deleteExpense: (expenseId: string) => { ok: boolean; error?: string };
  closeDay: (closingDate: string, notes: string) => { ok: boolean; error?: string };
}

const CrmContext = createContext<CrmContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getInitialPersisted(): PersistedState {
  return {
    customers: INITIAL_CUSTOMERS,
    products: INITIAL_PRODUCTS,
    stockMovements: INITIAL_STOCK_MOVEMENTS,
    orders: INITIAL_ORDERS,
    deliveries: INITIAL_DELIVERIES,
    coupons: INITIAL_COUPONS,
    expenses: INITIAL_EXPENSES,
    dailyClosings: INITIAL_DAILY_CLOSINGS,
  };
}

function getEmptyState(): PersistedState {
  return {
    customers: [],
    products: [],
    stockMovements: [],
    orders: [],
    deliveries: [],
    coupons: [],
    expenses: [],
    dailyClosings: [],
  };
}

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const isDemoMode = !isSupabaseConfigured();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PersistedState>(() =>
    isDemoMode ? getInitialPersisted() : getEmptyState()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage["type"], title: string, description?: string) => {
      const id = makeId("toast");
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const persistState = useCallback(
    (next: PersistedState) => {
      setData(next);
      if (isDemoMode && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(next));
        } catch {
          // Ignora limite de quota em ambientes restritos
        }
      }
    },
    [isDemoMode]
  );

  const refreshSupabaseData = useCallback(async (roleIsAdmin: boolean) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const remote = await fetchAllCrmData(supabase, roleIsAdmin);
    setData(remote);
  }, []);

  const loadFromStorageOrSupabase = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { data: sessionData } = await supabase.auth.getSession();
          if (sessionData.session?.user) {
            const authUser = sessionData.session.user;
            const { data: profile } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", authUser.id)
              .single();

            const loadedUser: UserProfile = {
              id: authUser.id,
              fullName:
                profile?.full_name ||
                authUser.email?.split("@")[0] ||
                "Equipe",
              email: profile?.email || authUser.email || "",
              role: profile?.role === "admin" ? "admin" : "attendant",
              active: profile?.active ?? true,
            };
            setUser(loadedUser);
            await refreshSupabaseData(loadedUser.role === "admin");
          }
        }
      } else if (typeof window !== "undefined") {
        await new Promise((r) => setTimeout(r, 200));
        const savedUser = window.localStorage.getItem(STORAGE_KEY_USER);
        if (savedUser) {
          setUser(JSON.parse(savedUser));
        }
        const savedData = window.localStorage.getItem(STORAGE_KEY_DATA);
        if (savedData) {
          const parsed = JSON.parse(savedData) as PersistedState;
          if (
            parsed &&
            Array.isArray(parsed.customers) &&
            Array.isArray(parsed.products)
          ) {
            setData(parsed);
          }
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os dados do CRM. Tente novamente."
      );
    } finally {
      setIsLoading(false);
    }
  }, [isDemoMode, refreshSupabaseData]);

  useEffect(() => {
    loadFromStorageOrSupabase();
  }, [loadFromStorageOrSupabase]);

  const login = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { ok: false, error: "Informe e-mail e senha para continuar." };
      }

      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) {
          return { ok: false, error: "Cliente Supabase indisponível." };
        }
        const { data: authData, error: authError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });
        if (authError || !authData.user) {
          return {
            ok: false,
            error: "Credenciais inválidas. Verifique e-mail e senha.",
          };
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", authData.user.id)
          .single();

        const loadedUser: UserProfile = {
          id: authData.user.id,
          fullName: profile?.full_name || normalizedEmail.split("@")[0],
          email: normalizedEmail,
          role: profile?.role === "admin" ? "admin" : "attendant",
          active: profile?.active ?? true,
        };
        setUser(loadedUser);
        try {
          await refreshSupabaseData(loadedUser.role === "admin");
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Conectado, mas não foi possível ler as tabelas do Supabase."
          );
        }
        notify("success", `Bem-vindo(a), ${loadedUser.fullName}`);
        return { ok: true };
      }

      // Modo Demonstração
      const matched = DEMO_USERS.find(
        (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
      );
      if (!matched) {
        return {
          ok: false,
          error:
            "E-mail ou senha incorretos. Use um dos acessos de demonstração abaixo.",
        };
      }
      const profile: UserProfile = {
        id: matched.id,
        fullName: matched.fullName,
        email: matched.email,
        role: matched.role,
        active: matched.active,
      };
      setUser(profile);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(profile));
      }
      notify(
        "success",
        `Acesso liberado (${profile.role === "admin" ? "Administrador" : "Atendente"})`,
        `Sessão iniciada como ${profile.fullName}.`
      );
      return { ok: true };
    },
    [isDemoMode, notify, refreshSupabaseData]
  );

  const logout = useCallback(async () => {
    if (!isDemoMode) {
      const supabase = createSupabaseBrowserClient();
      await supabase?.auth.signOut();
      setData(getEmptyState());
    } else if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY_USER);
    }
    setUser(null);
    notify("info", "Sessão encerrada com segurança.");
  }, [isDemoMode, notify]);

  const resetDemoData = useCallback(() => {
    const fresh = getInitialPersisted();
    persistState(fresh);
    notify("info", "Dados de demonstração restaurados.");
  }, [persistState, notify]);

  const isAdmin = user?.role === "admin";

  // Helper para executar mutações no Supabase e sincronizar
  const runSupabaseMutation = useCallback(
    async (
      fn: () => Promise<void>,
      successTitle: string,
      successDesc?: string
    ) => {
      try {
        await fn();
        await refreshSupabaseData(Boolean(isAdmin));
        notify("success", successTitle, successDesc);
      } catch (err) {
        notify(
          "error",
          "Erro ao salvar no Supabase",
          err instanceof Error ? err.message : "Tente novamente."
        );
      }
    },
    [isAdmin, notify, refreshSupabaseData]
  );

  // -------------------- CLIENTES --------------------
  const saveCustomer = useCallback(
    (
      payload: Omit<
        Customer,
        "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy"
      >,
      existingId?: string
    ) => {
      const now = new Date().toISOString();
      const existing = existingId
        ? data.customers.find((c) => c.id === existingId)
        : undefined;
      const consentChanged = existing
        ? existing.marketingConsent !== payload.marketingConsent
        : payload.marketingConsent;
      const nextConsentAt = consentChanged
        ? now
        : existing?.marketingConsentAt;
      const enrichedPayload = {
        ...payload,
        marketingConsentAt: nextConsentAt,
      };

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () => saveCustomerSupabase(supabase, user, enrichedPayload, existingId),
            existingId ? "Cliente atualizado" : "Cliente cadastrado",
            payload.displayName
          );
          return;
        }
      }

      const actor = user?.id || "system";

      if (existingId) {
        const nextCustomers = data.customers.map((c) =>
          c.id === existingId
            ? { ...c, ...enrichedPayload, updatedBy: actor, updatedAt: now }
            : c
        );
        persistState({ ...data, customers: nextCustomers });
        notify(
          "success",
          "Cliente atualizado",
          `${payload.displayName} salvo com sucesso.`
        );
      } else {
        const created: Customer = {
          ...enrichedPayload,
          id: makeId("cust"),
          createdBy: actor,
          updatedBy: actor,
          createdAt: now,
          updatedAt: now,
        };
        persistState({ ...data, customers: [created, ...data.customers] });
        notify(
          "success",
          "Cliente cadastrado",
          `${payload.displayName} adicionado ao CRM.`
        );
      }
    },
    [data, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  const anonymizeCustomer = useCallback(
    (customerId: string): { ok: boolean; error?: string } => {
      if (!isAdmin) {
        return {
          ok: false,
          error: "Apenas administradores podem anonimizar dados (LGPD).",
        };
      }
      const target = data.customers.find((c) => c.id === customerId);
      if (!target) return { ok: false, error: "Cliente não encontrado." };

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () => anonymizeCustomerSupabase(supabase, customerId),
            "Dados anonimizados (LGPD)",
            "Dados pessoais removidos; histórico financeiro preservado."
          );
          return { ok: true };
        }
      }

      const now = new Date().toISOString();
      const actor = user?.id || "system";
      const nextCustomers = data.customers.map((c) =>
        c.id === customerId
          ? {
              ...c,
              displayName: "Cliente anonimizado (LGPD)",
              whatsapp: "",
              addresses: [],
              marketingConsent: false,
              marketingConsentAt: now,
              operationalNotes: "",
              anonymizedAt: now,
              updatedBy: actor,
              updatedAt: now,
            }
          : c
      );
      const affectedOrderIds = new Set(
        data.orders.filter((o) => o.customerId === customerId).map((o) => o.id)
      );
      const nextOrders = data.orders.map((o) =>
        o.customerId === customerId
          ? {
              ...o,
              customerName: "Cliente anonimizado (LGPD)",
              customerWhatsapp: "",
              address: {
                label: "Anonimizado",
                street: "Removido (LGPD)",
                number: "",
                complement: "",
                neighborhood: o.address.neighborhood,
                referencePoint: "",
              },
              notes: "",
            }
          : o
      );
      const nextDeliveries = data.deliveries.map((d) =>
        affectedOrderIds.has(d.orderId)
          ? {
              ...d,
              customerName: "Cliente anonimizado (LGPD)",
              customerWhatsapp: "",
              addressLine: "Endereço removido (LGPD)",
              referencePoint: "",
              notes: "",
            }
          : d
      );
      persistState({
        ...data,
        customers: nextCustomers,
        orders: nextOrders,
        deliveries: nextDeliveries,
      });
      notify(
        "success",
        "Dados anonimizados (LGPD)",
        "Dados pessoais removidos; histórico financeiro preservado."
      );
      return { ok: true };
    },
    [data, isAdmin, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  // -------------------- PRODUTOS & ESTOQUE --------------------
  const saveProduct = useCallback(
    (
      payload: Omit<Product, "id" | "createdAt" | "updatedAt">,
      existingId?: string
    ): { ok: boolean; error?: string } => {
      if (payload.stockQuantity < 0) {
        return { ok: false, error: "Estoque não pode ser negativo." };
      }
      if (payload.price < 0 || payload.cost < 0 || payload.minStock < 0) {
        return {
          ok: false,
          error: "Valores monetários e estoque mínimo devem ser positivos.",
        };
      }

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () =>
              saveProductSupabase(
                supabase,
                user,
                Boolean(isAdmin),
                payload,
                existingId
              ),
            existingId ? "Produto atualizado" : "Produto cadastrado",
            payload.name
          );
          return { ok: true };
        }
      }

      const now = new Date().toISOString();
      const actorName = user?.fullName || "Sistema";

      if (existingId) {
        const current = data.products.find((p) => p.id === existingId);
        if (!current) return { ok: false, error: "Produto não encontrado." };

        const safeCost = isAdmin ? payload.cost : current.cost;

        const nextProducts = data.products.map((p) =>
          p.id === existingId
            ? { ...p, ...payload, cost: safeCost, updatedAt: now }
            : p
        );

        let nextMovements = data.stockMovements;
        if (current.stockQuantity !== payload.stockQuantity) {
          const diff = Math.abs(payload.stockQuantity - current.stockQuantity);
          const mov: StockMovement = {
            id: makeId("sm"),
            productId: current.id,
            productName: payload.name,
            type: "adjustment",
            quantity: diff,
            previousStock: current.stockQuantity,
            newStock: payload.stockQuantity,
            reason: "Ajuste manual no cadastro do produto",
            createdByName: actorName,
            createdAt: now,
          };
          nextMovements = [mov, ...data.stockMovements];
        }

        persistState({
          ...data,
          products: nextProducts,
          stockMovements: nextMovements,
        });
        notify("success", "Produto atualizado", payload.name);
        return { ok: true };
      }

      const created: Product = {
        ...payload,
        cost: isAdmin ? payload.cost : 0,
        id: makeId("prod"),
        createdAt: now,
        updatedAt: now,
      };
      const initialMov: StockMovement[] =
        created.stockQuantity > 0
          ? [
              {
                id: makeId("sm"),
                productId: created.id,
                productName: created.name,
                type: "in",
                quantity: created.stockQuantity,
                previousStock: 0,
                newStock: created.stockQuantity,
                reason: "Estoque inicial no cadastro",
                createdByName: actorName,
                createdAt: now,
              },
            ]
          : [];

      persistState({
        ...data,
        products: [created, ...data.products],
        stockMovements: [...initialMov, ...data.stockMovements],
      });
      notify("success", "Produto cadastrado", created.name);
      return { ok: true };
    },
    [data, isDemoMode, persistState, user, isAdmin, notify, runSupabaseMutation]
  );

  const toggleProductActive = useCallback(
    (productId: string) => {
      const target = data.products.find((p) => p.id === productId);
      if (!target) return;

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            async () => {
              const { error } = await supabase
                .from("products")
                .update({
                  active: !target.active,
                  updated_by: user.id,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", productId);
              if (error) throw new Error(error.message);
            },
            target.active ? "Produto desativado" : "Produto reativado",
            target.name
          );
          return;
        }
      }

      const nextProducts = data.products.map((p) =>
        p.id === productId
          ? { ...p, active: !p.active, updatedAt: new Date().toISOString() }
          : p
      );
      persistState({ ...data, products: nextProducts });
      notify(
        "info",
        target.active ? "Produto desativado" : "Produto reativado",
        target.name
      );
    },
    [data, isDemoMode, user, persistState, notify, runSupabaseMutation]
  );

  const adjustStock = useCallback(
    (
      productId: string,
      type: Extract<StockMovementType, "in" | "out" | "adjustment">,
      quantity: number,
      reason: string
    ): { ok: boolean; error?: string } => {
      const product = data.products.find((p) => p.id === productId);
      if (!product) return { ok: false, error: "Produto não encontrado." };
      if (!reason.trim())
        return { ok: false, error: "Informe o motivo da movimentação." };
      if (type !== "adjustment" && quantity <= 0) {
        return { ok: false, error: "A quantidade deve ser maior que zero." };
      }
      if (type === "adjustment" && quantity < 0) {
        return { ok: false, error: "Estoque não pode ficar negativo." };
      }

      const previousStock = product.stockQuantity;
      const newStock =
        type === "in"
          ? previousStock + quantity
          : type === "out"
            ? previousStock - quantity
            : quantity;

      if (newStock < 0) {
        return {
          ok: false,
          error: `Operação bloqueada: estoque insuficiente (disponível: ${previousStock}).`,
        };
      }

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () =>
              adjustStockSupabase(
                supabase,
                user,
                productId,
                type,
                quantity,
                reason.trim()
              ),
            "Estoque atualizado",
            `${product.name}: ${previousStock} → ${newStock} un.`
          );
          return { ok: true };
        }
      }

      const now = new Date().toISOString();
      const movement: StockMovement = {
        id: makeId("sm"),
        productId: product.id,
        productName: product.name,
        type,
        quantity:
          type === "adjustment" ? Math.abs(newStock - previousStock) : quantity,
        previousStock,
        newStock,
        reason: reason.trim(),
        createdByName: user?.fullName || "Sistema",
        createdAt: now,
      };

      const nextProducts = data.products.map((p) =>
        p.id === productId
          ? { ...p, stockQuantity: newStock, updatedAt: now }
          : p
      );

      persistState({
        ...data,
        products: nextProducts,
        stockMovements: [movement, ...data.stockMovements],
      });
      notify(
        "success",
        "Estoque atualizado",
        `${product.name}: ${previousStock} → ${newStock} un.`
      );
      return { ok: true };
    },
    [data, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  // -------------------- PEDIDOS --------------------
  const createOrder = useCallback(
    (input: CreateOrderInput): { ok: boolean; error?: string; order?: Order } => {
      const customer = data.customers.find((c) => c.id === input.customerId);
      if (!customer) return { ok: false, error: "Selecione um cliente válido." };
      if (!input.items.length) {
        return { ok: false, error: "Adicione pelo menos um produto ao pedido." };
      }

      const requestedByProduct = new Map<string, number>();
      for (const item of input.items) {
        if (item.quantity <= 0) {
          return {
            ok: false,
            error: "Todas as quantidades devem ser maiores que zero.",
          };
        }
        requestedByProduct.set(
          item.productId,
          (requestedByProduct.get(item.productId) || 0) + item.quantity
        );
      }

      for (const [productId, qty] of requestedByProduct.entries()) {
        const prod = data.products.find((p) => p.id === productId);
        if (!prod)
          return { ok: false, error: "Um dos produtos selecionados não existe." };
        if (!prod.active) {
          return { ok: false, error: `O produto "${prod.name}" está inativo.` };
        }
        if (prod.stockQuantity < qty) {
          return {
            ok: false,
            error: `Estoque insuficiente para "${prod.name}". Disponível: ${prod.stockQuantity}, solicitado: ${qty}.`,
          };
        }
      }

      const now = new Date().toISOString();
      const actorId = user?.id || "system";
      const actorName = user?.fullName || "Sistema";
      const nextNum = 1043 + data.orders.length;
      const orderNumber = `VL-${nextNum}`;
      const orderId = makeId("ord");

      const builtItems: OrderItem[] = input.items.map((it) => {
        const prod = data.products.find((p) => p.id === it.productId)!;
        return {
          id: makeId("oi"),
          productId: prod.id,
          productName: prod.name,
          variationLabel: it.variationLabel,
          quantity: it.quantity,
          unitPrice: prod.price,
          unitCost: prod.cost,
          totalPrice: Number((prod.price * it.quantity).toFixed(2)),
        };
      });

      const subtotal = Number(
        builtItems.reduce((acc, i) => acc + i.totalPrice, 0).toFixed(2)
      );
      const discountAmount = Math.min(Math.max(0, input.discountAmount), subtotal);
      const deliveryFee = Math.max(0, input.deliveryFee);
      const total = Number((subtotal - discountAmount + deliveryFee).toFixed(2));

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        customerId: customer.id,
        customerName: customer.displayName,
        customerWhatsapp: customer.whatsapp,
        address: input.address,
        items: builtItems,
        status: "confirmado",
        subtotal,
        discountAmount,
        couponCode: input.couponCode || undefined,
        deliveryFee,
        total,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
        notes: input.notes?.trim() || "",
        createdBy: actorId,
        createdByName: actorName,
        updatedBy: actorId,
        updatedByName: actorName,
        createdAt: now,
        updatedAt: now,
        auditLogs: [
          {
            id: makeId("aud"),
            action: "Pedido criado com baixa automática de estoque",
            newStatus: "confirmado",
            actorName,
            createdAt: now,
          },
        ],
      };

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const couponMatch = input.couponCode
            ? data.coupons.find(
                (c) => c.code.toUpperCase() === input.couponCode?.toUpperCase()
              )
            : undefined;
          void runSupabaseMutation(
            () =>
              createOrderSupabase(
                supabase,
                user,
                newOrder,
                input.scheduledWindow,
                couponMatch?.id
              ),
            `Pedido ${orderNumber} criado`,
            "Estoque baixado automaticamente e entrega enviada para a fila."
          );
          return { ok: true, order: newOrder };
        }
      }

      const newMovements: StockMovement[] = [];
      const nextProducts = data.products.map((prod) => {
        const deducted = requestedByProduct.get(prod.id);
        if (!deducted) return prod;
        const nextStock = prod.stockQuantity - deducted;
        newMovements.push({
          id: makeId("sm"),
          productId: prod.id,
          productName: prod.name,
          type: "order_deduction",
          quantity: deducted,
          previousStock: prod.stockQuantity,
          newStock: nextStock,
          reason: `Baixa automática — Pedido ${orderNumber}`,
          orderId,
          createdByName: actorName,
          createdAt: now,
        });
        return { ...prod, stockQuantity: nextStock, updatedAt: now };
      });

      const nextCoupons = input.couponCode
        ? data.coupons.map((c) =>
            c.code.toUpperCase() === input.couponCode?.toUpperCase()
              ? { ...c, usedCount: c.usedCount + 1 }
              : c
          )
        : data.coupons;

      const addressLine = [
        `${input.address.street}, ${input.address.number}`,
        input.address.complement,
      ]
        .filter(Boolean)
        .join(" - ");

      const newDelivery: Delivery = {
        id: makeId("del"),
        orderId,
        orderNumber,
        customerName: customer.displayName,
        customerWhatsapp: customer.whatsapp,
        addressLine,
        neighborhood: input.address.neighborhood,
        referencePoint: input.address.referencePoint,
        scheduledWindow: input.scheduledWindow || "19h - 21h",
        status: "aguardando",
        deliveryFee,
        discreetPackagingConfirmed: true,
        notes: input.notes?.trim() || "",
        updatedByName: actorName,
        updatedAt: now,
      };

      persistState({
        ...data,
        products: nextProducts,
        stockMovements: [...newMovements, ...data.stockMovements],
        orders: [newOrder, ...data.orders],
        deliveries: [newDelivery, ...data.deliveries],
        coupons: nextCoupons,
      });

      notify(
        "success",
        `Pedido ${orderNumber} criado`,
        "Estoque baixado automaticamente e entrega enviada para a fila."
      );
      return { ok: true, order: newOrder };
    },
    [data, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  const updateOrderStatus = useCallback(
    (
      orderId: string,
      status: OrderStatus,
      paymentStatus?: PaymentStatus
    ): { ok: boolean; error?: string } => {
      const target = data.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: "Pedido não encontrado." };

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () =>
              updateOrderStatusSupabase(
                supabase,
                user,
                target,
                status,
                paymentStatus
              ),
            `Pedido ${target.orderNumber} atualizado`,
            status === "cancelado"
              ? "Pedido cancelado e itens devolvidos ao estoque."
              : `Novo status: ${status.replace("_", " ")}.`
          );
          return { ok: true };
        }
      }

      const now = new Date().toISOString();
      const actorId = user?.id || "system";
      const actorName = user?.fullName || "Sistema";

      let nextProducts = data.products;
      let nextMovements = data.stockMovements;

      if (target.status !== "cancelado" && status === "cancelado") {
        const returnMap = new Map<string, number>();
        for (const item of target.items) {
          returnMap.set(
            item.productId,
            (returnMap.get(item.productId) || 0) + item.quantity
          );
        }
        const returnMovs: StockMovement[] = [];
        nextProducts = data.products.map((prod) => {
          const qty = returnMap.get(prod.id);
          if (!qty) return prod;
          const nextStock = prod.stockQuantity + qty;
          returnMovs.push({
            id: makeId("sm"),
            productId: prod.id,
            productName: prod.name,
            type: "order_return",
            quantity: qty,
            previousStock: prod.stockQuantity,
            newStock: nextStock,
            reason: `Estorno por cancelamento — Pedido ${target.orderNumber}`,
            orderId: target.id,
            createdByName: actorName,
            createdAt: now,
          });
          return { ...prod, stockQuantity: nextStock, updatedAt: now };
        });
        nextMovements = [...returnMovs, ...data.stockMovements];
      }

      const nextOrders = data.orders.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          status,
          paymentStatus:
            paymentStatus ?? (status === "cancelado" ? "estornado" : o.paymentStatus),
          updatedBy: actorId,
          updatedByName: actorName,
          updatedAt: now,
          auditLogs: [
            {
              id: makeId("aud"),
              action: `Status alterado para ${status}`,
              previousStatus: o.status,
              newStatus: status,
              actorName,
              createdAt: now,
            },
            ...o.auditLogs,
          ],
        };
      });

      const nextDeliveries = data.deliveries.map((d) => {
        if (d.orderId !== orderId) return d;
        if (status === "em_rota") {
          return {
            ...d,
            status: "em_rota" as DeliveryStatus,
            dispatchedAt: d.dispatchedAt || now,
            updatedByName: actorName,
            updatedAt: now,
          };
        }
        if (status === "entregue") {
          return {
            ...d,
            status: "entregue" as DeliveryStatus,
            dispatchedAt: d.dispatchedAt || now,
            deliveredAt: d.deliveredAt || now,
            updatedByName: actorName,
            updatedAt: now,
          };
        }
        return d;
      });

      persistState({
        ...data,
        products: nextProducts,
        stockMovements: nextMovements,
        orders: nextOrders,
        deliveries: nextDeliveries,
      });

      notify(
        "success",
        `Pedido ${target.orderNumber} atualizado`,
        status === "cancelado"
          ? "Pedido cancelado e itens devolvidos ao estoque."
          : `Novo status: ${status.replace("_", " ")}.`
      );
      return { ok: true };
    },
    [data, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  // -------------------- ENTREGAS --------------------
  const updateDelivery = useCallback(
    (
      deliveryId: string,
      patch: Partial<
        Pick<
          Delivery,
          | "status"
          | "scheduledWindow"
          | "discreetPackagingConfirmed"
          | "notes"
          | "deliveryFee"
        >
      >
    ) => {
      const target = data.deliveries.find((d) => d.id === deliveryId);
      if (!target) return;

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () => updateDeliverySupabase(supabase, user, target, patch),
            `Entrega ${target.orderNumber} atualizada`
          );
          return;
        }
      }

      const now = new Date().toISOString();
      const actorId = user?.id || "system";
      const actorName = user?.fullName || "Sistema";

      const nextDeliveries = data.deliveries.map((d) => {
        if (d.id !== deliveryId) return d;
        return {
          ...d,
          ...patch,
          dispatchedAt:
            patch.status === "em_rota" ? d.dispatchedAt || now : d.dispatchedAt,
          deliveredAt: patch.status === "entregue" ? now : d.deliveredAt,
          updatedByName: actorName,
          updatedAt: now,
        };
      });

      let nextOrders = data.orders;
      if (patch.status === "em_rota" || patch.status === "entregue") {
        const mappedOrderStatus: OrderStatus =
          patch.status === "em_rota" ? "em_rota" : "entregue";
        nextOrders = data.orders.map((o) =>
          o.id === target.orderId
            ? {
                ...o,
                status: mappedOrderStatus,
                updatedBy: actorId,
                updatedByName: actorName,
                updatedAt: now,
                auditLogs: [
                  {
                    id: makeId("aud"),
                    action:
                      mappedOrderStatus === "em_rota"
                        ? "Entrega despachada (Em rota)"
                        : "Entrega concluída com sucesso",
                    previousStatus: o.status,
                    newStatus: mappedOrderStatus,
                    actorName,
                    createdAt: now,
                  },
                  ...o.auditLogs,
                ],
              }
            : o
        );
      }

      persistState({
        ...data,
        deliveries: nextDeliveries,
        orders: nextOrders,
      });

      notify("success", `Entrega ${target.orderNumber} atualizada`);
    },
    [data, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  // -------------------- CUPONS --------------------
  const saveCoupon = useCallback(
    (
      payload: Omit<Coupon, "id" | "usedCount" | "createdAt">,
      existingId?: string
    ): { ok: boolean; error?: string } => {
      const code = payload.code.trim().toUpperCase().replace(/\s+/g, "");
      if (!code || code.length < 3) {
        return {
          ok: false,
          error: "Informe um código de cupom com ao menos 3 caracteres.",
        };
      }
      if (payload.discountValue <= 0) {
        return {
          ok: false,
          error: "O valor do desconto deve ser maior que zero.",
        };
      }
      if (payload.discountType === "percentage" && payload.discountValue > 80) {
        return {
          ok: false,
          error: "Desconto percentual limitado a 80% por segurança.",
        };
      }
      const duplicate = data.coupons.find(
        (c) => c.code.toUpperCase() === code && c.id !== existingId
      );
      if (duplicate) {
        return { ok: false, error: `Já existe um cupom com o código ${code}.` };
      }

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () => saveCouponSupabase(supabase, user, payload, existingId),
            existingId ? "Cupom atualizado" : "Cupom criado",
            code
          );
          return { ok: true };
        }
      }

      if (existingId) {
        const nextCoupons = data.coupons.map((c) =>
          c.id === existingId ? { ...c, ...payload, code } : c
        );
        persistState({ ...data, coupons: nextCoupons });
        notify("success", "Cupom atualizado", code);
      } else {
        const created: Coupon = {
          ...payload,
          code,
          id: makeId("coup"),
          usedCount: 0,
          createdAt: new Date().toISOString(),
        };
        persistState({ ...data, coupons: [created, ...data.coupons] });
        notify("success", "Cupom criado", `${code} pronto para uso.`);
      }
      return { ok: true };
    },
    [data, isDemoMode, user, persistState, notify, runSupabaseMutation]
  );

  const toggleCouponActive = useCallback(
    (couponId: string) => {
      const target = data.coupons.find((c) => c.id === couponId);
      if (!target) return;

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(async () => {
            const { error } = await supabase
              .from("coupons")
              .update({ active: !target.active })
              .eq("id", couponId);
            if (error) throw new Error(error.message);
          }, "Status do cupom atualizado.");
          return;
        }
      }

      const nextCoupons = data.coupons.map((c) =>
        c.id === couponId ? { ...c, active: !c.active } : c
      );
      persistState({ ...data, coupons: nextCoupons });
      notify("info", "Status do cupom atualizado.");
    },
    [data, isDemoMode, user, persistState, notify, runSupabaseMutation]
  );

  // -------------------- FINANCEIRO (EXCLUSIVO ADMIN) --------------------
  const addExpense = useCallback(
    (
      payload: Omit<Expense, "id" | "createdByName" | "createdAt">
    ): { ok: boolean; error?: string } => {
      if (!isAdmin) {
        return { ok: false, error: "Acesso restrito ao perfil Administrador." };
      }
      if (!payload.description.trim() || payload.amount <= 0) {
        return { ok: false, error: "Informe descrição e valor positivo." };
      }

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () => addExpenseSupabase(supabase, user, payload),
            "Despesa registrada",
            payload.description
          );
          return { ok: true };
        }
      }

      const created: Expense = {
        ...payload,
        id: makeId("exp"),
        createdByName: user?.fullName || "Administrador",
        createdAt: new Date().toISOString(),
      };
      persistState({ ...data, expenses: [created, ...data.expenses] });
      notify("success", "Despesa registrada", payload.description);
      return { ok: true };
    },
    [data, isAdmin, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  const deleteExpense = useCallback(
    (expenseId: string): { ok: boolean; error?: string } => {
      if (!isAdmin) {
        return { ok: false, error: "Acesso restrito ao perfil Administrador." };
      }

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(async () => {
            const { error } = await supabase
              .from("expenses")
              .delete()
              .eq("id", expenseId);
            if (error) throw new Error(error.message);
          }, "Despesa removida.");
          return { ok: true };
        }
      }

      persistState({
        ...data,
        expenses: data.expenses.filter((e) => e.id !== expenseId),
      });
      notify("info", "Despesa removida.");
      return { ok: true };
    },
    [data, isAdmin, isDemoMode, user, persistState, notify, runSupabaseMutation]
  );

  const closeDay = useCallback(
    (closingDate: string, notes: string): { ok: boolean; error?: string } => {
      if (!isAdmin) {
        return { ok: false, error: "Acesso restrito ao perfil Administrador." };
      }
      if (!closingDate) {
        return { ok: false, error: "Selecione a data do fechamento." };
      }
      const dayOrders = data.orders.filter(
        (o) =>
          o.status !== "cancelado" && o.createdAt.slice(0, 10) === closingDate
      );
      const dayExpenses = data.expenses.filter(
        (e) => e.expenseDate === closingDate
      );

      const totalRevenue = Number(
        dayOrders.reduce((acc, o) => acc + o.total, 0).toFixed(2)
      );
      const totalCogs = Number(
        dayOrders
          .reduce(
            (acc, o) =>
              acc +
              o.items.reduce((ia, item) => ia + item.unitCost * item.quantity, 0),
            0
          )
          .toFixed(2)
      );
      const totalExpenses = Number(
        dayExpenses.reduce((acc, e) => acc + e.amount, 0).toFixed(2)
      );
      const grossProfit = Number((totalRevenue - totalCogs).toFixed(2));

      if (!isDemoMode && user) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void runSupabaseMutation(
            () =>
              closeDaySupabase(supabase, user, {
                closingDate,
                totalRevenue,
                totalExpenses,
                grossProfit,
                ordersCount: dayOrders.length,
                notes: notes.trim(),
                closedByName: user.fullName,
              }),
            "Fechamento diário salvo",
            `Dia ${closingDate} consolidado.`
          );
          return { ok: true };
        }
      }

      const closing: DailyClosing = {
        id: makeId("dc"),
        closingDate,
        totalRevenue,
        totalExpenses,
        grossProfit,
        ordersCount: dayOrders.length,
        notes: notes.trim(),
        closedByName: user?.fullName || "Administrador",
        closedAt: new Date().toISOString(),
      };

      const filtered = data.dailyClosings.filter(
        (c) => c.closingDate !== closingDate
      );
      persistState({
        ...data,
        dailyClosings: [closing, ...filtered].sort((a, b) =>
          b.closingDate.localeCompare(a.closingDate)
        ),
      });
      notify(
        "success",
        "Fechamento diário salvo",
        `Dia ${closingDate} consolidado.`
      );
      return { ok: true };
    },
    [data, isAdmin, isDemoMode, persistState, user, notify, runSupabaseMutation]
  );

  const value = useMemo<CrmContextValue>(
    () => ({
      user,
      isLoading,
      error,
      isDemoMode,
      isAdmin,
      customers: data.customers,
      products: data.products,
      stockMovements: data.stockMovements,
      orders: data.orders,
      deliveries: data.deliveries,
      coupons: data.coupons,
      expenses: isAdmin ? data.expenses : [],
      dailyClosings: isAdmin ? data.dailyClosings : [],
      toasts,
      dismissToast,
      notify,
      clearError: () => setError(null),
      reloadData: loadFromStorageOrSupabase,
      resetDemoData,
      login,
      logout,
      saveCustomer,
      anonymizeCustomer,
      saveProduct,
      toggleProductActive,
      adjustStock,
      createOrder,
      updateOrderStatus,
      updateDelivery,
      saveCoupon,
      toggleCouponActive,
      addExpense,
      deleteExpense,
      closeDay,
    }),
    [
      user,
      isLoading,
      error,
      isDemoMode,
      isAdmin,
      data,
      toasts,
      dismissToast,
      notify,
      loadFromStorageOrSupabase,
      resetDemoData,
      login,
      logout,
      saveCustomer,
      anonymizeCustomer,
      saveProduct,
      toggleProductActive,
      adjustStock,
      createOrder,
      updateOrderStatus,
      updateDelivery,
      saveCoupon,
      toggleCouponActive,
      addExpense,
      deleteExpense,
      closeDay,
    ]
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) {
    throw new Error("useCrm deve ser usado dentro de CrmProvider");
  }
  return ctx;
}
