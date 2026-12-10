# Veluna — CRM Delivery (Porto Velho, RO)

CRM web completo, discreto e responsivo para operação exclusiva de **delivery de bem-estar íntimo em Porto Velho, Rondônia** (sem loja física).

Desenvolvido com **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS** e preparado para **Supabase** (PostgreSQL, Auth, Row Level Security e Storage).

---

## Principais Módulos

- **Autenticação & Permissões por Perfil**:
  - **Administrador**: acesso total (Dashboard, Clientes, Produtos + custos/margens, Pedidos, Entregas, Financeiro completo, Cupons & Recompra).
  - **Atendente**: acesso operacional (Dashboard, Clientes, Produtos sem visualização/alteração de custo, Pedidos, Entregas e Cupons/Recompra; sem acesso à aba Financeiro).
- **Dashboard**: vendas do dia/semana/mês, ticket médio, pedidos por status, produtos mais vendidos, fila de entregas e alertas de estoque baixo.
- **Clientes**: nome ou apelido, WhatsApp (com botão direto `wa.me`), múltiplos endereços em Porto Velho (bairros com taxa sugerida e ponto de referência), histórico de pedidos, total gasto, última compra, observações operacionais (sem armazenamento de preferências íntimas) e consentimento explícito para marketing.
- **Produtos & Estoque**: foto (upload para Supabase Storage ou URL), categoria, descrição, preço, custo (somente Admin), estoque, estoque mínimo, variações, ativo/inativo, trava contra estoque negativo e histórico de movimentações.
- **Pedidos**: criação manual com múltiplos itens/variações, cupom ou desconto manual, taxa de entrega, forma e status de pagamento, baixa automática de estoque, estorno automático ao cancelar e trilha de auditoria (`criado por` / `alterado por`).
- **Entregas**: endereço, bairro, referência, janela de horário, horários de saída e entrega, taxa, confirmação de embalagem discreta e ações rápidas (`Em rota` / `Entregue`).
- **Financeiro (exclusivo Administrador)**: receitas por período, breakdown por forma de pagamento, margem bruta (CPV), despesas simples e fechamento diário consolidado.
- **Cupons & Recompra**: gestão de cupons percentuais/fixos e lista de clientes inativos elegíveis respeitando estritamente o consentimento de marketing, com botão de mensagem discreta no WhatsApp.

---

## Como Rodar Localmente (Modo Demonstração Imediato)

Sem configurar o Supabase, o projeto inicia automaticamente em **Modo Demonstração** (persistido em `localStorage`) com dados realistas de Porto Velho e dois perfis prontos para teste:

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000` e faça login com um dos perfis de demonstração:

| Perfil | E-mail | Senha | Permissões |
| --- | --- | --- | --- |
| **Administrador** | `admin@veluna.com.br` | `admin123` | Acesso total (inclui custos e Financeiro) |
| **Atendente** | `atendente@veluna.com.br` | `atendente123` | Operação sem custos e sem Financeiro |

---

## Configuração do Supabase (Produção)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No **SQL Editor** do Supabase, execute na ordem:
   1. `supabase/schema.sql` — cria tabelas, índices, view segura para atendente (`products_attendant_view`), trigger de perfil e função atômica anti-estoque negativo (`apply_stock_movement`).
   2. `supabase/rls_policies.sql` — ativa Row Level Security (RLS) em todas as tabelas, restringe `expenses` e `daily_closings` ao perfil `admin` e cria o bucket `product-images` no Storage.
3. No **Authentication > Users**, crie os usuários da equipe. Em seguida, defina o perfil no SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin', full_name = 'Nome da Gestora' WHERE email = 'seu-email@dominio.com';
   ```
4. Copie `.env.example` para `.env.local` e preencha suas chaves públicas:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA-CHAVE-ANON
   NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET=product-images
   ```
   > **Segurança**: nunca coloque a `service_role` key no frontend ou em commits Git. O arquivo `.gitignore` já protege `.env.local`.

---

## Publicação Online (Vercel)

1. Suba o repositório para o GitHub (verifique que `.env.local` não está versionado).
2. Importe o repositório na [Vercel](https://vercel.com).
3. Em **Settings > Environment Variables**, adicione `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET`.
4. Clique em **Deploy**.

---

## Scripts Disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento.
- `npm run build` — gera o build de produção e valida TypeScript/Next.js.
- `npm run start` — executa o build de produção localmente.
- `npm run lint` — verifica regras de lint.
