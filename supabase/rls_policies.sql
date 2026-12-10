-- ==============================================================================
-- VELUNA CRM — ROW LEVEL SECURITY (RLS) & STORAGE POLICIES
-- Perfis:
--   1. admin     -> acesso total (incluindo custos, despesas e fechamento diário)
--   2. attendant -> clientes, produtos (sem custo sensível), pedidos, entregas e cupons
-- ==============================================================================

-- Função auxiliar segura para ler o perfil do usuário logado
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() = 'admin', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() IN ('admin', 'attendant'), FALSE);
$$;

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_closings ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- PROFILES
-- ------------------------------------------------------------------------------
CREATE POLICY "profiles_select_self_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_manage_admin" ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- CUSTOMERS & ADDRESSES (Admin e Atendente)
-- ------------------------------------------------------------------------------
CREATE POLICY "customers_staff_select" ON public.customers
  FOR SELECT USING (public.is_staff());

CREATE POLICY "customers_staff_insert" ON public.customers
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "customers_staff_update" ON public.customers
  FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "customers_admin_delete" ON public.customers
  FOR DELETE USING (public.is_admin());

CREATE POLICY "addresses_staff_all" ON public.customer_addresses
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ------------------------------------------------------------------------------
-- PRODUCTS & STOCK MOVEMENTS (Admin total; Atendente sem delete e sem acesso a custo via view/API)
-- ------------------------------------------------------------------------------
CREATE POLICY "products_staff_select" ON public.products
  FOR SELECT USING (public.is_staff());

CREATE POLICY "products_staff_insert" ON public.products
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "products_staff_update" ON public.products
  FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "products_admin_delete" ON public.products
  FOR DELETE USING (public.is_admin());

CREATE POLICY "stock_movements_staff_select" ON public.stock_movements
  FOR SELECT USING (public.is_staff());

CREATE POLICY "stock_movements_staff_insert" ON public.stock_movements
  FOR INSERT WITH CHECK (public.is_staff());

-- ------------------------------------------------------------------------------
-- COUPONS, ORDERS, ORDER ITEMS, AUDIT LOGS & DELIVERIES
-- ------------------------------------------------------------------------------
CREATE POLICY "coupons_staff_select" ON public.coupons
  FOR SELECT USING (public.is_staff());

CREATE POLICY "coupons_staff_write" ON public.coupons
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "coupons_staff_update" ON public.coupons
  FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "coupons_admin_delete" ON public.coupons
  FOR DELETE USING (public.is_admin());

CREATE POLICY "orders_staff_select" ON public.orders
  FOR SELECT USING (public.is_staff());

CREATE POLICY "orders_staff_insert" ON public.orders
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "orders_staff_update" ON public.orders
  FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "order_items_staff_all" ON public.order_items
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "order_audit_staff_select" ON public.order_audit_logs
  FOR SELECT USING (public.is_staff());

CREATE POLICY "order_audit_staff_insert" ON public.order_audit_logs
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "deliveries_staff_all" ON public.deliveries
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ------------------------------------------------------------------------------
-- FINANCEIRO SENSÍVEL: EXPENSES & DAILY CLOSINGS (EXCLUSIVO ADMIN)
-- ------------------------------------------------------------------------------
CREATE POLICY "expenses_admin_only" ON public.expenses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "daily_closings_admin_only" ON public.daily_closings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- STORAGE BUCKET PARA FOTOS DE PRODUTOS (Supabase Storage)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "product_images_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

CREATE POLICY "product_images_staff_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-images' AND public.is_staff());

CREATE POLICY "product_images_staff_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND public.is_staff());

CREATE POLICY "product_images_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND public.is_admin());

-- ------------------------------------------------------------------------------
-- PERMISSÕES DE SCHEMA E TABELAS PARA USUÁRIOS AUTENTICADOS (protegido por RLS)
-- ------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

