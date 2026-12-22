import { formatBRL, formatDateShort, formatDay } from "./format";
import type { DailyExpense, ExpenseCategory, MonthSummary, RecurringBill } from "./types";

export function buildWhatsAppLink(phone: string | null | undefined, message: string): string {
  const text = encodeURIComponent(message);
  const digits = (phone ?? "").replace(/\D/g, "");

  if (digits) {
    return `https://wa.me/${digits}?text=${text}`;
  }

  return `https://wa.me/?text=${text}`;
}

export function buildDailyMessage(
  dateISO: string,
  expenses: DailyExpense[],
  categories: ExpenseCategory[],
): string {
  const lines = [`*Jyrda - Gastos de ${formatDateShort(dateISO)}*`, ""];
  const total = expenses.reduce((sum, item) => sum + Number(item.amount), 0);

  if (expenses.length === 0) {
    lines.push("Nenhum gasto registrado.");
  } else {
    const byCategory = new Map<string, number>();

    for (const expense of expenses) {
      const category = categories.find((item) => item.id === expense.category_id);
      const label = category?.name ?? "Sem categoria";
      byCategory.set(label, (byCategory.get(label) ?? 0) + Number(expense.amount));
    }

    for (const [label, value] of byCategory) {
      lines.push(`• ${label}: ${formatBRL(value)}`);
    }

    lines.push("", `*Total: ${formatBRL(total)}*`);
  }

  return lines.join("\n");
}

export function buildMonthMessage(summary: MonthSummary): string {
  const lines = [
    `*Jyrda - ${String(summary.month).padStart(2, "0")}/${summary.year}*`,
    "",
    `Receitas: ${formatBRL(summary.receitas)}`,
    `Despesas: ${formatBRL(summary.despesas)}`,
    `Lucro: ${formatBRL(summary.lucro)}`,
    `Saldo final: ${formatBRL(summary.saldoFinal)}`,
    "",
    "*Despesas:*",
  ];

  const despesas = summary.entries.filter(
    (entry) => entry.kind === "despesa" && entry.active !== false,
  );

  if (despesas.length === 0) {
    lines.push("Nenhuma despesa lançada.");
  } else {
    for (const entry of despesas) {
      const day = entry.due_day ? ` (dia ${formatDay(entry.due_day)})` : "";
      lines.push(`• ${entry.name}${day}: ${formatBRL(Number(entry.amount))}`);
    }
  }

  return lines.join("\n");
}

export function buildBillsMessage(bills: RecurringBill[]): string {
  const ativos = bills.filter((bill) => bill.active);
  const fixos = ativos.filter((bill) => !bill.variable);
  const mensal = fixos
    .filter((bill) => bill.periodicity === "mensal")
    .reduce((total, bill) => total + Number(bill.amount), 0);
  const anual = fixos
    .filter((bill) => bill.periodicity === "anual")
    .reduce((total, bill) => total + Number(bill.amount), 0);

  const lines = [
    "*Jyrda - Fixos & Assinaturas*",
    "",
    `Mensal: ${formatBRL(mensal)}`,
    `Anual: ${formatBRL(anual)}`,
    "",
  ];

  const ordered = [...ativos].sort((a, b) => (a.due_day ?? 99) - (b.due_day ?? 99));

  for (const bill of ordered) {
    const day = bill.due_day ? `dia ${formatDay(bill.due_day)}` : "sem data";
    const period = bill.periodicity === "anual" ? " (anual)" : "";
    const valor = bill.variable ? "variável" : formatBRL(Number(bill.amount));
    lines.push(`• ${day} - ${bill.name}${period}: ${valor}`);
  }

  return lines.join("\n");
}
