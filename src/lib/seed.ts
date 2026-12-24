import type { EntryKind, Periodicity } from "./types";

export interface SeedCategory {
  name: string;
  color: string;
}

export interface SeedBill {
  name: string;
  amount: number;
  due_day: number | null;
  periodicity: Periodicity;
  month_of_year: number | null;
  payment_method: string;
  category: string;
  dispensable: boolean;
  variable?: boolean;
}

export interface SeedEntry {
  year: number;
  month: number;
  kind: EntryKind;
  name: string;
  amount: number;
  due_day: number | null;
  category: string;
  active?: boolean;
}

export const SEED_OPENING_BALANCE = 255000;
export const SEED_OPENING_YEAR = 2026;
export const SEED_OPENING_MONTH = 8;
export const SEED_MONTHLY_INCOME = 30000;

export const SEED_CATEGORIES: SeedCategory[] = [
  { name: "Alimentação", color: "#ef4444" },
  { name: "Mercado", color: "#f97316" },
  { name: "Transporte", color: "#f59e0b" },
  { name: "Moradia", color: "#84cc16" },
  { name: "Saúde", color: "#22c55e" },
  { name: "Lazer", color: "#14b8a6" },
  { name: "Compras", color: "#06b6d4" },
  { name: "Assinaturas", color: "#3b82f6" },
  { name: "Educação", color: "#6366f1" },
  { name: "Serviços", color: "#a855f7" },
  { name: "Outros", color: "#64748b" },
];

