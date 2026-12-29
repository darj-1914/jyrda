"use client";

import { useMemo, useState } from "react";
import {
  createMonthlyEntry,
  deleteMonthlyEntry,
  ensureSettings,
  importSeedData,
  listMonthlyEntries,
  updateMonthlyEntry,
  updateSettings,
} from "@/lib/api";
import { buildMonthSummaries } from "@/lib/dashboard";
import { MONTH_NAMES, formatBRL, formatDay, parseAmount } from "@/lib/format";
import type { EntryKind, MonthlyEntry, MonthSummary, Settings } from "@/lib/types";
import { useLoader } from "@/lib/use-loader";
import { buildMonthMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { Button, Card, EmptyState, Select, Stat, TextInput } from "@/components/ui";
import {
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconSettings,
  IconTrash,
  IconWhatsApp,
  IconX,
} from "@/components/icons";

interface DashboardData {
  settings: Settings;
  entries: MonthlyEntry[];
}

type MonthState = "past" | "current" | "future";

function getMonthState(
  year: number,
  month: number,
  currentYear: number,
  currentMonth: number,
): MonthState {
  if (year === currentYear && month === currentMonth) {
    return "current";
  }

  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return "past";
  }

  return "future";
}

export default function MensalPage() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const [displayYear, setDisplayYear] = useState(currentYear);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const { data, loading, error, reload } = useLoader<DashboardData>(async () => {
    const [settings, entries] = await Promise.all([ensureSettings(), listMonthlyEntries()]);
    return { settings, entries };
  }, []);

  const summaries = useMemo(() => {
    if (!data) {
      return [];
    }

    const years = new Set<number>([currentYear, currentYear + 1, displayYear]);
    data.entries.forEach((entry) => years.add(entry.year));

    if (data.settings.opening_balance_year) {
      years.add(data.settings.opening_balance_year);
    }

    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    const range: number[] = [];

    for (let year = minYear; year <= maxYear; year += 1) {
      range.push(year);
    }

    return buildMonthSummaries(data.entries, data.settings, range);
  }, [data, currentYear, displayYear]);

  const yearSummaries = useMemo(
    () => summaries.filter((summary) => summary.year === displayYear),
    [summaries, displayYear],
  );

  const yearTotals = useMemo(() => {
    const despesas = yearSummaries.reduce((total, item) => total + item.despesas, 0);
    const receitas = yearSummaries.reduce((total, item) => total + item.receitas, 0);

    return { despesas, receitas, lucro: receitas - despesas };
  }, [yearSummaries]);

  const mesAtual = useMemo(
    () =>
      summaries.find((summary) => summary.year === currentYear && summary.month === currentMonth) ??
      null,
    [summaries, currentYear, currentMonth],
  );

  const capitalAtual = mesAtual?.saldoFinal ?? 0;
  const resultadoMes = mesAtual?.lucro ?? 0;

  const horizonte = useMemo(() => {
    if (summaries.length === 0) {
      return null;
    }

    const ultimo = summaries[summaries.length - 1];
    return { year: ultimo.year, month: ultimo.month };
  }, [summaries]);

  async function criarLancamento(
    base: { year: number; month: number },
    payload: { kind: EntryKind; name: string; amount: number; due_day: number | null },
    scope: "one" | "forward",
  ) {
    const alvos: Array<{ year: number; month: number }> = [{ year: base.year, month: base.month }];

    if (scope === "forward" && horizonte) {
      let year = base.year;
      let month = base.month + 1;

      while (year < horizonte.year || (year === horizonte.year && month <= horizonte.month)) {
        alvos.push({ year, month });
        month += 1;

        if (month > 12) {
          month = 1;
          year += 1;
        }
      }
    }

    await Promise.all(
      alvos.map((alvo) =>
        createMonthlyEntry({
          year: alvo.year,
          month: alvo.month,
          kind: payload.kind,
          name: payload.name,
          amount: payload.amount,
          due_day: payload.due_day,
          category: null,
          sort_order: 0,
          active: true,
        }),
      ),
    );

    await reload();
  }

  async function excluirLancamentos(entry: MonthlyEntry, scope: "one" | "forward") {
    const alvos =
      scope === "forward"
        ? (data?.entries ?? []).filter(
            (item) =>
              item.name === entry.name &&
              item.kind === entry.kind &&
              item.year * 12 + item.month >= entry.year * 12 + entry.month,
          )
        : [entry];

    await Promise.all(alvos.map((item) => deleteMonthlyEntry(item.id)));

    await reload();
  }

  async function salvarEntradas(valor: number) {
    await updateSettings({ monthly_income: valor });
    await reload();
  }

  async function salvarCapital(valor: number) {
    await updateSettings({
      opening_balance: valor,
      opening_balance_year: currentYear,
      opening_balance_month: currentMonth,
    });
    await reload();
  }

  async function handleImport() {
    setImporting(true);

    try {
      await importSeedData();
      await reload();
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-400">Carregando...</p>;
  }

  if (error) {
    return <p className="py-10 text-center text-sm text-rose-600">{error}</p>;
  }

  const isEmpty = (data?.entries.length ?? 0) === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Mensal</h1>
          <p className="text-xs text-slate-500">Contas e saldo por mês.</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1 py-1">
          <button
            type="button"
            onClick={() => setDisplayYear((year) => year - 1)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <IconChevronLeft width={16} height={16} />
          </button>
          <span className="min-w-[52px] text-center text-sm font-semibold text-slate-900">
            {displayYear}
          </span>
          <button
            type="button"
            onClick={() => setDisplayYear((year) => year + 1)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <IconChevronRight width={16} height={16} />
          </button>
        </div>
      </div>

      {isEmpty ? (
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-900">Trazer os dados da sua planilha</p>
          <p className="mt-1 text-xs text-slate-500">
            Importa as contas de 2026 e 2027, as assinaturas, os dias de pagamento e as categorias.
            Você pode editar tudo depois.
          </p>
          <Button className="mt-3" onClick={handleImport} disabled={importing}>
            {importing ? "Importando..." : "Importar dados"}
          </Button>
        </Card>
      ) : null}

      <Card className="p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
            Capital até hoje
          </p>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            title="Configurar capital e entradas"
            className="-m-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <IconSettings width={16} height={16} />
          </button>
        </div>
        <p
          className={`mt-1 text-3xl font-semibold tracking-tight ${
            capitalAtual >= 0 ? "text-slate-900" : "text-rose-600"
          }`}
        >
          {formatBRL(capitalAtual)}
        </p>
        <p className="text-xs text-slate-500">
          Acumulado até {MONTH_NAMES[currentMonth - 1]}/{currentYear} · entradas − pagamentos
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
          <Stat label="Entradas do mês" value={formatBRL(mesAtual?.receitas ?? 0)} tone="positive" />
          <Stat label="Pagamentos do mês" value={formatBRL(mesAtual?.despesas ?? 0)} tone="negative" />
          <Stat
            label="Resultado do mês"
            value={formatBRL(resultadoMes)}
            tone={resultadoMes >= 0 ? "positive" : "negative"}
          />
        </div>
      </Card>

      {configOpen ? (
        <CapitalConfigModal
          entradas={data?.settings.monthly_income ?? 0}
          capital={data?.settings.opening_balance ?? 0}
          capitalLabel={`Capital base (${MONTH_NAMES[currentMonth - 1]}/${currentYear})`}
          onSaveEntradas={salvarEntradas}
          onSaveCapital={salvarCapital}
          onClose={() => setConfigOpen(false)}
        />
      ) : null}

      <Card className="p-3">
        <p className="px-1 pb-2 text-[11px] font-medium uppercase tracking-wide text-slate-400">
          Ano {displayYear}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Entradas" value={formatBRL(yearTotals.receitas)} tone="positive" />
          <Stat label="Pagamentos" value={formatBRL(yearTotals.despesas)} tone="negative" />
          <Stat
            label="Resultado"
            value={formatBRL(yearTotals.lucro)}
            tone={yearTotals.lucro >= 0 ? "positive" : "negative"}
          />
        </div>
      </Card>

      <div className="flex flex-col gap-2">
        {yearSummaries.map((summary) => (
          <MonthCard
            key={`${summary.year}-${summary.month}`}
            summary={summary}
            state={getMonthState(summary.year, summary.month, currentYear, currentMonth)}
            whatsappNumber={data?.settings.whatsapp_number ?? null}
            expanded={expanded === `${summary.year}-${summary.month}`}
            onToggle={() =>
              setExpanded((current) =>
                current === `${summary.year}-${summary.month}`
                  ? null
                  : `${summary.year}-${summary.month}`,
              )
            }
            horizonte={horizonte}
            onCreate={(payload, scope) =>
              criarLancamento({ year: summary.year, month: summary.month }, payload, scope)
            }
            onDelete={excluirLancamentos}
            onChanged={reload}
          />
        ))}
      </div>
    </div>
  );
}

function MonthCard({
  summary,
  state,
  whatsappNumber,
  expanded,
  onToggle,
  horizonte,
  onCreate,
  onDelete,
  onChanged,
}: {
  summary: MonthSummary;
  state: MonthState;
  whatsappNumber: string | null;
  expanded: boolean;
  onToggle: () => void;
  horizonte: { year: number; month: number } | null;
  onCreate: (
    payload: { kind: EntryKind; name: string; amount: number; due_day: number | null },
    scope: "one" | "forward",
  ) => void | Promise<void>;
  onDelete: (entry: MonthlyEntry, scope: "one" | "forward") => void | Promise<void>;
  onChanged: () => void | Promise<void>;
}) {
  const [kind, setKind] = useState<EntryKind>("despesa");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [busy, setBusy] = useState(false);

  const isCurrent = state === "current";
  const isPast = state === "past";
  const despesas = summary.entries.filter((entry) => entry.kind === "despesa");
  const receitas = summary.entries.filter((entry) => entry.kind === "receita");

  async function handleAdd(scope: "one" | "forward") {
    const parsed = parseAmount(amount);

    if (!name.trim() || parsed <= 0) {
      return;
    }

    setBusy(true);

    try {
      await onCreate(
        { kind, name: name.trim(), amount: parsed, due_day: dueDay ? Number(dueDay) : null },
        scope,
      );
      setName("");
      setAmount("");
      setDueDay("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      className={`overflow-hidden ${
        isCurrent ? "ring-2 ring-slate-900" : isPast && !expanded ? "opacity-60" : ""
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div>
          <p className={`text-sm font-semibold ${isPast ? "text-slate-500" : "text-slate-900"}`}>
            {MONTH_NAMES[summary.month - 1]}
            {isCurrent ? (
              <span className="ml-2 rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
                atual
              </span>
            ) : null}
            {summary.beforeStart ? (
              <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                antes do início
              </span>
            ) : null}
          </p>
          <p className="text-xs text-slate-500">
            {summary.hasData
              ? `Pagamentos ${formatBRL(summary.despesas)} · Saldo ${formatBRL(summary.saldoFinal)}`
              : "Sem lançamentos"}
          </p>
        </div>
        <span
          className={`text-sm font-semibold ${
            summary.lucro >= 0 ? "text-emerald-600" : "text-rose-600"
          }`}
        >
          {formatBRL(summary.lucro)}
        </span>
      </button>

      {expanded ? (
        <div className="border-t border-slate-100 px-4 py-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Saldo inicial" value={formatBRL(summary.saldoInicial)} />
            <Stat label="Saldo final" value={formatBRL(summary.saldoFinal)} />
            <Stat label="Entradas" value={formatBRL(summary.receitas)} tone="positive" />
            <Stat label="Pagamentos" value={formatBRL(summary.despesas)} tone="negative" />
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {receitas.length > 0 ? (
              <EntryGroup
                label="Entradas"
                entries={receitas}
                onDelete={onDelete}
                onChanged={onChanged}
              />
            ) : null}
            {despesas.length > 0 ? (
              <EntryGroup
                label="Pagamentos"
                entries={despesas}
                onDelete={onDelete}
                onChanged={onChanged}
              />
            ) : null}
            {summary.entries.length === 0 ? (
              <EmptyState message="Nenhum lançamento neste mês." />
            ) : null}
          </div>

          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-3">
            <p className="mb-2 text-xs font-medium text-slate-500">Novo lançamento</p>
            <div className="grid grid-cols-2 gap-2">
              <Select value={kind} onChange={(event) => setKind(event.target.value as EntryKind)}>
                <option value="despesa">Despesa</option>
                <option value="receita">Receita</option>
              </Select>
              <TextInput
                placeholder="Dia (opcional)"
                inputMode="numeric"
                value={dueDay}
                onChange={(event) => setDueDay(event.target.value.replace(/\D/g, "").slice(0, 2))}
              />
              <TextInput
                placeholder="Nome"
                className="col-span-2"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <TextInput
                placeholder="Valor"
                className="col-span-2"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              <Button className="col-span-2" onClick={() => handleAdd("one")} disabled={busy}>
                <IconPlus width={16} height={16} />
                Adicionar só este mês
              </Button>
            </div>
            <button
              type="button"
              onClick={() => handleAdd("forward")}
              disabled={busy || !horizonte}
              className="mt-2 w-full text-center text-xs font-medium text-slate-500 underline-offset-2 transition hover:text-slate-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              Adicionar também a este e aos próximos meses
            </button>
          </div>

          <div className="mt-3 flex justify-end">
            <a
              href={buildWhatsAppLink(whatsappNumber, buildMonthMessage(summary))}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700"
            >
              <IconWhatsApp width={16} height={16} />
              Enviar no WhatsApp
            </a>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function EntryGroup({
  label,
  entries,
  onDelete,
  onChanged,
}: {
  label: string;
  entries: MonthlyEntry[];
  onDelete: (entry: MonthlyEntry, scope: "one" | "forward") => void | Promise<void>;
  onChanged: () => void | Promise<void>;
}) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <div className="flex flex-col divide-y divide-slate-100">
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} onDelete={onDelete} onChanged={onChanged} />
        ))}
      </div>
    </div>
  );
}

function EntryRow({
  entry,
  onDelete,
  onChanged,
}: {
  entry: MonthlyEntry;
  onDelete: (entry: MonthlyEntry, scope: "one" | "forward") => void | Promise<void>;
  onChanged: () => void | Promise<void>;
}) {
  const [value, setValue] = useState(String(entry.amount));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ativo = entry.active !== false;

  async function commit() {
    const parsed = parseAmount(value);

    if (parsed === Number(entry.amount)) {
      return;
    }

    setSaving(true);

    try {
      await updateMonthlyEntry(entry.id, { amount: parsed });
      await onChanged();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle() {
    await updateMonthlyEntry(entry.id, { active: !entry.active });
    await onChanged();
  }

  return (
    <div className={ativo ? "" : "opacity-60"}>
      <div className="flex items-center gap-2 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p
              className={`truncate text-sm ${
                ativo ? "text-slate-800" : "text-slate-400 line-through"
              }`}
            >
              {entry.name}
            </p>
            {ativo ? null : (
              <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                inativo
              </span>
            )}
          </div>
          {entry.due_day ? (
            <span className="text-[11px] text-slate-400">dia {formatDay(entry.due_day)}</span>
          ) : null}
        </div>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          inputMode="decimal"
          disabled={saving}
          className={`w-24 rounded-lg border border-transparent bg-slate-50 px-2 py-1 text-right text-sm outline-none focus:border-slate-300 focus:bg-white ${
            ativo ? "text-slate-900" : "text-slate-400"
          }`}
        />
        <button
          type="button"
          onClick={handleToggle}
          title={ativo ? "Desativar (não soma)" : "Reativar"}
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500"
        >
          {ativo ? <IconEyeOff width={16} height={16} /> : <IconEye width={16} height={16} />}
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete((current) => !current)}
          title="Excluir"
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
        >
          <IconTrash width={16} height={16} />
        </button>
      </div>
      {confirmDelete ? (
        <div className="flex flex-wrap items-center justify-end gap-1.5 pb-2">
          <span className="mr-auto text-[11px] text-slate-400">Excluir também dos próximos?</span>
          <button
            type="button"
            onClick={() => onDelete(entry, "one")}
            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Só este mês
          </button>
          <button
            type="button"
            onClick={() => onDelete(entry, "forward")}
            className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50"
          >
            Este e os seguintes
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            title="Cancelar"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100"
          >
            <IconX width={14} height={14} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CapitalConfigModal({
  entradas,
  capital,
  capitalLabel,
  onSaveEntradas,
  onSaveCapital,
  onClose,
}: {
  entradas: number;
  capital: number;
  capitalLabel: string;
  onSaveEntradas: (next: number) => void | Promise<void>;
  onSaveCapital: (next: number) => void | Promise<void>;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Capital e entradas</h2>
          <button
            type="button"
            onClick={onClose}
            title="Fechar"
            className="-m-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <IconX width={16} height={16} />
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <InlineSetting label="Entradas por mês" value={entradas} onSave={onSaveEntradas} />
          <InlineSetting label={capitalLabel} value={capital} onSave={onSaveCapital} />
        </div>
      </div>
    </div>
  );
}

function InlineSetting({
  label,
  value,
  onSave,
}: {
  label: string;
  value: number;
  onSave: (next: number) => void | Promise<void>;
}) {
  const [text, setText] = useState(String(value));
  const [saving, setSaving] = useState(false);

  async function commit() {
    const parsed = parseAmount(text);

    if (parsed === Number(value)) {
      return;
    }

    setSaving(true);

    try {
      await onSave(parsed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-slate-500">{label}</span>
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
        inputMode="decimal"
        disabled={saving}
        className="w-28 rounded-lg border border-transparent bg-slate-50 px-2 py-1 text-right text-sm font-medium text-slate-900 outline-none focus:border-slate-300 focus:bg-white"
      />
    </div>
  );
}
