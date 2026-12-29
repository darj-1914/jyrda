"use client";

import { Fragment, useMemo, useState } from "react";
import {
  createRecurringBill,
  deleteRecurringBill,
  ensureSettings,
  listRecurringBills,
  updateRecurringBill,
  type RecurringBillInput,
} from "@/lib/api";
import { nextDueGroup } from "@/lib/dashboard";
import { MONTH_NAMES, formatBRL, formatDay, parseAmount } from "@/lib/format";
import { BILL_CATEGORIES, PAYMENT_METHODS, type Periodicity, type RecurringBill } from "@/lib/types";
import { useLoader } from "@/lib/use-loader";
import { buildBillsMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { Button, Card, EmptyState, Field, SectionHeader, Select, Stat, TextInput } from "@/components/ui";
import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash, IconWhatsApp } from "@/components/icons";

interface BillsData {
  bills: RecurringBill[];
  whatsappNumber: string | null;
}

const EMPTY_FORM: RecurringBillInput = {
  name: "",
  amount: 0,
  due_day: null,
  periodicity: "mensal",
  month_of_year: null,
  payment_method: "Cartão XP",
  category: "",
  dispensable: false,
  variable: false,
  active: true,
  sort_order: 0,
};

const WEEKDAY_LABELS = ["D", "S", "T", "Q", "Q", "S", "S"];

function somarItens(lista: RecurringBill[]) {
  const fixos = lista.filter((bill) => !bill.variable);
  const mensal = fixos
    .filter((bill) => bill.periodicity === "mensal")
    .reduce((total, bill) => total + Number(bill.amount), 0);
  const anual = fixos
    .filter((bill) => bill.periodicity === "anual")
    .reduce((total, bill) => total + Number(bill.amount), 0);

  return { mensal, anual, equivalente: mensal + anual / 12 };
}

function ValorGasto({ bill, className = "" }: { bill: RecurringBill; className?: string }) {
  if (bill.variable) {
    return <span className={`font-medium text-blue-400 ${className}`}>variável</span>;
  }

  if (Number(bill.amount) === 0) {
    return (
      <span className={`font-medium text-orange-500 ${className}`}>{formatBRL(Number(bill.amount))}</span>
    );
  }

  return (
    <span className={`font-medium text-slate-900 ${className}`}>{formatBRL(Number(bill.amount))}</span>
  );
}

