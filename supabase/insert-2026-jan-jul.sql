-- Jyrda - lançamentos de Jan a Jul/2026 (histórico, apenas para rastreio)
-- Rodar no Supabase: SQL Editor > New query > Run
-- A base (opening_balance) NÃO é alterada: estes meses ficam "antes do início"
-- e não entram no saldo acumulado (Agosto em diante permanece igual).
--
-- Observação: a "receita" de cada mês é lançada como "Salário Fixo" (28.960),
-- pois meses antes do início não recebem o "Entradas por mês" automático.

delete from public.monthly_entries
where year = 2026
  and month between 1 and 7
  and user_id = (select user_id from public.settings limit 1);

insert into public.monthly_entries
  (user_id, year, month, kind, name, amount, due_day, category, sort_order)
select
  (select user_id from public.settings limit 1),
  v.year, v.month, v.kind, v.name, v.amount, v.due_day, v.category, v.sort_order
from (values
  (2026, 1, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 1, 'despesa', 'CC - Platinum Itau', 265.56, 8, 'Cartões', 1),
  (2026, 1, 'despesa', 'CC - Black Uniclass', 337.10, 8, 'Cartões', 2),
  (2026, 1, 'despesa', 'CC - C6', 6613.69, 10, 'Cartões', 3),
  (2026, 1, 'despesa', 'CC - Black Personalite', 7020.87, 8, 'Cartões', 4),
  (2026, 1, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 1, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 1, 'despesa', 'CC - Nubank', 32.00, 8, 'Cartões', 7),
  (2026, 1, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 1, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 1, 'despesa', 'Apartamento', 3550.00, 25, 'Moradia', 10),
  (2026, 1, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11),

  (2026, 2, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 2, 'despesa', 'CC - Platinum Itau', 0.00, 8, 'Cartões', 1),
  (2026, 2, 'despesa', 'CC - Black Uniclass', 337.10, 8, 'Cartões', 2),
  (2026, 2, 'despesa', 'CC - C6', 2281.14, 10, 'Cartões', 3),
  (2026, 2, 'despesa', 'CC - Black Personalite', 1000.00, 8, 'Cartões', 4),
  (2026, 2, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 2, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 2, 'despesa', 'CC - Nubank', 32.00, 8, 'Cartões', 7),
  (2026, 2, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 2, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 2, 'despesa', 'Apartamento', 3600.00, 25, 'Moradia', 10),
  (2026, 2, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11),

  (2026, 3, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 3, 'despesa', 'CC - Platinum Itau', 0.00, 8, 'Cartões', 1),
  (2026, 3, 'despesa', 'CC - Black Uniclass', 337.10, 8, 'Cartões', 2),
  (2026, 3, 'despesa', 'CC - C6', 1791.41, 10, 'Cartões', 3),
  (2026, 3, 'despesa', 'CC - Black Personalite', 550.00, 8, 'Cartões', 4),
  (2026, 3, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 3, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 3, 'despesa', 'CC - Nubank', 32.00, 8, 'Cartões', 7),
  (2026, 3, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 3, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 3, 'despesa', 'Apartamento', 3650.00, 25, 'Moradia', 10),
  (2026, 3, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11),

  (2026, 4, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 4, 'despesa', 'CC - Platinum Itau', 0.00, 8, 'Cartões', 1),
  (2026, 4, 'despesa', 'CC - Black Uniclass', 218.02, 8, 'Cartões', 2),
  (2026, 4, 'despesa', 'CC - C6', 453.02, 10, 'Cartões', 3),
  (2026, 4, 'despesa', 'CC - Black Personalite', 68.00, 8, 'Cartões', 4),
  (2026, 4, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 4, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 4, 'despesa', 'CC - Nubank', 32.00, 8, 'Cartões', 7),
  (2026, 4, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 4, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 4, 'despesa', 'Apartamento', 3700.00, 25, 'Moradia', 10),
  (2026, 4, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11),

  (2026, 5, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 5, 'despesa', 'CC - Platinum Itau', 0.00, 8, 'Cartões', 1),
  (2026, 5, 'despesa', 'CC - Black Uniclass', 218.02, 8, 'Cartões', 2),
  (2026, 5, 'despesa', 'CC - C6', 308.28, 10, 'Cartões', 3),
  (2026, 5, 'despesa', 'CC - Black Personalite', 68.00, 8, 'Cartões', 4),
  (2026, 5, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 5, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 5, 'despesa', 'CC - Nubank', 0.00, 8, 'Cartões', 7),
  (2026, 5, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 5, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 5, 'despesa', 'Apartamento', 3750.00, 25, 'Moradia', 10),
  (2026, 5, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11),

  (2026, 6, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 6, 'despesa', 'CC - Platinum Itau', 0.00, 8, 'Cartões', 1),
  (2026, 6, 'despesa', 'CC - Black Uniclass', 0.00, 8, 'Cartões', 2),
  (2026, 6, 'despesa', 'CC - C6', 308.28, 10, 'Cartões', 3),
  (2026, 6, 'despesa', 'CC - Black Personalite', 68.00, 8, 'Cartões', 4),
  (2026, 6, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 6, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 6, 'despesa', 'CC - Nubank', 0.00, 8, 'Cartões', 7),
  (2026, 6, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 6, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 6, 'despesa', 'Apartamento', 3800.00, 25, 'Moradia', 10),
  (2026, 6, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11),

  (2026, 7, 'receita', 'Salário Fixo', 28960.00, 5, 'Receita', 0),
  (2026, 7, 'despesa', 'CC - Platinum Itau', 0.00, 8, 'Cartões', 1),
  (2026, 7, 'despesa', 'CC - Black Uniclass', 0.00, 8, 'Cartões', 2),
  (2026, 7, 'despesa', 'CC - C6', 308.28, 10, 'Cartões', 3),
  (2026, 7, 'despesa', 'CC - Black Personalite', 252.00, 8, 'Cartões', 4),
  (2026, 7, 'despesa', 'Plano de Celular - TIM', 95.00, 7, 'Telecom & Internet', 5),
  (2026, 7, 'despesa', 'Internet', 120.00, 11, 'Telecom & Internet', 6),
  (2026, 7, 'despesa', 'CC - Nubank', 0.00, 8, 'Cartões', 7),
  (2026, 7, 'despesa', 'Personal', 560.00, 1, 'Academia & Bem-estar', 8),
  (2026, 7, 'despesa', 'Aulas de Inglês', 675.00, 31, 'Educação & Desenvolvimento', 9),
  (2026, 7, 'despesa', 'Apartamento', 3850.00, 25, 'Moradia', 10),
  (2026, 7, 'despesa', 'Gasto de Casa', 5000.00, 25, 'Moradia', 11)
) as v(year, month, kind, name, amount, due_day, category, sort_order);

-- Conferência: total por mês (esperado)
-- Jan: receita 28960.00 / despesa 24269.22
-- Fev: receita 28960.00 / despesa 13700.24
-- Mar: receita 28960.00 / despesa 12810.51
-- Abr: receita 28960.00 / despesa 10921.04
-- Mai: receita 28960.00 / despesa 10794.30
-- Jun: receita 28960.00 / despesa 10626.28
-- Jul: receita 28960.00 / despesa 10860.28
select year, month, kind, sum(amount) as total
from public.monthly_entries
where year = 2026 and month between 1 and 7
group by year, month, kind
order by month, kind;
