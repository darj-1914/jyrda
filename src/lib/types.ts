export type Periodicity = "mensal" | "anual";

export type EntryKind = "receita" | "despesa";

export const PAYMENT_METHODS: readonly string[] = ["PIX", "Cartão XP", "Outro Cartão"];

export const BILL_CATEGORIES: readonly string[] = [
  "Moradia",
  "Telecom & Internet",
  "Serviços Financeiros",
  "Academia & Bem-estar",
  "Saúde",
  "Assinaturas",
  "Compras Recorrentes",
  "Serviços Pessoais",
  "Educação & Desenvolvimento",
  "Família & Dependentes",
  "Outros",
];

export interface Settings {
  user_id: string;
  whatsapp_number: string | null;
  monthly_income: number;
  opening_balance: number;
  opening_balance_year: number | null;
  opening_balance_month: number | null;
  seeded: boolean;
  updated_at: string;
}

export interface ExpenseCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface DailyExpense {
  id: string;
  user_id: string;
  spent_on: string;
  category_id: string | null;
  description: string | null;
  amount: number;
  payment_method: string | null;
  created_at: string;
}

export interface RecurringBill {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  due_day: number | null;
  periodicity: Periodicity;
  month_of_year: number | null;
  payment_method: string | null;
  category: string | null;
  dispensable: boolean;
  variable: boolean;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface MonthlyEntry {
  id: string;
  user_id: string;
  year: number;
  month: number;
  kind: EntryKind;
  name: string;
  amount: number;
  due_day: number | null;
  category: string | null;
  sort_order: number;
  active: boolean;
  created_at: string;
}

export interface MonthSummary {
  year: number;
  month: number;
  saldoInicial: number;
  receitas: number;
  despesas: number;
  lucro: number;
  saldoFinal: number;
  entries: MonthlyEntry[];
  hasData: boolean;
  beforeStart: boolean;
}
