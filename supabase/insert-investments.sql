-- Jyrda - inserir posições de investimentos (Daycoval, XP, Binance, Itaú, FGTS)
-- Rodar no Supabase: SQL Editor > New query > Run
-- (Seguro rodar mais de uma vez: apaga só as posições DESTE usuário e reinsere.)
--
-- Regras aplicadas:
--   * Saldo/valor atual informado -> current_price (não há cotação para renda fixa,
--     cofrinho, tesouro e FGTS), com quantity = 1.
--   * Preço médio não informado -> avg_price = 0 (a rentabilidade aparece "—" até
--     você preencher).
--   * Cripto é cotada em USD (quote_currency = 'USD'); o app converte pelo dólar.

-- Garante a coluna de valor atual mesmo que a tabela tenha sido criada numa versão antiga.
alter table public.investments add column if not exists current_price numeric(20, 8) not null default 0;

delete from public.investments
where user_id = (select user_id from public.settings limit 1);

insert into public.investments
  (user_id, name, symbol, asset_class, institution, quantity, avg_price, current_price, quote_currency, note)
select
  (select user_id from public.settings limit 1),
  v.name, v.symbol, v.asset_class, v.institution,
  v.quantity, v.avg_price, v.current_price, v.quote_currency, v.note
from (values
  -- 1) DAYCOVAL ---------------------------------------------------------------
  ('LCA Banco Original CDI 93%', '', 'Renda Fixa', 'Daycoval', 1, 10000.00, 11684.39, 'BRL',
   'Aplicado em 24/09/2025, vence 15/09/2027 (721 dias)'),

  -- 2) XP INVESTIMENTOS - FIIs -------------------------------------------------
  ('BTLG11', 'BTLG11.SA', 'FII', 'XP Investimentos', 100, 0, 0, 'BRL', null),
  ('GGRC11', 'GGRC11.SA', 'FII', 'XP Investimentos', 1080, 0, 0, 'BRL', null),
  ('HGCR11', 'HGCR11.SA', 'FII', 'XP Investimentos', 100, 0, 0, 'BRL', null),
  ('HGLG11', 'HGLG11.SA', 'FII', 'XP Investimentos', 80, 0, 0, 'BRL', null),
  ('KNCR11', 'KNCR11.SA', 'FII', 'XP Investimentos', 70, 0, 0, 'BRL', null),
  ('MXRF11', 'MXRF11.SA', 'FII', 'XP Investimentos', 1000, 0, 0, 'BRL', null),
  ('XPML11', 'XPML11.SA', 'FII', 'XP Investimentos', 120, 0, 0, 'BRL', null),

  -- 2) XP INVESTIMENTOS - Ações -----------------------------------------------
  ('BBAS3', 'BBAS3.SA', 'Ação', 'XP Investimentos', 30, 0, 0, 'BRL', null),
  ('BBSE3', 'BBSE3.SA', 'Ação', 'XP Investimentos', 50, 0, 0, 'BRL', null),
  ('EGIE3', 'EGIE3.SA', 'Ação', 'XP Investimentos', 14, 0, 0, 'BRL', null),
  ('ITUB4', 'ITUB4.SA', 'Ação', 'XP Investimentos', 51, 0, 0, 'BRL', null),
  ('PETR4', 'PETR4.SA', 'Ação', 'XP Investimentos', 190, 0, 0, 'BRL', null),
  ('VALE3', 'VALE3.SA', 'Ação', 'XP Investimentos', 45, 0, 0, 'BRL', null),
  ('VIVT3', 'VIVT3.SA', 'Ação', 'XP Investimentos', 40, 0, 0, 'BRL', null),

  -- 2) XP INVESTIMENTOS - ETFs ------------------------------------------------
  ('IVVB11', 'IVVB11.SA', 'ETF', 'XP Investimentos', 20, 0, 0, 'BRL', null),
  ('GOLD11', 'GOLD11.SA', 'ETF', 'XP Investimentos', 270, 0, 0, 'BRL', null),

  -- 3) BINANCE -----------------------------------------------------------------
  ('BRL', '', 'Outros', 'Binance', 0.0071086, 0, 1, 'BRL', 'Saldo em reais'),
  ('BTC', 'BTC-USD', 'Cripto', 'Binance', 0.00666864, 0, 0, 'USD', null),
  ('ETH', 'ETH-USD', 'Cripto', 'Binance', 0.04508225, 0, 0, 'USD', null),
  ('SXT', 'SXT-USD', 'Cripto', 'Binance', 1.58489466, 0, 0, 'USD', null),
  ('USDT', 'USDT-USD', 'Cripto', 'Binance', 0.001, 0, 0, 'USD', null),

  -- 4) ITAÚ PERSONALITE - Renda fixa / cofrinho -------------------------------
  ('Cofrinho 100% CDI', '', 'Renda Fixa', 'Itaú', 1, 0, 39199.45, 'BRL', null),
  ('MXRF12', '', 'Renda Fixa', 'Itaú', 1, 0, 6.90, 'BRL', null),

  -- 4) ITAÚ PERSONALITE - FIIs -------------------------------------------------
  ('GGRC11', 'GGRC11.SA', 'FII', 'Itaú', 220, 0, 0, 'BRL', null),
  ('KNCR11', 'KNCR11.SA', 'FII', 'Itaú', 20, 0, 0, 'BRL', null),
  ('MXRF11', 'MXRF11.SA', 'FII', 'Itaú', 200, 0, 0, 'BRL', null),
  ('HGCR11', 'HGCR11.SA', 'FII', 'Itaú', 50, 0, 0, 'BRL', null),
  ('BTLG11', 'BTLG11.SA', 'FII', 'Itaú', 30, 0, 0, 'BRL', null),
  ('XPML11', 'XPML11.SA', 'FII', 'Itaú', 70, 0, 0, 'BRL', null),
  ('HGLG11', 'HGLG11.SA', 'FII', 'Itaú', 30, 0, 0, 'BRL', null),

  -- 4) ITAÚ PERSONALITE - Tesouro Direto --------------------------------------
  ('Tesouro Prefixado 2028', '', 'Tesouro Direto', 'Itaú', 1, 0, 5248.70, 'BRL', null),
  ('Tesouro IPCA+ com Juros Semestrais 2035', '', 'Tesouro Direto', 'Itaú', 1, 0, 2307.94, 'BRL', null),
  ('Tesouro Selic 2027', '', 'Tesouro Direto', 'Itaú', 1, 0, 1647.36, 'BRL', null),

  -- 4) ITAÚ PERSONALITE - Ações ------------------------------------------------
  ('BBAS3', 'BBAS3.SA', 'Ação', 'Itaú', 70, 0, 0, 'BRL', null),

  -- 5) FGTS CAIXA --------------------------------------------------------------
  ('FGTS - Stefanini', '', 'Outros', 'Caixa', 1, 0, 17494.03, 'BRL', null),
  ('FGTS - Samsung', '', 'Outros', 'Caixa', 1, 0, 461.54, 'BRL', null),
  ('FGTS - MV Sistemas', '', 'Outros', 'Caixa', 1, 0, 534.16, 'BRL', null)
) as v(name, symbol, asset_class, institution, quantity, avg_price, current_price, quote_currency, note);
