import { SupabaseClient } from "@supabase/supabase-js";
import {
  Coupon,
  Customer,
  DailyClosing,
  Delivery,
  DeliveryStatus,
  Expense,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  StockMovement,
  StockMovementType,
  UserProfile,
} from "@/types/crm";

export interface CrmDataset {
  customers: Customer[];
  products: Product[];
  stockMovements: StockMovement[];
  orders: Order[];
  deliveries: Delivery[];
  coupons: Coupon[];
  expenses: Expense[];
  dailyClosings: DailyClosing[];
}

export async function fetchAllCrmData(
  supabase: SupabaseClient,
  isAdmin: boolean
): Promise<CrmDataset> {
  const [
    customersRes,
    productsRes,
    movementsRes,
    ordersRes,
    deliveriesRes,
    couponsRes,
    expensesRes,
    closingsRes,
  ] = await Promise.all([
    supabase
      .from("customers")
      .select("*, customer_addresses(*)")
      .order("created_at", { ascending: false }),
    supabase
      .from(isAdmin ? "products" : "products_attendant_view")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("stock_movements")
      .select("*, products(name)")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("orders")
      .select("*, customers(display_name, whatsapp), order_items(*), order_audit_logs(*), coupons(code)")
      .order("created_at", { ascending: false }),
    supabase
      .from("deliveries")
      .select("*, orders(order_number, customers(display_name, whatsapp))")
      .order("updated_at", { ascending: false }),
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    isAdmin
      ? supabase.from("expenses").select("*, profiles(full_name)").order("expense_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    isAdmin
      ? supabase.from("daily_closings").select("*").order("closing_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (customersRes.error) throw new Error(customersRes.error.message);
  if (productsRes.error) throw new Error(productsRes.error.message);
  if (movementsRes.error) throw new Error(movementsRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (deliveriesRes.error) throw new Error(deliveriesRes.error.message);
  if (couponsRes.error) throw new Error(couponsRes.error.message);
  if (expensesRes.error) throw new Error(expensesRes.error.message);
  if (closingsRes.error) throw new Error(closingsRes.error.message);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const customers: Customer[] = (customersRes.data || []).map((c: any) => ({
    id: c.id,
    displayName: c.display_name,
    whatsapp: c.whatsapp,
    marketingConsent: Boolean(c.marketing_consent),
    marketingConsentAt: c.marketing_consent_at || undefined,
    anonymizedAt: c.anonymized_at || undefined,
    operationalNotes: c.operational_notes || "",
    createdBy: c.created_by || "",
    updatedBy: c.updated_by || "",
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    addresses: (c.customer_addresses || []).map((a: any) => ({
      id: a.id,
      label: a.label,
      street: a.street,
      number: a.number,
      complement: a.complement || "",
      neighborhood: a.neighborhood,
      referencePoint: a.reference_point || "",
      deliveryFeeDefault: Number(a.delivery_fee_default || 0),
      isPrimary: Boolean(a.is_primary),
    })),
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const products: Product[] = (productsRes.data || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description || "",
    imageUrl: p.image_url || "",
    price: Number(p.price || 0),
    cost: isAdmin ? Number(p.cost || 0) : 0,
    stockQuantity: Number(p.stock_quantity || 0),
    minStock: Number(p.min_stock || 0),
    variations: Array.isArray(p.variations) ? p.variations : [],
    active: Boolean(p.active),
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stockMovements: StockMovement[] = (movementsRes.data || []).map((m: any) => ({
    id: m.id,
    productId: m.product_id,
    productName: m.products?.name || "Produto",
    type: m.type,
    quantity: Number(m.quantity),
    previousStock: Number(m.previous_stock),
    newStock: Number(m.new_stock),
    reason: m.reason,
    orderId: m.order_id || undefined,
    createdByName: m.created_by_name || "Sistema",
    createdAt: m.created_at,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orders: Order[] = (ordersRes.data || []).map((o: any) => ({
    id: o.id,
    orderNumber: o.order_number,
    customerId: o.customer_id,
    customerName: o.customers?.display_name || "Cliente",
    customerWhatsapp: o.customers?.whatsapp || "",
    address: o.address_snapshot || {
      label: "Principal",
      street: "",
      number: "",
      neighborhood: "",
      referencePoint: "",
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    items: (o.order_items || []).map((i: any) => ({
      id: i.id,
      productId: i.product_id,
      productName: i.product_name,
      variationLabel: i.variation_label || undefined,
      quantity: Number(i.quantity),
      unitPrice: Number(i.unit_price),
      unitCost: isAdmin ? Number(i.unit_cost || 0) : 0,
      totalPrice: Number(i.total_price),
    })),
    status: o.status,
    subtotal: Number(o.subtotal),
    discountAmount: Number(o.discount_amount || 0),
    couponCode: o.coupons?.code || undefined,
    deliveryFee: Number(o.delivery_fee || 0),
    total: Number(o.total),
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    notes: o.notes || "",
    createdBy: o.created_by || "",
    createdByName: o.created_by_name || "Equipe",
    updatedBy: o.updated_by || "",
    updatedByName: o.updated_by_name || "Equipe",
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    auditLogs: (o.order_audit_logs || [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((a: any) => ({
        id: a.id,
        action: a.action,
        previousStatus: a.previous_status || undefined,
        newStatus: a.new_status || undefined,
        actorName: a.actor_name,
        createdAt: a.created_at,
      }))
      .sort((a: { createdAt: string }, b: { createdAt: string }) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const deliveries: Delivery[] = (deliveriesRes.data || []).map((d: any) => ({
    id: d.id,
    orderId: d.order_id,
    orderNumber: d.orders?.order_number || "",
    customerName: d.orders?.customers?.display_name || "Cliente",
    customerWhatsapp: d.orders?.customers?.whatsapp || "",
    addressLine: d.address_line,
    neighborhood: d.neighborhood,
    referencePoint: d.reference_point || "",
    scheduledWindow: d.scheduled_window,
    dispatchedAt: d.dispatched_at || undefined,
    deliveredAt: d.delivered_at || undefined,
    status: d.status,
    deliveryFee: Number(d.delivery_fee || 0),
    discreetPackagingConfirmed: Boolean(d.discreet_packaging_confirmed),
    notes: d.notes || "",
    updatedByName: "Equipe",
    updatedAt: d.updated_at,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const coupons: Coupon[] = (couponsRes.data || []).map((c: any) => ({
    id: c.id,
    code: c.code,
    description: c.description || "",
    discountType: c.discount_type,
    discountValue: Number(c.discount_value),
    minOrderValue: Number(c.min_order_value || 0),
    maxUses: c.max_uses === null ? null : Number(c.max_uses),
    usedCount: Number(c.used_count || 0),
    validUntil: c.valid_until || "",
    active: Boolean(c.active),
    createdAt: c.created_at,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expenses: Expense[] = (expensesRes.data || []).map((e: any) => ({
    id: e.id,
    description: e.description,
    category: e.category,
    amount: Number(e.amount),
    expenseDate: e.expense_date,
    paymentMethod: e.payment_method,
    createdByName: e.profiles?.full_name || "Administrador",
    createdAt: e.created_at,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dailyClosings: DailyClosing[] = (closingsRes.data || []).map((dc: any) => ({
    id: dc.id,
    closingDate: dc.closing_date,
    totalRevenue: Number(dc.total_revenue),
    totalExpenses: Number(dc.total_expenses),
    grossProfit: Number(dc.gross_profit),
    ordersCount: Number(dc.orders_count),
    notes: dc.notes || "",
    closedByName: dc.closed_by_name,
    closedAt: dc.closed_at,
  }));

  return {
    customers,
    products,
    stockMovements,
    orders,
    deliveries,
    coupons,
    expenses,
    dailyClosings,
  };
}

export async function saveCustomerSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  payload: Omit<Customer, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy">,
  existingId?: string
) {
  const now = new Date().toISOString();
  let customerId = existingId;
  if (existingId) {
    const { error } = await supabase
      .from("customers")
      .update({
        display_name: payload.displayName,
        whatsapp: payload.whatsapp,
        marketing_consent: payload.marketingConsent,
        marketing_consent_at: payload.marketingConsentAt || now,
        operational_notes: payload.operationalNotes,
        updated_by: user.id,
        updated_at: now,
      })
      .eq("id", existingId);
    if (error) throw new Error(error.message);

    // Substitui endereços do cliente
    await supabase.from("customer_addresses").delete().eq("customer_id", existingId);
  } else {
    const { data, error } = await supabase
      .from("customers")
      .insert({
        display_name: payload.displayName,
        whatsapp: payload.whatsapp,
        marketing_consent: payload.marketingConsent,
        marketing_consent_at: payload.marketingConsent ? now : null,
        operational_notes: payload.operationalNotes,
        created_by: user.id,
        updated_by: user.id,
      })
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message || "Erro ao criar cliente.");
    customerId = data.id;
  }

  if (customerId && payload.addresses.length > 0) {
    const rows = payload.addresses.map((a) => ({
      customer_id: customerId,
      label: a.label,
      street: a.street,
      number: a.number,
      complement: a.complement || "",
      neighborhood: a.neighborhood,
      reference_point: a.referencePoint || "",
      delivery_fee_default: a.deliveryFeeDefault,
      is_primary: a.isPrimary,
    }));
    const { error } = await supabase.from("customer_addresses").insert(rows);
    if (error) throw new Error(error.message);
  }
}

export async function anonymizeCustomerSupabase(
  supabase: SupabaseClient,
  customerId: string
) {
  const { error } = await supabase.rpc("anonymize_customer_lgpd", {
    p_customer_id: customerId,
  });
  if (error) throw new Error(error.message);
}

export async function saveProductSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  isAdmin: boolean,
  payload: Omit<Product, "id" | "createdAt" | "updatedAt">,
  existingId?: string
) {
  const baseRow: Record<string, unknown> = {
    name: payload.name,
    category: payload.category,
    description: payload.description,
    image_url: payload.imageUrl,
    price: payload.price,
    stock_quantity: payload.stockQuantity,
    min_stock: payload.minStock,
    variations: payload.variations,
    active: payload.active,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };
  if (isAdmin) {
    baseRow.cost = payload.cost;
  }

  if (existingId) {
    const { error } = await supabase
      .from("products")
      .update(baseRow)
      .eq("id", existingId);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase
      .from("products")
      .insert({
        ...baseRow,
        cost: isAdmin ? payload.cost : 0,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message || "Erro ao criar produto.");

    if (payload.stockQuantity > 0) {
      await supabase.from("stock_movements").insert({
        product_id: data.id,
        type: "in",
        quantity: payload.stockQuantity,
        previous_stock: 0,
        new_stock: payload.stockQuantity,
        reason: "Estoque inicial no cadastro",
        created_by: user.id,
        created_by_name: user.fullName,
      });
    }
  }
}

export async function adjustStockSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  productId: string,
  type: Extract<StockMovementType, "in" | "out" | "adjustment">,
  quantity: number,
  reason: string
) {
  const { error } = await supabase.rpc("apply_stock_movement", {
    p_product_id: productId,
    p_type: type,
    p_quantity: quantity,
    p_reason: reason,
    p_order_id: null,
    p_actor_id: user.id,
    p_actor_name: user.fullName,
  });
  if (error) throw new Error(error.message);
}

export async function createOrderSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  order: Order,
  scheduledWindow: string,
  couponId?: string
) {
  const { data: createdOrder, error: orderErr } = await supabase
    .from("orders")
    .insert({
      order_number: order.orderNumber,
      customer_id: order.customerId,
      address_snapshot: order.address,
      status: order.status,
      subtotal: order.subtotal,
      discount_amount: order.discountAmount,
      coupon_id: couponId || null,
      delivery_fee: order.deliveryFee,
      total: order.total,
      payment_method: order.paymentMethod,
      payment_status: order.paymentStatus,
      notes: order.notes,
      created_by: user.id,
      created_by_name: user.fullName,
      updated_by: user.id,
      updated_by_name: user.fullName,
    })
    .select("id")
    .single();

  if (orderErr || !createdOrder) {
    throw new Error(orderErr?.message || "Erro ao gravar pedido.");
  }

  const orderId = createdOrder.id;

  const { error: itemsErr } = await supabase.from("order_items").insert(
    order.items.map((it) => ({
      order_id: orderId,
      product_id: it.productId,
      product_name: it.productName,
      variation_label: it.variationLabel || "",
      quantity: it.quantity,
      unit_price: it.unitPrice,
      unit_cost: it.unitCost,
      total_price: it.totalPrice,
    }))
  );
  if (itemsErr) throw new Error(itemsErr.message);

  for (const it of order.items) {
    const { error: movErr } = await supabase.rpc("apply_stock_movement", {
      p_product_id: it.productId,
      p_type: "order_deduction",
      p_quantity: it.quantity,
      p_reason: `Baixa automática — Pedido ${order.orderNumber}`,
      p_order_id: orderId,
      p_actor_id: user.id,
      p_actor_name: user.fullName,
    });
    if (movErr) throw new Error(movErr.message);
  }

  await supabase.from("order_audit_logs").insert({
    order_id: orderId,
    action: "Pedido criado com baixa automática de estoque",
    new_status: order.status,
    actor_id: user.id,
    actor_name: user.fullName,
  });

  const addressLine = [
    `${order.address.street}, ${order.address.number}`,
    order.address.complement,
  ]
    .filter(Boolean)
    .join(" - ");

  const { error: delErr } = await supabase.from("deliveries").insert({
    order_id: orderId,
    address_line: addressLine,
    neighborhood: order.address.neighborhood,
    reference_point: order.address.referencePoint || "",
    scheduled_window: scheduledWindow || "19h - 21h",
    status: "aguardando",
    delivery_fee: order.deliveryFee,
    discreet_packaging_confirmed: true,
    notes: order.notes || "",
    updated_by: user.id,
  });
  if (delErr) throw new Error(delErr.message);

  if (couponId) {
    const { data: cp } = await supabase
      .from("coupons")
      .select("used_count")
      .eq("id", couponId)
      .single();
    if (cp) {
      await supabase
        .from("coupons")
        .update({ used_count: Number(cp.used_count || 0) + 1 })
        .eq("id", couponId);
    }
  }
}

export async function updateOrderStatusSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  order: Order,
  status: OrderStatus,
  paymentStatus?: PaymentStatus
) {
  const now = new Date().toISOString();
  const nextPay =
    paymentStatus ?? (status === "cancelado" ? "estornado" : order.paymentStatus);

  const { error } = await supabase
    .from("orders")
    .update({
      status,
      payment_status: nextPay,
      updated_by: user.id,
      updated_by_name: user.fullName,
      updated_at: now,
    })
    .eq("id", order.id);
  if (error) throw new Error(error.message);

  await supabase.from("order_audit_logs").insert({
    order_id: order.id,
    action: `Status alterado para ${status}`,
    previous_status: order.status,
    new_status: status,
    actor_id: user.id,
    actor_name: user.fullName,
  });

  if (order.status !== "cancelado" && status === "cancelado") {
    for (const item of order.items) {
      await supabase.rpc("apply_stock_movement", {
        p_product_id: item.productId,
        p_type: "order_return",
        p_quantity: item.quantity,
        p_reason: `Estorno por cancelamento — Pedido ${order.orderNumber}`,
        p_order_id: order.id,
        p_actor_id: user.id,
        p_actor_name: user.fullName,
      });
    }
  }

  if (status === "em_rota" || status === "entregue") {
    const delPatch: Record<string, unknown> = {
      status,
      updated_by: user.id,
      updated_at: now,
    };
    if (status === "em_rota") delPatch.dispatched_at = now;
    if (status === "entregue") delPatch.delivered_at = now;
    await supabase.from("deliveries").update(delPatch).eq("order_id", order.id);
  }
}

export async function updateDeliverySupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  delivery: Delivery,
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
) {
  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    updated_by: user.id,
    updated_at: now,
  };
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.scheduledWindow !== undefined) row.scheduled_window = patch.scheduledWindow;
  if (patch.discreetPackagingConfirmed !== undefined)
    row.discreet_packaging_confirmed = patch.discreetPackagingConfirmed;
  if (patch.notes !== undefined) row.notes = patch.notes;
  if (patch.deliveryFee !== undefined) row.delivery_fee = patch.deliveryFee;
  if (patch.status === "em_rota" && !delivery.dispatchedAt) row.dispatched_at = now;
  if (patch.status === "entregue") row.delivered_at = now;

  const { error } = await supabase
    .from("deliveries")
    .update(row)
    .eq("id", delivery.id);
  if (error) throw new Error(error.message);

  if (patch.status === "em_rota" || patch.status === "entregue") {
    const mapped: OrderStatus = patch.status === "em_rota" ? "em_rota" : "entregue";
    await supabase
      .from("orders")
      .update({
        status: mapped,
        updated_by: user.id,
        updated_by_name: user.fullName,
        updated_at: now,
      })
      .eq("id", delivery.orderId);

    await supabase.from("order_audit_logs").insert({
      order_id: delivery.orderId,
      action:
        mapped === "em_rota"
          ? "Entrega despachada (Em rota)"
          : "Entrega concluída com sucesso",
      new_status: mapped,
      actor_id: user.id,
      actor_name: user.fullName,
    });
  }
}

export async function saveCouponSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  payload: Omit<Coupon, "id" | "usedCount" | "createdAt">,
  existingId?: string
) {
  const row = {
    code: payload.code.trim().toUpperCase().replace(/\s+/g, ""),
    description: payload.description,
    discount_type: payload.discountType,
    discount_value: payload.discountValue,
    min_order_value: payload.minOrderValue,
    max_uses: payload.maxUses,
    valid_until: payload.validUntil || null,
    active: payload.active,
  };
  if (existingId) {
    const { error } = await supabase.from("coupons").update(row).eq("id", existingId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("coupons")
      .insert({ ...row, created_by: user.id });
    if (error) throw new Error(error.message);
  }
}

export async function addExpenseSupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  payload: Omit<Expense, "id" | "createdByName" | "createdAt">
) {
  const { error } = await supabase.from("expenses").insert({
    description: payload.description,
    category: payload.category,
    amount: payload.amount,
    expense_date: payload.expenseDate,
    payment_method: payload.paymentMethod,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);
}

export async function closeDaySupabase(
  supabase: SupabaseClient,
  user: UserProfile,
  closing: Omit<DailyClosing, "id" | "closedAt">
) {
  const { error } = await supabase.from("daily_closings").upsert(
    {
      closing_date: closing.closingDate,
      total_revenue: closing.totalRevenue,
      total_expenses: closing.totalExpenses,
      gross_profit: closing.grossProfit,
      orders_count: closing.ordersCount,
      notes: closing.notes,
      closed_by: user.id,
      closed_by_name: user.fullName,
      closed_at: new Date().toISOString(),
    },
    { onConflict: "closing_date" }
  );
  if (error) throw new Error(error.message);
}
