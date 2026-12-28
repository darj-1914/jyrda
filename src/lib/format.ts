export const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export const MONTH_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export const WEEKDAY_LONG = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const compactFormatter = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatBRL(value: number): string {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatCompact(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `R$ ${compactFormatter.format(value)}`;
  }

  return formatBRL(value);
}

export function formatDay(value: number | null): string {
  if (value === null) {
    return "N/A";
  }

  return String(value).padStart(2, "0");
}

export function todayISO(): string {
  const now = new Date();
  return toISO(now);
}

export function toISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDateShort(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function monthShortLabel(year: number, month: number): string {
  return `${MONTH_SHORT[month - 1]}/${String(year).slice(2)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Índice do dia da semana (0=domingo) para uma data ISO "yyyy-mm-dd". */
export function weekdayIndex(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

export function weekdayLabel(iso: string): string {
  return WEEKDAY_LONG[weekdayIndex(iso)];
}

/** Converte "1.234,56" ou "1234.56" em número. */
export function parseAmount(input: string): number {
  if (!input) {
    return 0;
  }

  const normalized = input
    .replace(/\s/g, "")
    .replace(/\./g, "")
    .replace(",", ".");

  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}
