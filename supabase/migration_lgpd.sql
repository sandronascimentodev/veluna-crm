-- ==============================================================================
-- VELUNA CRM — MIGRAÇÃO LGPD (Art. 7º e Art. 18 da Lei nº 13.709/2018)
-- Execute este script no SQL Editor do Supabase (não apaga dados existentes).
-- ==============================================================================

-- 1. Campos de auditoria de consentimento e anonimização em customers
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS marketing_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

-- Preenche data inicial para clientes que já haviam autorizado marketing
UPDATE public.customers
SET marketing_consent_at = COALESCE(updated_at, created_at, NOW())
WHERE marketing_consent = TRUE AND marketing_consent_at IS NULL;

-- 2. Função segura (exclusiva Admin) para anonimizar dados pessoais preservando o histórico financeiro
CREATE OR REPLACE FUNCTION public.anonymize_customer_lgpd(p_customer_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado: somente administradores podem anonimizar dados (LGPD).';
  END IF;

  -- Anonimiza ficha do cliente
  UPDATE public.customers
  SET display_name = 'Cliente anonimizado (LGPD)',
      whatsapp = '',
      marketing_consent = FALSE,
      marketing_consent_at = NOW(),
      operational_notes = '',
      anonymized_at = NOW(),
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = p_customer_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente não encontrado.';
  END IF;

  -- Remove endereços salvos do cliente
  DELETE FROM public.customer_addresses
  WHERE customer_id = p_customer_id;

  -- Remove dados pessoais do snapshot de endereço nos pedidos (preserva bairro e valores financeiros)
  UPDATE public.orders
  SET address_snapshot = jsonb_build_object(
        'label', 'Anonimizado',
        'street', 'Removido (LGPD)',
        'number', '',
        'complement', '',
        'neighborhood', COALESCE(address_snapshot->>'neighborhood', 'Porto Velho'),
        'referencePoint', ''
      ),
      notes = '',
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE customer_id = p_customer_id;

  -- Remove endereço exato e observações das entregas vinculadas (preserva bairro e taxa)
  UPDATE public.deliveries
  SET address_line = 'Endereço removido (LGPD)',
      reference_point = '',
      notes = '',
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE order_id IN (SELECT id FROM public.orders WHERE customer_id = p_customer_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.anonymize_customer_lgpd(UUID) TO authenticated;
