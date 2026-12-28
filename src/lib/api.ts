import { getSupabase } from "./supabase";
import {
  SEED_BILLS,
  SEED_CATEGORIES,
  SEED_ENTRIES,
  SEED_MONTHLY_INCOME,
  SEED_OPENING_BALANCE,
  SEED_OPENING_MONTH,
  SEED_OPENING_YEAR,
} from "./seed";
import type {
  DailyExpense,
  ExpenseCategory,
  Investment,
  InvestmentSnapshot,
  MonthlyEntry,
  Movement,
  RecurringBill,
  Settings,
} from "./types";

function fail(message: string, error: { message?: string } | null): never {
  throw new Error(error?.message ?? message);
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function getSettings(): Promise<Settings | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("settings").select("*").maybeSingle();

  if (error) {
    fail("Não foi possível carregar as configurações.", error);
  }

  return (data as Settings | null) ?? null;
}

export async function ensureSettings(): Promise<Settings> {
  const existing = await getSettings();

  if (existing) {
    return existing;
  }

  const supabase = getSupabase();
  const { data, error } = await supabase.from("settings").insert({}).select("*").single();

  if (error) {
    fail("Não foi possível criar as configurações.", error);
  }

  return data as Settings;
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const supabase = getSupabase();
  const current = await ensureSettings();
  const { data, error } = await supabase
    .from("settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("user_id", current.user_id)
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível salvar as configurações.", error);
  }

  return data as Settings;
}

// ---------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------
export async function listCategories(): Promise<ExpenseCategory[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("expense_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    fail("Não foi possível carregar as categorias.", error);
  }

  return (data ?? []) as ExpenseCategory[];
}

export async function createCategory(name: string, color: string): Promise<ExpenseCategory> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("expense_categories")
    .insert({ name, color })
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível criar a categoria.", error);
  }

  return data as ExpenseCategory;
}

export async function deleteCategory(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("expense_categories").delete().eq("id", id);

  if (error) {
    fail("Não foi possível remover a categoria.", error);
  }
}

// ---------------------------------------------------------------------------
// Gastos do dia
// ---------------------------------------------------------------------------
export async function listDailyExpenses(from: string, to: string): Promise<DailyExpense[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("daily_expenses")
    .select("*")
    .gte("spent_on", from)
    .lte("spent_on", to)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    fail("Não foi possível carregar os gastos.", error);
  }

  return (data ?? []) as DailyExpense[];
}

export interface DailyExpenseInput {
  spent_on: string;
  category_id: string | null;
  description: string;
  amount: number;
  payment_method: string | null;
}

export async function createDailyExpense(input: DailyExpenseInput): Promise<DailyExpense> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("daily_expenses").insert(input).select("*").single();

  if (error) {
    fail("Não foi possível registrar o gasto.", error);
  }

  return data as DailyExpense;
}

export async function deleteDailyExpense(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("daily_expenses").delete().eq("id", id);

  if (error) {
    fail("Não foi possível remover o gasto.", error);
  }
}

// ---------------------------------------------------------------------------
// Gastos fixos & assinaturas
// ---------------------------------------------------------------------------
export async function listRecurringBills(): Promise<RecurringBill[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("recurring_bills")
    .select("*")
    .order("due_day", { ascending: true, nullsFirst: false })
    .order("name", { ascending: true });

  if (error) {
    fail("Não foi possível carregar os gastos fixos.", error);
  }

  return (data ?? []) as RecurringBill[];
}

export type RecurringBillInput = Omit<RecurringBill, "id" | "user_id" | "created_at">;

export async function createRecurringBill(input: RecurringBillInput): Promise<RecurringBill> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("recurring_bills").insert(input).select("*").single();

  if (error) {
    fail("Não foi possível salvar o gasto fixo.", error);
  }

  return data as RecurringBill;
}

export async function updateRecurringBill(
  id: string,
  patch: Partial<RecurringBillInput>,
): Promise<RecurringBill> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("recurring_bills")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível atualizar o gasto fixo.", error);
  }

  return data as RecurringBill;
}

export async function deleteRecurringBill(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("recurring_bills").delete().eq("id", id);

  if (error) {
    fail("Não foi possível remover o gasto fixo.", error);
  }
}

// ---------------------------------------------------------------------------
// Dashboard (lançamentos por mês)
// ---------------------------------------------------------------------------
export async function listMonthlyEntries(years?: number[]): Promise<MonthlyEntry[]> {
  const supabase = getSupabase();
  let query = supabase
    .from("monthly_entries")
    .select("*")
    .order("year", { ascending: true })
    .order("month", { ascending: true })
    .order("kind", { ascending: true })
    .order("sort_order", { ascending: true });

  if (years && years.length > 0) {
    query = query.in("year", years);
  }

  const { data, error } = await query;

  if (error) {
    fail("Não foi possível carregar os lançamentos.", error);
  }

  return (data ?? []) as MonthlyEntry[];
}

export type MonthlyEntryInput = Omit<MonthlyEntry, "id" | "user_id" | "created_at">;

export async function createMonthlyEntry(input: MonthlyEntryInput): Promise<MonthlyEntry> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("monthly_entries").insert(input).select("*").single();

  if (error) {
    fail("Não foi possível salvar o lançamento.", error);
  }

  return data as MonthlyEntry;
}

