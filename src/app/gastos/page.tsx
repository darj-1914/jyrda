"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  WEEKDAY_SHORT,
  daysInMonth,
  formatBRL,
  formatDateShort,
  parseAmount,
  toISO,
  todayISO,
  weekdayIndex,
  weekdayLabel,
} from "@/lib/format";
import type { DailyExpense, ExpenseCategory, Settings } from "@/lib/types";
import { useLoader } from "@/lib/use-loader";
import { buildDailyMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import {
  Button,
  Card,
  EmptyState,
  Field,
  SectionHeader,
  Select,
  Stat,
  TextInput,
} from "@/components/ui";
import {
  IconCalendar,
  IconChart,
  IconChevronLeft,
  IconChevronRight,
  IconFilter,
  IconList,
  IconPlus,
  IconSearch,
  IconTrash,
  IconWhatsApp,
  IconX,
} from "@/components/icons";

interface DailyData {
  categories: ExpenseCategory[];
  expenses: DailyExpense[];
  settings: Settings;
}

type ViewMode = "gastos" | "analise";
type SegMode = "categoria" | "pagamento" | "semana";

const FALLBACK_COLOR = "#94a3b8";
const NO_CATEGORY = "__none__";
const NO_METHOD = "__none__";
const PAGE_DAYS = 10;

const PALETTE = [
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#14b8a6",
  "#84cc16",
  "#f59e0b",
  "#ef4444",
  "#22c55e",
  "#64748b",
];

const VIEWS: Array<{ id: ViewMode; label: string; icon: typeof IconList }> = [
  { id: "gastos", label: "Gastos", icon: IconCalendar },
  { id: "analise", label: "Análise", icon: IconChart },
];

const SEGS: Array<{ id: SegMode; label: string }> = [
  { id: "categoria", label: "Categoria" },
  { id: "pagamento", label: "Pagamento" },
  { id: "semana", label: "Dia da semana" },
];

const SEG_SUBTITLE: Record<SegMode, string> = {
  categoria: "Por categoria",
  pagamento: "Por forma de pagamento",
  semana: "Por dia da semana",
};

function buildBreakdown(
  items: DailyExpense[],
  keyFn: (expense: DailyExpense) => { key: string; label: string; color?: string },
) {
  const map = new Map<string, { name: string; value: number; color: string }>();
  let index = 0;

  for (const item of items) {
    const { key, label, color } = keyFn(item);
    let entry = map.get(key);

    if (!entry) {
      entry = { name: label, value: 0, color: color ?? PALETTE[index % PALETTE.length] };
      index += 1;
      map.set(key, entry);
    }

    entry.value += Number(item.amount);
  }

  return [...map.values()].sort((a, b) => b.value - a.value);
}

export default function GastosPage() {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1);

  const [view, setView] = useState<ViewMode>("gastos");
  const [seg, setSeg] = useState<SegMode>("categoria");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [visibleDays, setVisibleDays] = useState(PAGE_DAYS);
  const sentinelRef = useRef<HTMLButtonElement | null>(null);

  const [dayFilter, setDayFilter] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState<string[]>([]);
  const [methodFilter, setMethodFilter] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const [spentOn, setSpentOn] = useState(todayISO());
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [saving, setSaving] = useState(false);

  const from = toISO(new Date(viewYear, viewMonth - 1, 1));
  const to = toISO(new Date(viewYear, viewMonth - 1, daysInMonth(viewYear, viewMonth)));
  const prevFrom = toISO(new Date(viewYear, viewMonth - 2, 1));

  const { data, loading, error, reload } = useLoader<DailyData>(async () => {
    const [categories, expenses, settings] = await Promise.all([
      listCategories(),
      listDailyExpenses(prevFrom, to),
      ensureSettings(),
    ]);

    return { categories, expenses, settings };
  }, [prevFrom, to]);

  const categories = data?.categories ?? [];
  const allExpenses = data?.expenses ?? [];

  const prevExpenses = useMemo(
    () => allExpenses.filter((expense) => expense.spent_on < from),
    [allExpenses, from],
  );

  const monthExpenses = useMemo(
    () => allExpenses.filter((expense) => expense.spent_on >= from && expense.spent_on <= to),
    [allExpenses, from, to],
  );

  const methods = useMemo(() => {
    const set = new Set<string>();

    monthExpenses.forEach((expense) => {
      if (expense.payment_method) {
        set.add(expense.payment_method);
      }
    });

    return [...set].sort((a, b) => a.localeCompare(b));
  }, [monthExpenses]);

  const filtered = useMemo(() => {
    const min = parseAmount(minAmount);
    const max = parseAmount(maxAmount);
    const term = search.trim().toLowerCase();

    return monthExpenses.filter((expense) => {
      if (dayFilter && expense.spent_on !== dayFilter) {
        return false;
      }

      if (catFilter.length > 0 && !catFilter.includes(expense.category_id ?? NO_CATEGORY)) {
        return false;
      }

      if (methodFilter.length > 0 && !methodFilter.includes(expense.payment_method ?? NO_METHOD)) {
        return false;
      }

      if (term) {
        const category = categories.find((item) => item.id === expense.category_id);
        const haystack = `${expense.description ?? ""} ${category?.name ?? ""} ${
          expense.payment_method ?? ""
        }`.toLowerCase();

        if (!haystack.includes(term)) {
          return false;
        }
      }

      const value = Number(expense.amount);

      if (minAmount && value < min) {
        return false;
      }

      if (maxAmount && value > max) {
        return false;
      }

      return true;
    });
  }, [monthExpenses, dayFilter, catFilter, methodFilter, search, minAmount, maxAmount, categories]);

  const totalMonth = useMemo(
    () => monthExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0),
    [monthExpenses],
  );

  const totalPrev = useMemo(
    () => prevExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0),
    [prevExpenses],
  );

  const totalFiltered = useMemo(
    () => filtered.reduce((sum, expense) => sum + Number(expense.amount), 0),
    [filtered],
  );

  const daysWithExpense = useMemo(
    () => new Set(filtered.map((expense) => expense.spent_on)).size,
    [filtered],
  );

  const avgPerDay = daysWithExpense > 0 ? totalFiltered / daysWithExpense : 0;

  const maxExpense = useMemo(
    () =>
      filtered.reduce<DailyExpense | null>(
        (best, expense) =>
          !best || Number(expense.amount) > Number(best.amount) ? expense : best,
        null,
      ),
    [filtered],
  );

  const delta = totalPrev > 0 ? ((totalMonth - totalPrev) / totalPrev) * 100 : null;
  const prevMonthName = MONTH_NAMES[(viewMonth + 10) % 12];

  const categoryBreakdown = useMemo(
    () =>
      buildBreakdown(filtered, (expense) => {
        const category = categories.find((item) => item.id === expense.category_id);
        return {
          key: category?.id ?? NO_CATEGORY,
          label: category?.name ?? "Sem categoria",
          color: category?.color ?? FALLBACK_COLOR,
        };
      }),
    [filtered, categories],
  );

  const breakdown = useMemo(() => {
    if (seg === "categoria") {
      return categoryBreakdown;
    }

    if (seg === "pagamento") {
      return buildBreakdown(filtered, (expense) => ({
        key: expense.payment_method ?? NO_METHOD,
        label: expense.payment_method ?? "Não informado",
      }));
    }

    return buildBreakdown(filtered, (expense) => ({
      key: String(weekdayIndex(expense.spent_on)),
      label: weekdayLabel(expense.spent_on),
    }));
  }, [seg, categoryBreakdown, filtered]);

  const topCategory = categoryBreakdown[0] ?? null;

  const grouped = useMemo(() => {
    const map = new Map<string, DailyExpense[]>();

    filtered.forEach((expense) => {
      const list = map.get(expense.spent_on) ?? [];
      list.push(expense);
      map.set(expense.spent_on, list);
    });

    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const shownGroups = grouped.slice(0, visibleDays);
  const hasMore = visibleDays < grouped.length;

  const calendar = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
    const totalDays = daysInMonth(viewYear, viewMonth);
    const prefix = `${viewYear}-${String(viewMonth).padStart(2, "0")}`;
    const totalsByDay = new Map<string, { total: number; count: number }>();

    monthExpenses.forEach((expense) => {
      if (!expense.spent_on.startsWith(prefix)) {
        return;
      }

      const current = totalsByDay.get(expense.spent_on) ?? { total: 0, count: 0 };
      current.total += Number(expense.amount);
      current.count += 1;
      totalsByDay.set(expense.spent_on, current);
    });

    const cells: Array<{ day: number; iso: string } | null> = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= totalDays; day += 1) {
      cells.push({ day, iso: toISO(new Date(viewYear, viewMonth - 1, day)) });
    }

    let maxDayTotal = 0;
    totalsByDay.forEach((value) => {
      if (value.total > maxDayTotal) {
        maxDayTotal = value.total;
      }
    });

    return { cells, totalsByDay, maxDayTotal };
  }, [viewYear, viewMonth, monthExpenses]);

  const todayExpenses = useMemo(
    () => allExpenses.filter((expense) => expense.spent_on === todayISO()),
    [allExpenses],
  );

  const activeFilters =
    (dayFilter ? 1 : 0) +
    catFilter.length +
    methodFilter.length +
    (search.trim() ? 1 : 0) +
    (minAmount ? 1 : 0) +
    (maxAmount ? 1 : 0);

  useEffect(() => {
    setVisibleDays(PAGE_DAYS);
  }, [from, dayFilter, catFilter, methodFilter, search, minAmount, maxAmount]);

  useEffect(() => {
    if (view !== "gastos") {
      return;
    }

    const node = sentinelRef.current;

    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleDays((current) => Math.min(current + PAGE_DAYS, grouped.length));
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [view, visibleDays, grouped.length]);

  function shiftMonth(nextDelta: number) {
    const next = new Date(viewYear, viewMonth - 1 + nextDelta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth() + 1);
    setDayFilter(null);
  }

  function toggleValue(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function clearFilters() {
    setDayFilter(null);
    setCatFilter([]);
    setMethodFilter([]);
    setSearch("");
    setMinAmount("");
    setMaxAmount("");
  }

  function categoryName(expense: DailyExpense) {
    return categories.find((item) => item.id === expense.category_id)?.name ?? "Sem categoria";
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
      setFormOpen(false);
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteDailyExpense(id);
    await reload();
  }

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-400">Carregando...</p>;
  }

  if (error) {
    return <p className="py-10 text-center text-sm text-rose-600">{error}</p>;
  }

  return (
    <div className="flex flex-col gap-4 pb-24 md:pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Gastos do dia</h1>
          <p className="text-xs text-slate-500">Registro rápido com filtros e análises.</p>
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

      <div className="flex rounded-xl border border-slate-200 bg-white p-1">
        {VIEWS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon width={15} height={15} />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <IconSearch width={15} height={15} />
          </span>
          <TextInput
            className="pl-9"
            placeholder="Buscar descrição, categoria, pagamento..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={() => setFiltersOpen((value) => !value)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
            filtersOpen || activeFilters > 0
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <IconFilter width={16} height={16} />
          Filtros
          {activeFilters > 0 ? (
            <span className="rounded-full bg-white/20 px-1.5 text-[11px]">{activeFilters}</span>
          ) : null}
        </button>
      </div>

      {filtersOpen ? (
        <Card className="flex flex-col gap-3 p-3">
          <div>
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
              Categoria
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCatFilter(catFilter.includes(NO_CATEGORY) ? [] : [NO_CATEGORY])}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  catFilter.includes(NO_CATEGORY)
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Sem categoria
              </button>
              {categories.map((category) => {
                const active = catFilter.includes(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      setCatFilter((current) =>
                        toggleValue(
                          current.filter((item) => item !== NO_CATEGORY),
                          category.id,
                        ),
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    {category.name}
                  </button>
                );
              })}
            </div>
          </div>

          {methods.length > 0 ? (
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Forma de pagamento
              </p>
              <div className="flex flex-wrap gap-1.5">
                {methods.map((method) => {
                  const active = methodFilter.includes(method);
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setMethodFilter((current) => toggleValue(current, method))}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex items-end gap-2">
            <Field label="Valor mínimo">
              <TextInput
                placeholder="0,00"
                inputMode="decimal"
                value={minAmount}
                onChange={(event) => setMinAmount(event.target.value)}
              />
            </Field>
            <Field label="Valor máximo">
              <TextInput
                placeholder="0,00"
                inputMode="decimal"
                value={maxAmount}
                onChange={(event) => setMaxAmount(event.target.value)}
              />
            </Field>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              {filtered.length} de {monthExpenses.length} lançamentos
            </span>
            <button
              type="button"
              onClick={clearFilters}
              disabled={activeFilters === 0}
              className="text-xs font-medium text-slate-500 transition hover:text-slate-900 disabled:opacity-40"
            >
              Limpar filtros
            </button>
          </div>
        </Card>
      ) : null}

      {dayFilter ? (
        <div className="flex items-center justify-between rounded-xl border border-slate-900 bg-slate-900 px-3 py-2 text-xs text-white">
          <span>
            Filtrando o dia {weekdayLabel(dayFilter)}, {formatDateShort(dayFilter)}
          </span>
          <button type="button" onClick={() => setDayFilter(null)} className="p-0.5">
            <IconX width={14} height={14} />
          </button>
        </div>
      ) : null}

      {view === "gastos" ? (
        <>
          <Card>
            <SectionHeader
              title={`${MONTH_NAMES[viewMonth - 1]} ${viewYear}`}
              subtitle="Toque em um dia para filtrar"
              action={
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Total</p>
                  <p className="text-sm font-semibold text-rose-600">{formatBRL(totalMonth)}</p>
                </div>
              }
            />
            <div className="px-3 pb-3">
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_SHORT.map((label) => (
                  <div
                    key={label}
                    className="py-1 text-center text-[10px] font-medium uppercase tracking-wide text-slate-400"
                  >
                    {label}
                  </div>
                ))}
                {calendar.cells.map((cell, index) => {
                  if (!cell) {
                    return <div key={`empty-${index}`} />;
                  }

                  const info = calendar.totalsByDay.get(cell.iso);
                  const selected = dayFilter === cell.iso;
                  const isToday = cell.iso === todayISO();
                  const intensity =
                    info && calendar.maxDayTotal > 0 ? info.total / calendar.maxDayTotal : 0;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      title={info ? `Total: ${formatBRL(info.total)}` : undefined}
                      onClick={() => setDayFilter(selected ? null : cell.iso)}
                      style={
                        !selected && info
                          ? {
                              backgroundColor: `rgba(244, 63, 94, ${0.06 + intensity * 0.22})`,
                            }
                          : undefined
                      }
                      className={`flex h-9 items-center justify-center rounded-lg border text-xs transition sm:h-10 ${
                        selected
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-100 hover:border-slate-300"
                      } ${isToday && !selected ? "ring-1 ring-slate-300" : ""} ${
                        selected ? "text-white" : info ? "font-semibold text-slate-700" : "text-slate-400"
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader
              title="Lançamentos"
              subtitle={`${filtered.length} lançamentos`}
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
            {filtered.length === 0 ? (
              <EmptyState message="Nenhum gasto com os filtros atuais." />
            ) : (
              <div className="px-4 pb-4">
                <div className="flex flex-col gap-3">
                  {shownGroups.map(([iso, items]) => {
                    const dayTotal = items.reduce((sum, item) => sum + Number(item.amount), 0);
                    return (
                      <div key={iso}>
                        <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-400">
                          <span>
                            {weekdayLabel(iso)} · {formatDateShort(iso)}
                          </span>
                          <span>{formatBRL(dayTotal)}</span>
                        </div>
                        <div className="flex flex-col divide-y divide-slate-100">
                          {items.map((expense) => {
                            const category = categories.find(
                              (item) => item.id === expense.category_id,
                            );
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
                                    {category ? category.name : "Sem categoria"}
                                    {expense.payment_method
                                      ? ` · ${expense.payment_method}`
                                      : ""}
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
                      </div>
                    );
                  })}
                </div>

                {hasMore ? (
                  <button
                    ref={sentinelRef}
                    type="button"
                    onClick={() =>
                      setVisibleDays((current) => Math.min(current + PAGE_DAYS, grouped.length))
                    }
                    className="mt-3 w-full rounded-xl border border-dashed border-slate-200 py-2.5 text-xs font-medium text-slate-400 transition hover:border-slate-300 hover:text-slate-600"
                  >
                    Carregar mais ({grouped.length - visibleDays} dias)
                  </button>
                ) : null}

                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {activeFilters > 0 ? "Total filtrado" : "Total do mês"}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {filtered.length} lançamentos · {daysWithExpense} dias
                    </p>
                  </div>
                  <p className="text-lg font-semibold text-rose-600">
                    {formatBRL(totalFiltered)}
                  </p>
                </div>
              </div>
            )}
          </Card>
        </>
      ) : null}

      {view === "analise" ? (
        <>
          <Card className="grid grid-cols-2 gap-2 p-3">
            <Stat label="Total" value={formatBRL(totalFiltered)} tone="negative" />
            <Stat label="Lançamentos" value={String(filtered.length)} />
            <Stat label="Média por dia" value={formatBRL(avgPerDay)} />
            <Stat
              label={`vs ${prevMonthName}`}
              value={delta === null ? "—" : `${delta >= 0 ? "+" : ""}${delta.toFixed(0)}%`}
              tone={delta === null ? "neutral" : delta >= 0 ? "negative" : "positive"}
            />
            {activeFilters > 0 ? (
              <p className="col-span-2 text-[11px] text-slate-400">
                Insights com os filtros aplicados. A comparação com {prevMonthName} usa o mês
                completo.
              </p>
            ) : null}
          </Card>

          <Card>
            <SectionHeader title="Destaques" />
            <div className="flex flex-col gap-2 px-4 pb-4">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                <span className="text-xs text-slate-500">Maior gasto</span>
                <span className="min-w-0 truncate text-right text-sm font-medium text-slate-900">
                  {maxExpense
                    ? `${formatBRL(Number(maxExpense.amount))} · ${
                        maxExpense.description || categoryName(maxExpense)
                      }`
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                <span className="text-xs text-slate-500">Categoria que mais pesa</span>
                <span className="min-w-0 truncate text-right text-sm font-medium text-slate-900">
                  {topCategory ? `${topCategory.name} · ${formatBRL(topCategory.value)}` : "—"}
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader
              title="Para onde o dinheiro vai"
              subtitle={`${SEG_SUBTITLE[seg]} em ${MONTH_NAMES[viewMonth - 1]}`}
            />
            <div className="px-4">
              <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs">
                {SEGS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSeg(item.id)}
                    className={`flex-1 rounded-lg py-1.5 font-medium transition ${
                      seg === item.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            {breakdown.length === 0 ? (
              <EmptyState message="Nada para mostrar neste mês." />
            ) : (
              <div className="px-4 pb-4 pt-3">
                <div className="h-[190px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {breakdown.map((item) => (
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
                  {breakdown.map((item) => {
                    const share = totalFiltered > 0 ? (item.value / totalFiltered) * 100 : 0;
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
        </>
      ) : null}

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        className="fixed bottom-24 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 md:bottom-6 md:right-6"
        aria-label="Registrar gasto"
      >
        <IconPlus width={24} height={24} />
      </button>

      {formOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Registrar gasto</h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <IconX width={16} height={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2">
              <Field label="Data">
                <TextInput
                  type="date"
                  value={spentOn}
                  onChange={(event) => setSpentOn(event.target.value)}
                />
              </Field>
              <Field label="Categoria">
                <Select
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                >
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
          </div>
        </div>
      ) : null}
    </div>
  );
}
