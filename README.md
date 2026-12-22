# jyrda

Controle financeiro pessoal, simples e direto, feito para usar no celular.

Substitui a planilha antiga (em `planilhaAtualVelha/`) por uma web app leve:

- **Dashboard** — contas de cada mês de 2026 e 2027, com saldo inicial, receitas, despesas, lucro e saldo final encadeados.
- **Gastos** — registro de gasto diário por categoria. Fica separado do dashboard e serve para os gráficos de onde o dinheiro se concentra.
- **Fixos** — gastos fixos e assinaturas (mensais e anuais) com o dia de pagamento de cada item.
- **Ajustes** — WhatsApp, renda mensal, saldo inicial, categorias e importação dos dados da planilha.
- Cada módulo tem um botão que monta a mensagem e abre o WhatsApp para enviar (`wa.me`).

## Stack

Next.js (App Router) + React + TypeScript + Tailwind CSS, com Supabase (Postgres + Auth) e deploy na Vercel. Tudo no plano gratuito.

## Como rodar

1. Crie um projeto grátis em [supabase.com](https://supabase.com).
2. No **SQL Editor**, cole e rode o conteúdo de `supabase/schema.sql`.
3. Em **Project Settings > API**, copie a **Project URL** e a **anon public key**.
4. Crie um `.env.local` a partir do `.env.local.example` e preencha:

   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

5. Instale e rode:

   ```
   npm install
   npm run dev
   ```

6. Abra `http://localhost:3000`, crie sua conta e vá em **Ajustes > Importar dados** para trazer as categorias, os gastos fixos e o dashboard da planilha.

## Deploy gratuito (Vercel)

1. Suba o repositório para o GitHub.
2. Importe o projeto na [vercel.com](https://vercel.com).
3. Adicione as duas variáveis de ambiente (`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Deploy. Abra a URL no celular e use "Adicionar à tela de início" para instalar como app.

## Estrutura

```
src/app          páginas (dashboard, gastos, fixos, config)
src/components   UI, ícones, shell de navegação e login
src/lib          dados (Supabase), formatação, seed e WhatsApp
supabase         schema.sql
public           ícone e manifest (PWA)
```
