-- Jyrda - schema inicial
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run

-- =========================================================================
-- Extensões
-- =========================================================================
create extension if not exists "pgcrypto";

-- =========================================================================
-- Configurações do usuário
-- =========================================================================
create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  whatsapp_number text,
  monthly_income numeric(14, 2) not null default 0,
  opening_balance numeric(14, 2) not null default 0,
  opening_balance_year int,
  opening_balance_month int,
  seeded boolean not null default false,
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- Categorias de gasto do dia
-- =========================================================================
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- Gastos do dia (isolados dos dashboards - servem para gráficos)
-- =========================================================================
create table if not exists public.daily_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  spent_on date not null default current_date,
  category_id uuid references public.expense_categories (id) on delete set null,
  description text,
  amount numeric(14, 2) not null check (amount >= 0),
  payment_method text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- Gastos fixos & assinaturas (registro com dia de pagamento)
-- =========================================================================
create table if not exists public.recurring_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  amount numeric(14, 2) not null default 0,
  due_day int check (due_day between 1 and 31),
  periodicity text not null default 'mensal' check (periodicity in ('mensal', 'anual')),
  month_of_year int check (month_of_year between 1 and 12),
  payment_method text,
  category text,
  dispensable boolean not null default false,
  variable boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- Dashboard - lançamentos por mês (receitas e despesas)
-- =========================================================================
create table if not exists public.monthly_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year int not null,
  month int not null check (month between 1 and 12),
  kind text not null check (kind in ('receita', 'despesa')),
  name text not null,
  amount numeric(14, 2) not null default 0,
  due_day int check (due_day between 1 and 31),
  category text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists daily_expenses_spent_on_idx on public.daily_expenses (user_id, spent_on desc);
create index if not exists monthly_entries_period_idx on public.monthly_entries (user_id, year, month);

-- =========================================================================
-- Investimentos - posições (posição + preço médio)
-- =========================================================================
create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  symbol text not null default '',
  asset_class text not null default 'Outros',
  institution text,
  quantity numeric(20, 8) not null default 0,
  avg_price numeric(20, 8) not null default 0,
  current_price numeric(20, 8) not null default 0,
  quote_currency text not null default 'BRL' check (quote_currency in ('BRL', 'USD')),
  note text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- Investimentos - histórico diário do patrimônio (evolução)
-- =========================================================================
create table if not exists public.investment_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  snapshot_date date not null,
  total_value numeric(20, 2) not null default 0,
  total_cost numeric(20, 2) not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, snapshot_date)
);

create index if not exists investments_class_idx on public.investments (user_id, asset_class);
create index if not exists investment_snapshots_date_idx on public.investment_snapshots (user_id, snapshot_date);

-- =========================================================================
-- Row Level Security
-- =========================================================================
alter table public.settings enable row level security;
alter table public.expense_categories enable row level security;
alter table public.daily_expenses enable row level security;
alter table public.recurring_bills enable row level security;
alter table public.monthly_entries enable row level security;
alter table public.investments enable row level security;
alter table public.investment_snapshots enable row level security;

drop policy if exists "settings_owner" on public.settings;
create policy "settings_owner" on public.settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "expense_categories_owner" on public.expense_categories;
create policy "expense_categories_owner" on public.expense_categories
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "daily_expenses_owner" on public.daily_expenses;
create policy "daily_expenses_owner" on public.daily_expenses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "recurring_bills_owner" on public.recurring_bills;
create policy "recurring_bills_owner" on public.recurring_bills
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "monthly_entries_owner" on public.monthly_entries;
create policy "monthly_entries_owner" on public.monthly_entries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "investments_owner" on public.investments;
create policy "investments_owner" on public.investments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "investment_snapshots_owner" on public.investment_snapshots;
create policy "investment_snapshots_owner" on public.investment_snapshots
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
