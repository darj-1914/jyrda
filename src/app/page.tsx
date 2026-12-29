"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ensureSettings,
  listCategories,
  listDailyExpenses,
  listInvestments,
  listMovements,
  listMonthlyEntries,
  listRecurringBills,
} from "@/lib/api";
import { buildMonthSummaries, nextDueGroup } from "@/lib/dashboard";
import { buildPositions, type Position } from "@/lib/portfolio";
import { fetchQuotes, type Quote } from "@/lib/quotes";
import {
  MONTH_NAMES,
  daysInMonth,
  formatBRL,
  formatDateShort,
  formatDay,
  toISO,
  todayISO,
  weekdayLabel,
} from "@/lib/format";
import type {
  DailyExpense,
  ExpenseCategory,
  Investment,
  MonthlyEntry,
  Movement,
  RecurringBill,
  Settings,
} from "@/lib/types";
import { useLoader } from "@/lib/use-loader";
import { Card, Stat } from "@/components/ui";
import {
  IconBriefcase,
  IconCalendar,
  IconRepeat,
  IconWallet,
} from "@/components/icons";

interface OverviewData {
  settings: Settings;
  entries: MonthlyEntry[];
  investments: Investment[];
  bills: RecurringBill[];
  movements: Movement[];
  categories: ExpenseCategory[];
  monthExpenses: DailyExpense[];
  prevExpenses: DailyExpense[];
}

const MOVEMENT_TONES: Record<string, string> = {
  Aporte: "bg-emerald-50 text-emerald-600",
  Entrada: "bg-emerald-50 text-emerald-600",
  Compra: "bg-sky-50 text-sky-600",
  Transferência: "bg-indigo-50 text-indigo-600",
  Resgate: "bg-amber-50 text-amber-600",
  Venda: "bg-rose-50 text-rose-600",
  Saída: "bg-rose-50 text-rose-600",
};

const RECENT_MOVEMENTS = 5;