export default function FixosPage() {
  const { data, loading, error, reload } = useLoader<BillsData>(async () => {
    const [bills, settings] = await Promise.all([listRecurringBills(), ensureSettings()]);
    return { bills, whatsappNumber: settings.whatsapp_number };
  }, []);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringBill | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const hoje = new Date();
    return { year: hoje.getFullYear(), month: hoje.getMonth() + 1 };
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const bills = data?.bills ?? [];

  const totals = useMemo(() => {
    const ativos = bills.filter((bill) => bill.active);
    const obrigacoes = somarItens(ativos.filter((bill) => !bill.dispensable));
    const lazer = somarItens(ativos.filter((bill) => bill.dispensable));

    return {
      obrigacoes,
      lazer,
      total: obrigacoes.equivalente + lazer.equivalente,
      variaveis: ativos.filter((bill) => bill.variable).length,
    };
  }, [bills]);

  const ordered = useMemo(
    () =>
      [...bills].sort((a, b) => {
        if (a.active !== b.active) {
          return a.active ? -1 : 1;
        }

        return (a.due_day ?? 99) - (b.due_day ?? 99);
      }),
    [bills],
  );

  const grupos = useMemo(
    () =>
      [
        { titulo: "Obrigações", itens: ordered.filter((bill) => !bill.dispensable) },
        { titulo: "Lazer & assinaturas", itens: ordered.filter((bill) => bill.dispensable) },
      ]
        .filter((grupo) => grupo.itens.length > 0)
        .map((grupo) => ({
          ...grupo,
          total: somarItens(grupo.itens.filter((bill) => bill.active)),
        })),
    [ordered],
  );

  const nextDue = useMemo(() => nextDueGroup(bills, new Date().getDate()), [bills]);

  const porDia = useMemo(() => {
    const mapa = new Map<number, RecurringBill[]>();

    for (const bill of bills) {
      if (!bill.active || bill.due_day === null) {
        continue;
      }

      if (bill.periodicity === "anual" && bill.month_of_year !== calendarMonth.month) {
        continue;
      }

      const lista = mapa.get(bill.due_day) ?? [];
      lista.push(bill);
      mapa.set(bill.due_day, lista);
    }

    return mapa;
  }, [bills, calendarMonth]);

  const hoje = new Date();
  const primeiraSemana = new Date(calendarMonth.year, calendarMonth.month - 1, 1).getDay();
  const diasNoMes = new Date(calendarMonth.year, calendarMonth.month, 0).getDate();

  const contasSelecionadas = selectedDay !== null ? porDia.get(selectedDay) ?? [] : [];
  const totalSelecionado = contasSelecionadas
    .filter((bill) => !bill.variable)
    .reduce((total, bill) => total + Number(bill.amount), 0);
  const temVariavelNoDia = contasSelecionadas.some((bill) => bill.variable);
  const temSemValorNoDia = contasSelecionadas.some(
    (bill) => !bill.variable && Number(bill.amount) === 0,
  );

  function mudarMes(delta: number) {
    setSelectedDay(null);
    setCalendarMonth((atual) => {
      const proximo = new Date(atual.year, atual.month - 1 + delta, 1);
      return { year: proximo.getFullYear(), month: proximo.getMonth() + 1 };
    });
  }

  function toggleDia(dia: number) {
    setSelectedDay((atual) => (atual === dia ? null : dia));
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function toggleEdit(bill: RecurringBill) {
    if (editing?.id === bill.id) {
      setFormOpen(false);
      setEditing(null);
      return;
    }

    setEditing(bill);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  async function handleDelete(id: string) {
    await deleteRecurringBill(id);
    await reload();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Fixos & Assinaturas</h1>
          <p className="text-xs text-slate-500">O que você paga todo mês e em que dia.</p>
        </div>
        <Button onClick={openCreate}>
          <IconPlus width={16} height={16} />
          Novo
        </Button>
      </div>

      <Card className="p-3">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Obrigações/mês" value={formatBRL(totals.obrigacoes.equivalente)} />
          <Stat label="Lazer/mês" value={formatBRL(totals.lazer.equivalente)} />
          <Stat label="Total/mês" value={formatBRL(totals.total)} />
        </div>
        {totals.variaveis > 0 ? (
          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
            {totals.variaveis} {totals.variaveis === 1 ? "gasto variável" : "gastos variáveis"} fora do
            total (cartões etc.)
          </p>
        ) : null}
      </Card>

      {nextDue ? (
        <Card className="px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              Próximo vencimento
            </p>
            <p className="text-sm font-semibold text-slate-900">dia {formatDay(nextDue.day)}</p>
          </div>
          <div className="mt-1 flex flex-col divide-y divide-slate-100">
            {nextDue.bills.map((bill) => (
              <div key={bill.id} className="flex items-center justify-between gap-2 py-1.5">
                <p className="min-w-0 truncate text-sm text-slate-800">{bill.name}</p>
                <ValorGasto bill={bill} className="shrink-0 text-sm" />
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="p-3">
        <div className="flex items-center justify-between px-1 pb-2">
          <button
            type="button"
            onClick={() => mudarMes(-1)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <IconChevronLeft width={16} height={16} />
          </button>
          <p className="text-sm font-semibold text-slate-900">
            {MONTH_NAMES[calendarMonth.month - 1]} {calendarMonth.year}
          </p>
          <button
            type="button"
            onClick={() => mudarMes(1)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <IconChevronRight width={16} height={16} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {WEEKDAY_LABELS.map((label, index) => (
            <span
              key={`${label}-${index}`}
              className="py-1 text-center text-[11px] font-medium text-slate-400"
            >
              {label}
            </span>
          ))}

          {Array.from({ length: primeiraSemana }).map((_, index) => (
            <span key={`vazio-${index}`} />
          ))}

          {Array.from({ length: diasNoMes }).map((_, index) => {
            const dia = index + 1;
            const contas = porDia.get(dia) ?? [];
            const temConta = contas.length > 0;
            const temFixo = contas.some((bill) => !bill.variable && Number(bill.amount) > 0);
            const semValor = contas.some((bill) => !bill.variable && Number(bill.amount) === 0);
            const selecionado = selectedDay === dia;
            const ehHoje =
              calendarMonth.year === hoje.getFullYear() &&
              calendarMonth.month === hoje.getMonth() + 1 &&
              dia === hoje.getDate();

            return (
              <button
                key={dia}
                type="button"
                disabled={!temConta}
                onClick={() => toggleDia(dia)}
                className={`relative flex h-9 items-center justify-center rounded-lg text-sm transition ${
                  selecionado
                    ? "bg-slate-900 font-semibold text-white"
                    : temConta && semValor && !temFixo
                      ? "bg-amber-50 font-semibold text-amber-700 hover:bg-amber-100"
                      : temConta
                        ? "bg-slate-100 font-semibold text-slate-900 hover:bg-slate-200"
                        : "text-slate-300"
                } ${ehHoje && !selecionado ? "ring-1 ring-slate-400" : ""}`}
              >
                {dia}
                {temConta && !selecionado ? (
                  <span
                    className={`absolute bottom-1 h-1 w-1 rounded-full ${
                      semValor && !temFixo ? "bg-amber-500" : "bg-slate-400"
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {selectedDay !== null ? (
          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <div className="flex items-center justify-between pb-2">
              <p className="text-xs font-semibold text-slate-700">
                Dia {formatDay(selectedDay)} de {MONTH_NAMES[calendarMonth.month - 1]}
              </p>
              <p className="text-xs font-semibold text-slate-900">
                {formatBRL(totalSelecionado)}
                {temVariavelNoDia ? (
                  <span className="ml-1 font-normal text-blue-400">+ variável</span>
                ) : null}
                {temSemValorNoDia ? (
                  <span className="ml-1 font-normal text-amber-600">+ a definir</span>
                ) : null}
              </p>
            </div>
            <div className="flex flex-col divide-y divide-slate-200">
              {contasSelecionadas.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between gap-2 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-slate-800">{bill.name}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {[bill.category, bill.payment_method].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ValorGasto bill={bill} className="text-sm" />
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Card>

      {formOpen && !editing ? (
        <BillForm
          initial={null}
          onCancel={closeForm}
          onSaved={async () => {
            closeForm();
            await reload();
          }}
        />
      ) : null}

      <Card>
        <SectionHeader
          title="Agenda de pagamentos"
          subtitle={`${bills.filter((bill) => bill.active).length} ativos`}
          action={
            <a
              href={buildWhatsAppLink(data?.whatsappNumber ?? null, buildBillsMessage(bills))}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
            >
              <IconWhatsApp width={14} height={14} />
              Enviar
            </a>
          }
        />
        {loading ? (
          <EmptyState message="Carregando..." />
        ) : error ? (
          <EmptyState message={error} />
        ) : ordered.length === 0 ? (
          <EmptyState message="Nenhum gasto fixo cadastrado." />
        ) : (
          <div className="flex flex-col pb-2">
            {grupos.map((grupo) => (
              <div key={grupo.titulo}>
                <div className="flex items-center justify-between px-4 pb-1 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    {grupo.titulo}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {formatBRL(grupo.total.equivalente)}/mês
                  </p>
                </div>
                <div className="flex flex-col divide-y divide-slate-100 px-4">
                  {grupo.itens.map((bill) => {
                    const isOpen = editing?.id === bill.id;

                    return (
                      <Fragment key={bill.id}>
                        <div
                          onClick={() => toggleEdit(bill)}
                          className={`flex cursor-pointer items-center gap-3 py-2.5 ${bill.active ? "" : "opacity-45"}`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-600">
                            {bill.due_day ? formatDay(bill.due_day) : "—"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-slate-800">{bill.name}</p>
                            <p className="truncate text-[11px] text-slate-400">
                              {[bill.category, bill.payment_method, bill.periodicity === "anual" ? "anual" : null]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                          <ValorGasto bill={bill} className="text-sm" />
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDelete(bill.id);
                            }}
                            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                          >
                            <IconTrash width={16} height={16} />
                          </button>
                          <IconChevronRight
                            width={16}
                            height={16}
                            className={`shrink-0 text-slate-300 transition-transform ${isOpen ? "rotate-90" : ""}`}
                          />
                        </div>
                        {isOpen ? (
                          <div className="pb-3">
                            <BillForm
                              initial={editing}
                              onCancel={closeForm}
                              onSaved={async () => {
                                closeForm();
                                await reload();
                              }}
                            />
                          </div>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function BillForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial: RecurringBill | null;
  onCancel: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? EMPTY_FORM.name);
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [dueDay, setDueDay] = useState(initial?.due_day ? String(initial.due_day) : "");
  const [periodicity, setPeriodicity] = useState<Periodicity>(initial?.periodicity ?? "mensal");
  const [monthOfYear, setMonthOfYear] = useState(
    initial?.month_of_year ? String(initial.month_of_year) : "",
  );
  const [paymentMethod, setPaymentMethod] = useState(initial?.payment_method ?? "Cartão XP");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [dispensable, setDispensable] = useState(initial?.dispensable ?? false);
  const [variable, setVariable] = useState(initial?.variable ?? false);
  const [active, setActive] = useState(initial?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const paymentOptions = PAYMENT_METHODS.includes(paymentMethod)
    ? PAYMENT_METHODS
    : [paymentMethod, ...PAYMENT_METHODS];

  const categoryOptions = BILL_CATEGORIES.includes(category)
    ? BILL_CATEGORIES
    : category
      ? [category, ...BILL_CATEGORIES]
      : BILL_CATEGORIES;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!name.trim()) {
      setFormError("Informe um nome.");
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload: RecurringBillInput = {
      name: name.trim(),
      amount: variable ? 0 : parseAmount(amount),
      due_day: dueDay ? Number(dueDay) : null,
      periodicity,
      month_of_year: periodicity === "anual" && monthOfYear ? Number(monthOfYear) : null,
      payment_method: paymentMethod.trim() || null,
      category: category.trim() || null,
      dispensable,
      variable,
      active,
      sort_order: initial?.sort_order ?? 0,
    };

    try {
      if (initial) {
        await updateRecurringBill(initial.id, payload);
      } else {
        await createRecurringBill(payload);
      }

      await onSaved();
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <SectionHeader title={initial ? "Editar gasto fixo" : "Novo gasto fixo"} />
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2 px-4 pb-4">
        <div className="col-span-2">
          <Field label="Nome">
            <TextInput value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
        </div>
        <Field label="Valor">
          <TextInput
            inputMode="decimal"
            placeholder={variable ? "variável" : "0,00"}
            value={variable ? "" : amount}
            disabled={variable}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
        <Field label="Dia de pagamento">
          <TextInput
            inputMode="numeric"
            placeholder="N/A"
            value={dueDay}
            onChange={(event) => setDueDay(event.target.value.replace(/\D/g, "").slice(0, 2))}
          />
        </Field>
        <Field label="Periodicidade">
          <Select
            value={periodicity}
            onChange={(event) => setPeriodicity(event.target.value as Periodicity)}
          >
            <option value="mensal">Mensal</option>
            <option value="anual">Anual</option>
          </Select>
        </Field>
        <Field label="Mês (se anual)">
          <Select
            value={monthOfYear}
            onChange={(event) => setMonthOfYear(event.target.value)}
            disabled={periodicity !== "anual"}
          >
            <option value="">N/A</option>
            {MONTH_NAMES.map((month, index) => (
              <option key={month} value={index + 1}>
                {month}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Onde pagar">
          <Select
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}
          >
            {paymentOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Categoria">
          <Select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Sem categoria</option>
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>

        <label className="col-span-2 flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={dispensable}
            onChange={(event) => setDispensable(event.target.checked)}
          />
          Lazer / luxo (dispensável)
        </label>
        <label className="col-span-2 flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={variable}
            onChange={(event) => setVariable(event.target.checked)}
          />
          Gasto variável (sem valor fixo)
        </label>
        <label className="col-span-2 flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          Ativo
        </label>

        {formError ? <p className="col-span-2 text-xs text-rose-600">{formError}</p> : null}

        <div className="col-span-2 mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
