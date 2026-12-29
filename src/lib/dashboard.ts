import type { MonthlyEntry, MonthSummary, RecurringBill, Settings } from "./types";

function isBefore(year: number, month: number, refYear: number, refMonth: number): boolean {
  if (year < refYear) {
    return true;
  }

  if (year > refYear) {
    return false;
  }

  return month < refMonth;
}

export function buildMonthSummaries(
  entries: MonthlyEntry[],
  settings: Settings | null,
  years: number[],
): MonthSummary[] {
  const orderedYears = [...years].sort((a, b) => a - b);
  const refYear = settings?.opening_balance_year ?? orderedYears[0];
  const refMonth = settings?.opening_balance_month ?? 1;
  const rendaMensal = settings?.monthly_income ?? 0;

  const grouped = new Map<string, MonthlyEntry[]>();

  for (const entry of entries) {
    const key = `${entry.year}-${entry.month}`;
    const list = grouped.get(key) ?? [];
    list.push(entry);
    grouped.set(key, list);
  }

  const summaries: MonthSummary[] = [];
  let saldo = settings?.opening_balance ?? 0;

  for (const year of orderedYears) {
    for (let month = 1; month <= 12; month += 1) {
      const monthEntries = grouped.get(`${year}-${month}`) ?? [];
      const beforeStart = isBefore(year, month, refYear, refMonth);

      const receitas =
        monthEntries
          .filter((entry) => entry.kind === "receita" && entry.active !== false)
          .reduce((total, entry) => total + Number(entry.amount), 0) +
        (beforeStart ? 0 : rendaMensal);
      const despesas = monthEntries
        .filter((entry) => entry.kind === "despesa" && entry.active !== false)
        .reduce((total, entry) => total + Number(entry.amount), 0);
      const lucro = receitas - despesas;
      const saldoInicial = saldo;
      const saldoFinal = saldoInicial + lucro;

      summaries.push({
        year,
        month,
        saldoInicial,
        receitas,
        despesas,
        lucro,
        saldoFinal,
        entries: monthEntries,
        hasData: monthEntries.length > 0,
        beforeStart,
      });

      if (!beforeStart) {
        saldo = saldoFinal;
      }
    }
  }

  return summaries;
}

export function monthlyTotal(bills: Array<{ amount: number; periodicity: string }>): number {
  return bills.reduce((total, bill) => {
    if (bill.periodicity === "anual") {
      return total + Number(bill.amount) / 12;
    }

    return total + Number(bill.amount);
  }, 0);
}

export interface DueGroup {
  day: number;
  bills: RecurringBill[];
}

export function nextDueGroup(bills: RecurringBill[], todayDay: number): DueGroup | null {
  const comDia = bills
    .filter((bill) => bill.active && bill.due_day !== null)
    .sort((a, b) => (a.due_day ?? 0) - (b.due_day ?? 0));

  if (comDia.length === 0) {
    return null;
  }

  const dia = comDia.find((bill) => (bill.due_day ?? 0) >= todayDay)?.due_day ?? comDia[0].due_day;

  return { day: dia as number, bills: comDia.filter((bill) => bill.due_day === dia) };
}
