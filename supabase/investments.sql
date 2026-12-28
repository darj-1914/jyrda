-- Jyrda - modulo de investimentos
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run
-- (Seguro rodar mais de uma vez.)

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

-- Valor atual informado manualmente (renda fixa, cofrinho, FGTS, etc. sem cotação).
alter table public.investments add column if not exists current_price numeric(20, 8) not null default 0;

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
alter table public.investments enable row level security;
alter table public.investment_snapshots enable row level security;

drop policy if exists "investments_owner" on public.investments;
create policy "investments_owner" on public.investments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "investment_snapshots_owner" on public.investment_snapshots;
create policy "investment_snapshots_owner" on public.investment_snapshots
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
