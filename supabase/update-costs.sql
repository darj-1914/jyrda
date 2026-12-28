-- Jyrda - preenche o preço médio (custo) dos ativos que estavam sem custo
--         e lanca o saque do Cofrinho Itau no Extrato.
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run
-- (Seguro rodar mais de uma vez: e idempotente e nao apaga nada.)

-- =========================================================================
-- 1) Preco medio por ativo (media ponderada do historico de compras)
--    Obs.: avg_price e sempre em BRL por unidade. Para cripto, mesmo com
--    quote_currency = 'USD', o custo guardado e o preco em reais por unidade.
-- =========================================================================
update public.investments i
set avg_price = v.avg_price
from (values
  ('PETR4.SA',   32.1030526),
  ('VALE3.SA',   58.12),
  ('ITUB4.SA',   38.5625490),
  ('BBSE3.SA',   33.04),
  ('BBAS3.SA',   24.531),
  ('VIVT3.SA',   33.69),
  ('EGIE3.SA',   30.4242857),
  ('XPML11.SA',  107.4360526),
  ('HGLG11.SA',  158.863),
  ('HGCR11.SA',  94.7010667),
  ('BTLG11.SA',  103.2162308),
  ('GGRC11.SA',  9.9371769),
  ('MXRF11.SA',  9.6915167),
  ('KNCR11.SA',  104.8717778),
  ('IVVB11.SA',  397.4975),
  ('GOLD11.SA',  20.9681481),
  ('BTC-USD',    581454.52),
  ('ETH-USD',    20404.48)
) as v(symbol, avg_price)
where i.user_id = (select user_id from public.settings limit 1)
  and i.symbol = v.symbol;

-- Tesouro Direto (guardado com symbol vazio): casa pelo nome.
-- Custo restante = o que sobrou apos as vendas informadas.
update public.investments i
set avg_price = v.avg_price
from (values
  ('Tesouro Prefixado 2028', 4513.14),
  ('Tesouro IPCA+ com Juros Semestrais 2035', 2190.11),
  ('Tesouro Selic 2027', 1234.78)
) as v(name, avg_price)
where i.user_id = (select user_id from public.settings limit 1)
  and i.name = v.name;

-- =========================================================================
-- 2) Extrato - saque do Cofrinho Itau (R$ 739,55) de hoje
-- =========================================================================
insert into public.movements
  (user_id, occurred_on, kind, area, asset_name, symbol, institution,
   target_institution, quantity, unit_price, amount, note)
select
  (select user_id from public.settings limit 1),
  current_date, 'Resgate', 'Investimentos', 'Cofrinho 100% CDI', '',
  'Itaú', null, 0, 0, 739.55, 'Saque do cofrinho'
where not exists (
  select 1
  from public.movements m
  where m.user_id = (select user_id from public.settings limit 1)
    and m.occurred_on = current_date
    and m.kind = 'Resgate'
    and m.asset_name = 'Cofrinho 100% CDI'
    and m.amount = 739.55
);