function signed(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatBRL(value)}`;
}

export default function DashboardPage() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  const { data, loading, error } = useLoader<OverviewData>(async () => {
    const monthFrom = toISO(new Date(currentYear, currentMonth - 1, 1));
    const monthTo = toISO(
      new Date(currentYear, currentMonth - 1, daysInMonth(currentYear, currentMonth)),
    );
    const prevFrom = toISO(new Date(currentYear, currentMonth - 2, 1));
    const prevTo = toISO(
      new Date(currentYear, currentMonth - 2, daysInMonth(currentYear, currentMonth - 1)),
    );

    const [settings, entries, investments, bills, movements, categories, monthExpenses, prevExpenses] =
      await Promise.all([
        ensureSettings(),
        listMonthlyEntries(),
        listInvestments(),
        listRecurringBills(),
        listMovements(),
        listCategories(),
        listDailyExpenses(monthFrom, monthTo),
        listDailyExpenses(prevFrom, prevTo),
      ]);

    return {
      settings,
      entries,
      investments,
      bills,
      movements,
      categories,
      monthExpenses,
      prevExpenses,
    };
  }, []);

  const [quotes, setQuotes] = useState<Record<string, Quote>>({});

  const symbolsKey = useMemo(
    () => (data?.investments ?? []).map((item) => item.symbol).filter(Boolean).join(","),
    [data],
  );

  useEffect(() => {
    let active = true;

    async function run() {
      if (!symbolsKey) {
        setQuotes({});
        return;
      }

      try {
        const result = await fetchQuotes(symbolsKey.split(","));

        if (active) {
          setQuotes(result.quotes);
        }
      } catch {
        // Mantém as cotações anteriores em caso de falha.
      }
    }

    run();

    return () => {
      active = false;
    };
  }, [symbolsKey]);

  const portfolio = useMemo(() => {
    const positions = buildPositions(data?.investments ?? [], quotes);
    const totalValue = positions.reduce((sum, item) => sum + item.value, 0);
    const totalCost = positions.reduce((sum, item) => sum + (item.costKnown ? item.cost : 0), 0);
    const totalProfit = positions.reduce((sum, item) => sum + (item.profit ?? 0), 0);
    const dayChange = positions.reduce((sum, item) => sum + item.dayChange, 0);
    const prevValue = totalValue - dayChange;
    const rated = positions.filter(
      (item): item is Position & { profit: number; profitPct: number } => item.profitPct !== null,
    );
    const best = [...rated].sort((a, b) => b.profitPct - a.profitPct)[0] ?? null;
    const worstSorted = [...rated].sort((a, b) => a.profitPct - b.profitPct);
    const worst =
      best && worstSorted[0] && worstSorted[0].investment.id !== best.investment.id
        ? worstSorted[0]
        : null;

    return {
      totalValue,
      totalProfit,
      totalProfitPct: totalCost > 0 ? (totalProfit / totalCost) * 100 : 0,
      dayChange,
      dayChangePct: prevValue > 0 ? (dayChange / prevValue) * 100 : 0,
      best,
      worst,
    };
  }, [data, quotes]);

  const summaries = useMemo(() => {
    if (!data) {
      return [];
    }

    const years = new Set<number>([currentYear]);
    data.entries.forEach((entry) => years.add(entry.year));

    if (data.settings.opening_balance_year) {
      years.add(data.settings.opening_balance_year);
    }

    const minYear = Math.min(...years);
    const range: number[] = [];

    for (let year = minYear; year <= currentYear; year += 1) {
      range.push(year);
    }

    return buildMonthSummaries(data.entries, data.settings, range);
  }, [data, currentYear]);

  const mesAtual = summaries.find(
    (summary) => summary.year === currentYear && summary.month === currentMonth,
  );
  const capitalAtual = mesAtual?.saldoFinal ?? 0;
  const resultadoMes = mesAtual?.lucro ?? 0;

  const gastos = useMemo(() => {
    const total = (data?.monthExpenses ?? []).reduce((sum, item) => sum + Number(item.amount), 0);
    const totalPrev = (data?.prevExpenses ?? []).reduce((sum, item) => sum + Number(item.amount), 0);
    const map = new Map<string, number>();

    (data?.monthExpenses ?? []).forEach((expense) => {
      const key = expense.category_id ?? "__none__";
      map.set(key, (map.get(key) ?? 0) + Number(expense.amount));
    });

    const [topKey, topValue] = [...map.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
    const topCategory = topKey
      ? (data?.categories.find((item) => item.id === topKey)?.name ?? "Sem categoria")
      : null;

    return {
      total,
      deltaPct: totalPrev > 0 ? ((total - totalPrev) / totalPrev) * 100 : null,
      mediaDia: total / Math.max(todayDay, 1),
      topCategory: topCategory ? { name: topCategory, value: topValue ?? 0 } : null,
    };
  }, [data, todayDay]);

  const fixos = useMemo(() => {
    const ativos = (data?.bills ?? []).filter((bill) => bill.active && !bill.variable);
    const mensal = ativos
      .filter((bill) => bill.periodicity === "mensal")
      .reduce((sum, bill) => sum + Number(bill.amount), 0);
    const anual = ativos
      .filter((bill) => bill.periodicity === "anual")
      .reduce((sum, bill) => sum + Number(bill.amount), 0);

    return { total: mensal + anual / 12, proximo: nextDueGroup(data?.bills ?? [], todayDay) };
  }, [data, todayDay]);

  const recentes = (data?.movements ?? []).slice(0, RECENT_MOVEMENTS);

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-400">Carregando...</p>;
  }

  if (error) {
    return <p className="py-10 text-center text-sm text-rose-600">{error}</p>;
  }

  const dayUp = portfolio.dayChange >= 0;
  const dataLabel = `${weekdayLabel(todayISO())}, ${todayDay} de ${MONTH_NAMES[currentMonth - 1]}`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Resumo</h1>
        <p className="text-xs text-slate-500">{dataLabel}</p>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
            Patrimônio investido
          </p>
          <span
            className={`rounded-lg px-2 py-0.5 text-xs font-medium ${
              dayUp ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
            }`}
          >
            {signed(portfolio.dayChange)} ({dayUp ? "+" : ""}
            {portfolio.dayChangePct.toFixed(2)}%)
          </span>
        </div>
        <p className="mt-1 text-3xl font-semibold tracking-tight">
          {formatBRL(portfolio.totalValue)}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-3">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
              Rentabilidade
            </p>
            <p
              className={`mt-0.5 text-sm font-semibold ${
                portfolio.totalProfit >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {signed(portfolio.totalProfit)}
            </p>
            <p className="text-[11px] text-slate-400">
              {portfolio.totalProfitPct >= 0 ? "+" : ""}
              {portfolio.totalProfitPct.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Melhor</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-emerald-400">
              {portfolio.best?.investment.name ?? "—"}
            </p>
            <p className="text-[11px] text-slate-400">
              {portfolio.best ? `+${portfolio.best.profitPct.toFixed(1)}%` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Pior</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-rose-400">
              {portfolio.worst?.investment.name ?? "—"}
            </p>
            <p className="text-[11px] text-slate-400">
              {portfolio.worst ? `${portfolio.worst.profitPct.toFixed(1)}%` : "—"}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <SectionCard title="Fluxo do mês" href="/mensal" icon={IconCalendar}>
          <p className="text-2xl font-semibold tracking-tight text-slate-900">
            {formatBRL(capitalAtual)}
          </p>
          <p className="text-xs text-slate-500">Capital até hoje</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Entradas" value={formatBRL(mesAtual?.receitas ?? 0)} tone="positive" />
            <Stat label="Pagamentos" value={formatBRL(mesAtual?.despesas ?? 0)} tone="negative" />
            <Stat
              label="Resultado"
              value={formatBRL(resultadoMes)}
              tone={resultadoMes >= 0 ? "positive" : "negative"}
            />
          </div>
        </SectionCard>

        <SectionCard title="Gastos do mês" href="/gastos" icon={IconWallet}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold tracking-tight text-slate-900">
              {formatBRL(gastos.total)}
            </p>
            {gastos.deltaPct !== null ? (
              <span
                className={`text-xs font-medium ${
                  gastos.deltaPct >= 0 ? "text-rose-600" : "text-emerald-600"
                }`}
              >
                {gastos.deltaPct >= 0 ? "+" : ""}
                {gastos.deltaPct.toFixed(0)}% vs mês passado
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-500">Média {formatBRL(gastos.mediaDia)}/dia</p>
          {gastos.topCategory ? (
            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Maior categoria
              </p>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm text-slate-800">{gastos.topCategory.name}</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatBRL(gastos.topCategory.value)}
                </p>
              </div>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title="Gastos fixos" href="/fixos" icon={IconRepeat}>
          <p className="text-2xl font-semibold tracking-tight text-slate-900">
            {formatBRL(fixos.total)}
            <span className="text-sm font-normal text-slate-400">/mês</span>
          </p>
          {fixos.proximo ? (
            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Próximo vencimento
                </p>
                <p className="text-xs font-semibold text-slate-900">
                  dia {formatDay(fixos.proximo.day)}
                </p>
              </div>
              <div className="mt-1 flex flex-col divide-y divide-slate-200/70">
                {fixos.proximo.bills.map((bill) => (
                  <div key={bill.id} className="flex items-center justify-between gap-2 py-1">
                    <p className="min-w-0 truncate text-xs text-slate-700">{bill.name}</p>
                    <p className="shrink-0 text-xs font-medium text-slate-900">
                      {bill.variable ? (
                        <span className="text-blue-400">variável</span>
                      ) : (
                        formatBRL(Number(bill.amount))
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title="Últimas movimentações" href="/investimentos" icon={IconBriefcase}>
          {recentes.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-400">Nenhuma movimentação.</p>
          ) : (
            <div className="flex flex-col divide-y divide-slate-100">
              {recentes.map((movement) => (
                <div key={movement.id} className="flex items-center gap-3 py-2">
                  <span
                    className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                      MOVEMENT_TONES[movement.kind] ?? "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {movement.kind}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-800">
                      {movement.asset_name || movement.area}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateShort(movement.occurred_on)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-slate-900">
                    {formatBRL(Number(movement.amount))}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  href,
  icon: Icon,
  children,
}: {
  title: string;
  href: string;
  icon: typeof IconWallet;
  children: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Icon width={15} height={15} className="text-slate-400" />
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{title}</p>
        </div>
        <Link
          href={href}
          className="text-xs font-medium text-slate-400 transition hover:text-slate-700"
        >
          Ver
        </Link>
      </div>
      <div className="mt-2">{children}</div>
    </Card>
  );
}
