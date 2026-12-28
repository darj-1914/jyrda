-- Jyrda - extrato de movimentações (manual)
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run
-- (Seguro rodar mais de uma vez.)

-- =========================================================================
-- Movimentações - extrato manual de aportes, compras, vendas, transferências
-- =========================================================================
create table if not exists public.movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_on date not null default current_date,
  kind text not null default 'Aporte',
  area text not null default 'Investimentos',
  asset_name text not null default '',
  symbol text not null default '',
  institution text,
  target_institution text,
  quantity numeric(20, 8) not null default 0,
  unit_price numeric(20, 8) not null default 0,
  amount numeric(20, 2) not null default 0,
  note text,
  created_at timestamptz not null default now()
);

alter table public.movements add column if not exists target_institution text;

create index if not exists movements_date_idx on public.movements (user_id, occurred_on);
create index if not exists movements_kind_idx on public.movements (user_id, kind);

alter table public.movements enable row level security;

drop policy if exists "movements_owner" on public.movements;
create policy "movements_owner" on public.movements
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