export async function updateMonthlyEntry(
  id: string,
  patch: Partial<MonthlyEntryInput>,
): Promise<MonthlyEntry> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("monthly_entries")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível atualizar o lançamento.", error);
  }

  return data as MonthlyEntry;
}

export async function deleteMonthlyEntry(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("monthly_entries").delete().eq("id", id);

  if (error) {
    fail("Não foi possível remover o lançamento.", error);
  }
}

// ---------------------------------------------------------------------------
// Investimentos
// ---------------------------------------------------------------------------
export async function listInvestments(): Promise<Investment[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("investments")
    .select("*")
    .order("asset_class", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    fail("Não foi possível carregar os investimentos.", error);
  }

  return (data ?? []) as Investment[];
}

export type InvestmentInput = Omit<Investment, "id" | "user_id" | "created_at">;

export async function createInvestment(input: InvestmentInput): Promise<Investment> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("investments").insert(input).select("*").single();

  if (error) {
    fail("Não foi possível salvar o investimento.", error);
  }

  return data as Investment;
}

export async function updateInvestment(
  id: string,
  patch: Partial<InvestmentInput>,
): Promise<Investment> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("investments")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível atualizar o investimento.", error);
  }

  return data as Investment;
}

export async function deleteInvestment(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("investments").delete().eq("id", id);

  if (error) {
    fail("Não foi possível remover o investimento.", error);
  }
}

export async function listSnapshots(): Promise<InvestmentSnapshot[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("investment_snapshots")
    .select("*")
    .order("snapshot_date", { ascending: true });

  if (error) {
    fail("Não foi possível carregar o histórico.", error);
  }

  return (data ?? []) as InvestmentSnapshot[];
}

export async function upsertSnapshot(
  snapshotDate: string,
  totalValue: number,
  totalCost: number,
): Promise<InvestmentSnapshot> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("investment_snapshots")
    .upsert(
      { snapshot_date: snapshotDate, total_value: totalValue, total_cost: totalCost },
      { onConflict: "user_id,snapshot_date" },
    )
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível guardar o histórico do dia.", error);
  }

  return data as InvestmentSnapshot;
}

// ---------------------------------------------------------------------------
// Movimentações (extrato manual)
// ---------------------------------------------------------------------------
export async function listMovements(): Promise<Movement[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("movements")
    .select("*")
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    fail("Não foi possível carregar as movimentações.", error);
  }

  return (data ?? []) as Movement[];
}

export type MovementInput = Omit<Movement, "id" | "user_id" | "created_at">;

export async function createMovement(input: MovementInput): Promise<Movement> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("movements").insert(input).select("*").single();

  if (error) {
    fail("Não foi possível salvar a movimentação.", error);
  }

  return data as Movement;
}

export async function updateMovement(
  id: string,
  patch: Partial<MovementInput>,
): Promise<Movement> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("movements")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    fail("Não foi possível atualizar a movimentação.", error);
  }

  return data as Movement;
}

export async function deleteMovement(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("movements").delete().eq("id", id);

  if (error) {
    fail("Não foi possível remover a movimentação.", error);
  }
}

// ---------------------------------------------------------------------------
// Importação dos dados da planilha
// ---------------------------------------------------------------------------
export async function hasData(): Promise<boolean> {
  const supabase = getSupabase();
  const [categories, bills, entries] = await Promise.all([
    supabase.from("expense_categories").select("id", { count: "exact", head: true }),
    supabase.from("recurring_bills").select("id", { count: "exact", head: true }),
    supabase.from("monthly_entries").select("id", { count: "exact", head: true }),
  ]);

  return (
    (categories.count ?? 0) > 0 || (bills.count ?? 0) > 0 || (entries.count ?? 0) > 0
  );
}

export async function importSeedData(): Promise<void> {
  const supabase = getSupabase();
  const settings = await ensureSettings();

  if (!settings.seeded) {
    await updateSettings({
      monthly_income: SEED_MONTHLY_INCOME,
      opening_balance: SEED_OPENING_BALANCE,
      opening_balance_year: SEED_OPENING_YEAR,
      opening_balance_month: SEED_OPENING_MONTH,
    });
  }

  const { count: categoryCount } = await supabase
    .from("expense_categories")
    .select("id", { count: "exact", head: true });

  if ((categoryCount ?? 0) === 0) {
    const { error } = await supabase
      .from("expense_categories")
      .insert(SEED_CATEGORIES.map((item, index) => ({ ...item, sort_order: index })));

    if (error) {
      fail("Não foi possível importar as categorias.", error);
    }
  }

  const { count: billCount } = await supabase
    .from("recurring_bills")
    .select("id", { count: "exact", head: true });

  if ((billCount ?? 0) === 0) {
    const { error } = await supabase
      .from("recurring_bills")
      .insert(SEED_BILLS.map((bill, index) => ({ ...bill, sort_order: index })));

    if (error) {
      fail("Não foi possível importar os gastos fixos.", error);
    }
  }

  const { count: entryCount } = await supabase
    .from("monthly_entries")
    .select("id", { count: "exact", head: true });

  if ((entryCount ?? 0) === 0) {
    const { error } = await supabase.from("monthly_entries").insert(
      SEED_ENTRIES.map((entry) => ({ ...entry, sort_order: 0 })),
    );

    if (error) {
      fail("Não foi possível importar o dashboard.", error);
    }
  }

  await updateSettings({ seeded: true });
}
