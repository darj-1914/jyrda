"use client";

import { useState } from "react";
import {
  createCategory,
  deleteCategory,
  ensureSettings,
  hasData,
  importSeedData,
  listCategories,
  updateSettings,
} from "@/lib/api";
import { MONTH_NAMES, parseAmount } from "@/lib/format";
import type { ExpenseCategory, Settings } from "@/lib/types";
import { useLoader } from "@/lib/use-loader";
import { Button, Card, EmptyState, Field, SectionHeader, Select, TextInput } from "@/components/ui";
import { IconPlus, IconTrash } from "@/components/icons";

const COLOR_OPTIONS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#64748b",
];

interface ConfigData {
  settings: Settings;
  categories: ExpenseCategory[];
  seeded: boolean;
}

export default function ConfigPage() {
  const { data, loading, error, reload } = useLoader<ConfigData>(async () => {
    const [settings, categories, alreadyHasData] = await Promise.all([
      ensureSettings(),
      listCategories(),
      hasData(),
    ]);

    return { settings, categories, seeded: alreadyHasData };
  }, []);

  if (loading) {
    return <EmptyState message="Carregando..." />;
  }

  if (error || !data) {
    return <EmptyState message={error ?? "Erro ao carregar."} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Ajustes</h1>
        <p className="text-xs text-slate-500">Seus parâmetros e categorias.</p>
      </div>

      <SettingsForm settings={data.settings} onSaved={reload} />
      <CategoriesCard categories={data.categories} onChanged={reload} />
      <SeedCard seeded={data.seeded} onImported={reload} />
    </div>
  );
}

function SettingsForm({ settings, onSaved }: { settings: Settings; onSaved: () => void | Promise<void> }) {
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp_number ?? "");
  const [income, setIncome] = useState(String(settings.monthly_income));
  const [openingBalance, setOpeningBalance] = useState(String(settings.opening_balance));
  const [openingYear, setOpeningYear] = useState(
    settings.opening_balance_year ? String(settings.opening_balance_year) : "",
  );
  const [openingMonth, setOpeningMonth] = useState(
    settings.opening_balance_month ? String(settings.opening_balance_month) : "",
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const yearOptions = Array.from({ length: 5 }, (_, index) => new Date().getFullYear() - 1 + index);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setFormError(null);

    try {
      await updateSettings({
        whatsapp_number: whatsapp.replace(/\D/g, "") || null,
        monthly_income: parseAmount(income),
        opening_balance: parseAmount(openingBalance),
        opening_balance_year: openingYear ? Number(openingYear) : null,
        opening_balance_month: openingMonth ? Number(openingMonth) : null,
      });

      setSaved(true);
      await onSaved();
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Parâmetros"
        subtitle="WhatsApp, renda mensal e saldo inicial."
      />
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2 px-4 pb-4">
        <div className="col-span-2">
          <Field
            label="WhatsApp (com DDI/DDD)"
            hint="Usado nos botões de enviar. Ex: 5511999998888"
          >
            <TextInput
              inputMode="numeric"
              placeholder="5511999998888"
              value={whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
            />
          </Field>
        </div>

        <Field label="Renda mensal">
          <TextInput
            inputMode="decimal"
            value={income}
            onChange={(event) => setIncome(event.target.value)}
          />
        </Field>
        <Field label="Saldo inicial">
          <TextInput
            inputMode="decimal"
            value={openingBalance}
            onChange={(event) => setOpeningBalance(event.target.value)}
          />
        </Field>

        <Field label="Ano do saldo inicial">
          <Select value={openingYear} onChange={(event) => setOpeningYear(event.target.value)}>
            <option value="">N/A</option>
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mês do saldo inicial">
          <Select value={openingMonth} onChange={(event) => setOpeningMonth(event.target.value)}>
            <option value="">N/A</option>
            {MONTH_NAMES.map((month, index) => (
              <option key={month} value={index + 1}>
                {month}
              </option>
            ))}
          </Select>
        </Field>

        {formError ? <p className="col-span-2 text-xs text-rose-600">{formError}</p> : null}
        {saved ? <p className="col-span-2 text-xs text-emerald-600">Salvo.</p> : null}

        <div className="col-span-2 mt-1 flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function CategoriesCard({
  categories,
  onChanged,
}: {
  categories: ExpenseCategory[];
  onChanged: () => void | Promise<void>;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();

    if (!name.trim()) {
      setFormError("Informe um nome.");
      return;
    }

    setBusy(true);
    setFormError(null);

    try {
      await createCategory(name.trim(), color);
      setName("");
      await onChanged();
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteCategory(id);
    await onChanged();
  }

  return (
    <Card>
      <SectionHeader title="Categorias de gasto" subtitle={`${categories.length} cadastradas`} />
      <form onSubmit={handleAdd} className="flex flex-col gap-2 px-4 pb-2">
        <div className="flex gap-2">
          <TextInput
            placeholder="Nova categoria"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" disabled={busy}>
            <IconPlus width={16} height={16} />
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {COLOR_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              style={{ backgroundColor: option }}
              className={`h-6 w-6 rounded-lg transition ${
                color === option ? "ring-2 ring-slate-900 ring-offset-1" : ""
              }`}
              aria-label={option}
            />
          ))}
        </div>
        {formError ? <p className="text-xs text-rose-600">{formError}</p> : null}
      </form>

      {categories.length === 0 ? (
        <EmptyState message="Nenhuma categoria cadastrada." />
      ) : (
        <div className="flex flex-col divide-y divide-slate-100 px-4 pb-2">
          {categories.map((category) => (
            <div key={category.id} className="flex items-center gap-3 py-2">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full"
                style={{ backgroundColor: category.color }}
              />
              <span className="flex-1 text-sm text-slate-800">{category.name}</span>
              <button
                type="button"
                onClick={() => handleDelete(category.id)}
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
              >
                <IconTrash width={16} height={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function SeedCard({ seeded, onImported }: { seeded: boolean; onImported: () => void | Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  async function handleImport() {
    setBusy(true);
    setMessage(null);

    try {
      await importSeedData();
      setMessage("Dados importados com sucesso.");
      await onImported();
    } catch (importError) {
      setMessage(importError instanceof Error ? importError.message : "Falha ao importar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Dados da planilha"
        subtitle={seeded ? "Você já tem dados carregados." : "Nenhum dado importado ainda."}
      />
      <div className="flex flex-col gap-2 px-4 pb-4">
        <p className="text-xs text-slate-500">
          Importa as categorias, os gastos fixos e o dashboard de 2026 e 2027 da sua planilha.
          Itens que já existem não são duplicados.
        </p>

        {seeded ? (
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            Quero complementar itens que ainda faltam
          </label>
        ) : null}

        {message ? <p className="text-xs text-slate-600">{message}</p> : null}

        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            disabled={busy || (seeded && !confirmed)}
            onClick={handleImport}
          >
            {busy ? "Importando..." : "Importar dados"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
