"use client";

import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  createDailyExpense,
  deleteDailyExpense,
  ensureSettings,
  listCategories,
  listDailyExpenses,
} from "@/lib/api";
import {
  MONTH_NAMES,
  daysInMonth,
  formatBRL,
  formatDateShort,
  parseAmount,
  toISO,
  todayISO,
} from "@/lib/format";
import type { DailyExpense, ExpenseCategory, Settings } from "@/lib/types";
import { useLoader } from "@/lib/use-loader";
import { buildDailyMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { Button, Card, EmptyState, Field, Select, SectionHeader, Stat, TextInput } from "@/components/ui";
import { IconChevronLeft, IconChevronRight, IconTrash, IconWhatsApp } from "@/components/icons";

interface DailyData {
  categories: ExpenseCategory[];
  expenses: DailyExpense[];
  settings: Settings;
}

const FALLBACK_COLOR = "#94a3b8";

export default function GastosPage() {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1);

  const from = toISO(new Date(viewYear, viewMonth - 1, 1));
  const to = toISO(new Date(viewYear, viewMonth - 1, daysInMonth(viewYear, viewMonth)));

  const { data, loading, error, reload } = useLoader<DailyData>(async () => {
    const [categories, expenses, settings] = await Promise.all([
      listCategories(),
      listDailyExpenses(from, to),
      ensureSettings(),
    ]);

    return { categories, expenses, settings };
  }, [from, to]);

  const [spentOn, setSpentOn] = useState(todayISO());
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [saving, setSaving] = useState(false);

  const total = useMemo(
    () => (data?.expenses ?? []).reduce((sum, item) => sum + Number(item.amount), 0),
    [data],
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, { name: string; value: number; color: string }>();

    for (const expense of data?.expenses ?? []) {
      const category = data?.categories.find((item) => item.id === expense.category_id);
      const key = category?.id ?? "sem-categoria";
      const current = map.get(key) ?? {
        name: category?.name ?? "Sem categoria",
        value: 0,
        color: category?.color ?? FALLBACK_COLOR,
      };
      current.value += Number(expense.amount);
      map.set(key, current);
    }

    return [...map.values()].sort((a, b) => b.value - a.value);
  }, [data]);

  const todayExpenses = useMemo(
    () => (data?.expenses ?? []).filter((expense) => expense.spent_on === todayISO()),
    [data],
  );

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth() + 1);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseAmount(amount);

    if (parsed <= 0) {
      return;
    }

    setSaving(true);

    try {
      await createDailyExpense({
        spent_on: spentOn,
        category_id: categoryId || null,
        description: description.trim(),
        amount: parsed,
        payment_method: paymentMethod.trim() || null,
      });
      setDescription("");
      setAmount("");
      setPaymentMethod("");
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteDailyExpense(id);
    await reload();
  }

  const categories = data?.categories ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Gastos do dia</h1>
          <p className="text-xs text-slate-500">Registro rápido, separado dos dashboards.</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1 py-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <IconChevronLeft width={16} height={16} />
          </button>
          <span className="min-w-[92px] text-center text-sm font-semibold text-slate-900">
            {MONTH_NAMES[viewMonth - 1].slice(0, 3)}/{viewYear}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <IconChevronRight width={16} height={16} />
          </button>
        </div>
      </div>

      <Card>
        <SectionHeader title="Registrar gasto" />
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2 px-4 pb-4">
          <Field label="Data">
            <TextInput
              type="date"
              value={spentOn}
              onChange={(event) => setSpentOn(event.target.value)}
            />
          </Field>
          <Field label="Categoria">
            <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Sem categoria</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Descrição">
            <TextInput
              placeholder="Ex: almoço, mercado..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
          <Field label="Valor">
            <TextInput
              placeholder="0,00"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>
          <Field label="Forma de pagamento">
            <TextInput
              placeholder="Pix, crédito, dinheiro..."
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? "Salvando..." : "Registrar"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="grid grid-cols-2 gap-2 p-3">
        <Stat label={`Total ${MONTH_NAMES[viewMonth - 1]}`} value={formatBRL(total)} tone="negative" />
        <Stat label="Lançamentos" value={String(data?.expenses.length ?? 0)} />
      </Card>

      <Card>
        <SectionHeader title="Onde o dinheiro está indo" subtitle={`Por categoria em ${MONTH_NAMES[viewMonth - 1]}`} />
        {byCategory.length === 0 ? (
          <EmptyState message="Nenhum gasto neste mês ainda." />
        ) : (
          <div className="px-4 pb-4">
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byCategory}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {byCategory.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatBRL(Number(value))}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #e2e8f0",
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-2 flex flex-col gap-2">
              {byCategory.map((item) => {
                const share = total > 0 ? (item.value / total) * 100 : 0;
                return (
                  <div key={item.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-medium text-slate-900">
                        {formatBRL(item.value)} · {share.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${share}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      <Card>
        <SectionHeader
          title="Lançamentos do mês"
          action={
            <a
              href={buildWhatsAppLink(
                data?.settings.whatsapp_number ?? null,
                buildDailyMessage(todayISO(), todayExpenses, categories),
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
            >
              <IconWhatsApp width={14} height={14} />
              Hoje no WhatsApp
            </a>
          }
        />
        {loading ? (
          <EmptyState message="Carregando..." />
        ) : error ? (
          <EmptyState message={error} />
        ) : (data?.expenses.length ?? 0) === 0 ? (
          <EmptyState message="Nada registrado neste mês." />
        ) : (
          <div className="flex flex-col divide-y divide-slate-100 px-4 pb-2">
            {data?.expenses.map((expense) => {
              const category = categories.find((item) => item.id === expense.category_id);
              return (
                <div key={expense.id} className="flex items-center gap-3 py-2.5">
                  <span
                    className="h-8 w-1 rounded-full"
                    style={{ backgroundColor: category?.color ?? FALLBACK_COLOR }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-800">
                      {expense.description || category?.name || "Gasto"}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateShort(expense.spent_on)}
                      {category ? ` · ${category.name}` : ""}
                      {expense.payment_method ? ` · ${expense.payment_method}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-slate-900">
                    {formatBRL(Number(expense.amount))}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(expense.id)}
                    className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                  >
                    <IconTrash width={16} height={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
