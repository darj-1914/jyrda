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

// ---------------------------------------------------------------------------
// Investimentos
// ---------------------------------------------------------------------------
export const ASSET_CLASSES: readonly string[] = [
  "Ação",
  "FII",
  "ETF",
  "Cripto",
  "Renda Fixa",
  "Tesouro Direto",
  "Fundo",
  "Previdência",
  "Outros",
];

export const QUOTE_CURRENCIES: readonly string[] = ["BRL", "USD"];

export const INSTITUTIONS: readonly string[] = [
  "XP Investimentos",
  "Rico",
  "NuInvest",
  "BTG Pactual",
  "Clear",
  "Inter",
  "C6 Bank",
  "Itaú",
  "Bradesco",
  "Santander",
  "Banco do Brasil",
  "Caixa",
  "Genial",
  "Terra Investimentos",
  "Daycoval",
  "Binance",
  "Outros",
];

export const TICKER_SUGGESTIONS: readonly string[] = [
  "PETR4.SA",
  "VALE3.SA",
  "ITUB4.SA",
  "BBDC4.SA",
  "BBAS3.SA",
  "WEGE3.SA",
  "B3SA3.SA",
  "ABEV3.SA",
  "MGLU3.SA",
  "ELET3.SA",
  "PRIO3.SA",
  "SUZB3.SA",
  "MXRF11.SA",
  "HGLG11.SA",
  "KNRI11.SA",
  "XPML11.SA",
  "VISC11.SA",
  "BTLG11.SA",
  "XPLG11.SA",
  "RBRF11.SA",
  "BOVA11.SA",
  "IVVB11.SA",
  "SMAL11.SA",
  "XFIX11.SA",
  "HASH11.SA",
  "BOVV11.SA",
  "BTC-USD",
  "ETH-USD",
  "SOL-USD",
  "DOGE-USD",
  "XRP-USD",
  "ADA-USD",
  "BNB-USD",
  "LTC-USD",
];

export interface Investment {
  id: string;
  user_id: string;
  name: string;
  symbol: string;
  asset_class: string;
  institution: string | null;
  quantity: number;
  avg_price: number;
  current_price: number;
  quote_currency: string;
  note: string | null;
  created_at: string;
}

export interface InvestmentSnapshot {
  id: string;
  user_id: string;
  snapshot_date: string;
  total_value: number;
  total_cost: number;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Movimentações (extrato manual)
// ---------------------------------------------------------------------------
export const MOVEMENT_KINDS: readonly string[] = [
  "Aporte",
  "Resgate",
  "Compra",
  "Venda",
  "Transferência",
  "Entrada",
  "Saída",
];

export const MOVEMENT_AREAS: readonly string[] = [
  "Investimentos",
  "Gastos do dia",
  "Gastos fixos",
  "Dashboard",
  "Outros",
];

export interface Movement {
  id: string;
  user_id: string;
  occurred_on: string;
  kind: string;
  area: string;
  asset_name: string;
  symbol: string;
  institution: string | null;
  target_institution: string | null;
  quantity: number;
  unit_price: number;
  amount: number;
  note: string | null;
  created_at: string;
}