// Assinaturas mensais + anuais (valores e dias da planilha)
// + itens de "Dias Pagamentos Mensais" que não estavam na lista de assinaturas.
export const SEED_BILLS: SeedBill[] = [
  { name: "Cabelo (Pietro)", amount: 120, due_day: 1, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Serviços Pessoais", dispensable: true },
  { name: "Invisalign Consulta", amount: 250, due_day: 1, periodicity: "mensal", month_of_year: null, payment_method: "Auxílio Saúde Stef", category: "Saúde", dispensable: false },
  { name: "Academia", amount: 130, due_day: 1, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Academia & Bem-estar", dispensable: false },
  { name: "Pelada + vôleis", amount: 0, due_day: 1, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Academia & Bem-estar", dispensable: false },
  { name: "Personal", amount: 0, due_day: 1, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Academia & Bem-estar", dispensable: false },
  { name: "Geração nota fiscal CNPJ", amount: 0, due_day: 2, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Serviços Financeiros", dispensable: false },
  { name: "Pagar XP", amount: 0, due_day: 5, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Serviços Financeiros", dispensable: false, variable: true },
  { name: "TIM", amount: 85, due_day: 7, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Telecom & Internet", dispensable: false },
  { name: "Nubank", amount: 0, due_day: 8, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Serviços Financeiros", dispensable: false, variable: true },
  { name: "Pagar Marcela (casamento)", amount: 0, due_day: 8, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Família & Dependentes", dispensable: false },
  { name: "Cartões Itaú (Uniclass, Personalite e Click)", amount: 0, due_day: 8, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Serviços Financeiros", dispensable: false, variable: true },
  { name: "C6", amount: 0, due_day: 10, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Serviços Financeiros", dispensable: false, variable: true },
  { name: "Sócio Santa Cruz", amount: 0, due_day: 10, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Serviços Financeiros", dispensable: false },
  { name: "Sofisa", amount: 0, due_day: 10, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Serviços Financeiros", dispensable: false },
  { name: "Internet", amount: 120, due_day: 11, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Telecom & Internet", dispensable: false },
  { name: "Vivo", amount: 0, due_day: 11, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Telecom & Internet", dispensable: false },
  { name: "Amazon Prime", amount: 19.9, due_day: 12, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Clube iFood", amount: 12.9, due_day: 13, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Mensal Proporcional APTO Caixa", amount: 0, due_day: 14, periodicity: "mensal", month_of_year: null, payment_method: "Caixa", category: "Moradia", dispensable: false },
  { name: "Vôlei Telmos", amount: 0, due_day: 15, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Academia & Bem-estar", dispensable: false },
  { name: "Mensal Serviço PJ", amount: 0, due_day: 15, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Serviços Financeiros", dispensable: false },
  { name: "Apple Storage", amount: 60, due_day: 18, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "DAS CNPJ + Pró-labore + Guia Unificada", amount: 0, due_day: 20, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Serviços Financeiros", dispensable: false },
  { name: "Netflix", amount: 20.9, due_day: 23, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Disney+ / Star+", amount: 55.9, due_day: 23, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Apartamento", amount: 0, due_day: 25, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Moradia", dispensable: false },
  { name: "Spotify", amount: 11.9, due_day: 27, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "DARF IR", amount: 0, due_day: 28, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Serviços Financeiros", dispensable: false },
  { name: "Inglês", amount: 675, due_day: 31, periodicity: "mensal", month_of_year: null, payment_method: "PIX", category: "Educação & Desenvolvimento", dispensable: true },
  { name: "Livelo", amount: 45, due_day: null, periodicity: "mensal", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Oktoplus", amount: 0, due_day: null, periodicity: "anual", month_of_year: null, payment_method: "Cartão XP", category: "Serviços Financeiros", dispensable: true },
  { name: "Todoist", amount: 0, due_day: null, periodicity: "anual", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Investidor10", amount: 0, due_day: null, periodicity: "anual", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "PS Plus", amount: 540, due_day: null, periodicity: "anual", month_of_year: null, payment_method: "Cartão XP", category: "Assinaturas", dispensable: true },
  { name: "Sams Club", amount: 75, due_day: null, periodicity: "anual", month_of_year: null, payment_method: "Cartão XP", category: "Compras Recorrentes", dispensable: true },
];

interface MonthAccount {
  name: string;
  amount: number;
  due_day: number | null;
  category: string;
}

const ACCOUNT_DUE_DAYS: Record<string, number | null> = {
  "CC - XP Visa Infinite": 5,
  "CC - Black Uniclass": 8,
  "CC - C6": 10,
  "CC - Black Personalite": 8,
  "Plano de Celular - TIM": 7,
  "Internet": 11,
  "Personal": 1,
  "Cabelereiro": 1,
  "Parcelamento IRPF": 20,
  "Apartamento": 25,
  "Casamento": 8,
  "Gasto de Casa": 25,
};

const ACCOUNT_CATEGORIES: Record<string, string> = {
  "CC - XP Visa Infinite": "Cartões",
  "CC - Black Uniclass": "Cartões",
  "CC - C6": "Cartões",
  "CC - Black Personalite": "Cartões",
  "Plano de Celular - TIM": "Telecom & Internet",
  "Internet": "Telecom & Internet",
  "Personal": "Academia & Bem-estar",
  "Cabelereiro": "Serviços Pessoais",
  "Parcelamento IRPF": "Serviços Financeiros",
  "Apartamento": "Moradia",
  "Casamento": "Família & Dependentes",
  "Gasto de Casa": "Moradia",
};

const EXPENSE_ACCOUNT_NAMES = Object.keys(ACCOUNT_DUE_DAYS);

const PAST_ACCOUNT_DUE_DAYS: Record<string, number | null> = {
  "CC - Platinum Itau": 8,
  "CC - Black Uniclass": 8,
  "CC - C6": 10,
  "CC - Black Personalite": 8,
  "Plano de Celular - TIM": 7,
  "Internet": 11,
  "CC - Nubank": 8,
  "Personal": 1,
  "Aulas de Inglês": 31,
  "Apartamento": 25,
  "Gasto de Casa": 25,
};

const PAST_ACCOUNT_CATEGORIES: Record<string, string> = {
  "CC - Platinum Itau": "Cartões",
  "CC - Black Uniclass": "Cartões",
  "CC - C6": "Cartões",
  "CC - Black Personalite": "Cartões",
  "Plano de Celular - TIM": "Telecom & Internet",
  "Internet": "Telecom & Internet",
  "CC - Nubank": "Cartões",
  "Personal": "Academia & Bem-estar",
  "Aulas de Inglês": "Educação & Desenvolvimento",
  "Apartamento": "Moradia",
  "Gasto de Casa": "Moradia",
};

const PAST_ACCOUNT_NAMES = Object.keys(PAST_ACCOUNT_DUE_DAYS);
const PAST_SALARY = 28960;

function buildMonth(
  year: number,
  month: number,
  salary: number,
  expenses: number[],
  exclude: string[] = [],
): SeedEntry[] {
  const entries: SeedEntry[] = EXPENSE_ACCOUNT_NAMES.map((name, index): SeedEntry => ({
    year,
    month,
    kind: "despesa",
    name,
    amount: expenses[index] ?? 0,
    due_day: ACCOUNT_DUE_DAYS[name],
    category: ACCOUNT_CATEGORIES[name],
  })).filter((entry) => !exclude.includes(entry.name));

  entries.push({
    year,
    month,
    kind: "despesa",
    name: "Atividades Físicas",
    amount: 300,
    due_day: 1,
    category: "Academia & Bem-estar",
    active: false,
  });

  entries.unshift({
    year,
    month,
    kind: "receita",
    name: "Salário Fixo",
    amount: salary,
    due_day: 5,
    category: "Receita",
  });

  return entries;
}

function buildPastMonth(year: number, month: number, expenses: number[]): SeedEntry[] {
  const entries: SeedEntry[] = PAST_ACCOUNT_NAMES.map((name, index): SeedEntry => ({
    year,
    month,
    kind: "despesa",
    name,
    amount: expenses[index] ?? 0,
    due_day: PAST_ACCOUNT_DUE_DAYS[name],
    category: PAST_ACCOUNT_CATEGORIES[name],
  }));

  entries.unshift({
    year,
    month,
    kind: "receita",
    name: "Salário Fixo",
    amount: PAST_SALARY,
    due_day: 5,
    category: "Receita",
  });

  return entries;
}

function buildEarly2026(): SeedEntry[] {
  const months: Array<{ month: number; expenses: number[] }> = [
    { month: 1, expenses: [265.56, 337.1, 6613.69, 7020.87, 95, 120, 32, 560, 675, 3550, 5000] },
    { month: 2, expenses: [0, 337.1, 2281.14, 1000, 95, 120, 32, 560, 675, 3600, 5000] },
    { month: 3, expenses: [0, 337.1, 1791.41, 550, 95, 120, 32, 560, 675, 3650, 5000] },
    { month: 4, expenses: [0, 218.02, 453.02, 68, 95, 120, 32, 560, 675, 3700, 5000] },
    { month: 5, expenses: [0, 218.02, 308.28, 68, 95, 120, 0, 560, 675, 3750, 5000] },
    { month: 6, expenses: [0, 0, 308.28, 68, 95, 120, 0, 560, 675, 3800, 5000] },
    { month: 7, expenses: [0, 0, 308.28, 252, 95, 120, 0, 560, 675, 3850, 5000] },
  ];

  return months.flatMap((item) => buildPastMonth(2026, item.month, item.expenses));
}

function build2026(): SeedEntry[] {
  const months: Array<{ month: number; salary: number; expenses: number[] }> = [
    { month: 8, salary: 30000, expenses: [8000, 0, 308.28, 129.9, 95, 120, 600, 120, 690.84, 90000, 7000, 3000] },
    { month: 9, salary: 30000, expenses: [6600, 0, 253.28, 129.9, 95, 120, 600, 120, 690.84, 3950, 0, 5000] },
    { month: 10, salary: 30000, expenses: [2290, 0, 19.9, 129.9, 95, 120, 600, 120, 690.84, 4000, 0, 5000] },
    { month: 11, salary: 30000, expenses: [1480, 0, 0, 129.9, 95, 120, 600, 120, 690.84, 4050, 0, 5000] },
    { month: 12, salary: 40000, expenses: [1145, 0, 0, 129.9, 95, 120, 600, 120, 690.84, 15500, 0, 5000] },
  ];

  return months.flatMap((item) => buildMonth(2026, item.month, item.salary, item.expenses));
}

function build2027(): SeedEntry[] {
  const xpByMonth: Record<number, number> = {
    1: 2000,
    2: 800,
    3: 600,
    4: 500,
    5: 400,
  };

  const entries: SeedEntry[] = [];
  const exclude = ["Parcelamento IRPF", "Casamento"];

  for (let month = 1; month <= 12; month += 1) {
    const xp = xpByMonth[month] ?? 300;
    const expenses = [xp, 0, 0, 0, 104.99, 135, 600, 100, 0, 5000, 0, 2000];
    entries.push(...buildMonth(2027, month, 29000, expenses, exclude));
  }

  return entries;
}

export const SEED_ENTRIES: SeedEntry[] = [...buildEarly2026(), ...build2026(), ...build2027()];
