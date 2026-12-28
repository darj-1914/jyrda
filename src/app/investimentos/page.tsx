"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  createInvestment,
  deleteInvestment,
  listInvestments,
  listSnapshots,
  updateInvestment,
  upsertSnapshot,
  type InvestmentInput,
} from "@/lib/api";
import { USD_SYMBOL, fetchQuotes, type Quote } from "@/lib/quotes";
import {
  ASSET_CLASSES,
  INSTITUTIONS,
  QUOTE_CURRENCIES,
  TICKER_SUGGESTIONS,
  type Investment,
  type InvestmentSnapshot,
} from "@/lib/types";
import { formatBRL, formatCompact, formatDateShort, todayISO } from "@/lib/format";
import { useLoader } from "@/lib/use-loader";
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
  IconBriefcase,
  IconChart,
  IconList,
  IconPencil,
  IconPlus,
  IconTrash,
  IconTrendingUp,
  IconX,
} from "@/components/icons";

type ViewMode = "carteira" | "analise";

const FALLBACK_COLOR = "#94a3b8";

const CLASS_COLORS: Record<string, string> = {
  Ação: "#0ea5e9",
  FII: "#6366f1",
  ETF: "#8b5cf6",
  Cripto: "#f59e0b",
  "Renda Fixa": "#14b8a6",
  "Tesouro Direto": "#22c55e",
  Fundo: "#ec4899",
  Previdência: "#f97316",
  Outros: "#64748b",
};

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
  { id: "carteira", label: "Carteira", icon: IconList },
  { id: "analise", label: "Análise", icon: IconChart },
];

const RATE_OPTIONS = ["4", "6", "8", "10", "12"];

interface Position {
  investment: Investment;
  price: number;
  previousClose: number;
  hasQuote: boolean;
  costKnown: boolean;
  value: number;
  cost: number;
  profit: number | null;
  profitPct: number | null;
  dayChange: number;
  dayChangePct: number;
}

function parseNumber(input: string): number {
  if (!input) {
    return 0;
  }

  const normalized = input.trim().replace(/\s/g, "").replace(",", ".");
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}

function buildPositions(investments: Investment[], quotes: Record<string, Quote>): Position[] {
  const usd = quotes[USD_SYMBOL]?.price ?? 1;

  return investments.map((investment) => {
    const quantity = Number(investment.quantity) || 0;
    const avgPrice = Number(investment.avg_price) || 0;
    const manualPrice = Number(investment.current_price) || 0;
    const quote = investment.symbol ? quotes[investment.symbol] : undefined;
    const factor = investment.quote_currency === "USD" ? usd : 1;

    const hasQuote = Boolean(quote);
    const price = hasQuote ? quote!.price * factor : manualPrice > 0 ? manualPrice : avgPrice;
    const previousClose = hasQuote ? quote!.previousClose * factor : price;
    const costKnown = avgPrice > 0;
    const cost = quantity * avgPrice;
    const value = quantity * price;
    const profit = costKnown ? value - cost : null;
    const profitPct = costKnown && cost > 0 ? ((value - cost) / cost) * 100 : null;
    const dayChange = quantity * (price - previousClose);
    const dayChangePct =
      hasQuote && previousClose > 0 ? ((price - previousClose) / previousClose) * 100 : 0;

    return {
      investment,
      price,
      previousClose,
      hasQuote,
      costKnown,
      value,
      cost,
      profit,
      profitPct,
      dayChange,
      dayChangePct,
    };
  });
}

function mergeSnapshot(
  list: InvestmentSnapshot[],
  snapshot: InvestmentSnapshot,
): InvestmentSnapshot[] {
  const others = list.filter((item) => item.snapshot_date !== snapshot.snapshot_date);
  return [...others, snapshot].sort((a, b) => (a.snapshot_date < b.snapshot_date ? -1 : 1));
}

export default function InvestimentosPage() {
  const [view, setView] = useState<ViewMode>("carteira");
  const [classFilter, setClassFilter] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [assetClass, setAssetClass] = useState<string>(ASSET_CLASSES[0]);
  const [institution, setInstitution] = useState("");
  const [symbol, setSymbol] = useState("");
  const [currency, setCurrency] = useState<string>("BRL");
  const [quantity, setQuantity] = useState("");
  const [avgPrice, setAvgPrice] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");

  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [rate, setRate] = useState("8");

  const snapshotRef = useRef<string>("");

  const { data, loading, error, reload, setData } = useLoader<{
    investments: Investment[];
    snapshots: InvestmentSnapshot[];
  }>(async () => {
    const [investments, snapshots] = await Promise.all([listInvestments(), listSnapshots()]);
    return { investments, snapshots };
  }, []);

  const investments = data?.investments ?? [];
  const symbolsList = useMemo(
    () => investments.map((item) => item.symbol).filter(Boolean),
    [investments],
  );
  const symbolsKey = symbolsList.join(",");

  useEffect(() => {
    let active = true;

    async function run() {
      if (!symbolsKey) {
        setQuotes({});
        setUpdatedAt(null);
        return;
      }

      setQuotesLoading(true);

      try {
        const result = await fetchQuotes(symbolsKey.split(","));

        if (active) {
          setQuotes(result.quotes);
          setUpdatedAt(result.updatedAt);
        }
      } catch {
        // Mantém as cotações anteriores em caso de falha.
      } finally {
        if (active) {
          setQuotesLoading(false);
        }
      }
    }

    run();

    return () => {
      active = false;
    };
  }, [symbolsKey, refreshKey]);

  const positions = useMemo(() => buildPositions(investments, quotes), [investments, quotes]);

  const totalValue = positions.reduce((sum, item) => sum + item.value, 0);
  const totalCost = positions.reduce((sum, item) => sum + (item.costKnown ? item.cost : 0), 0);
  const totalProfit = positions.reduce((sum, item) => sum + (item.profit ?? 0), 0);
  const totalProfitPct = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;
  const unknownCostCount = positions.filter((item) => !item.costKnown).length;
  const totalDayChange = positions.reduce((sum, item) => sum + item.dayChange, 0);
  const totalPrevValue = totalValue - totalDayChange;
  const totalDayPct = totalPrevValue > 0 ? (totalDayChange / totalPrevValue) * 100 : 0;

  const quotesReady = positions
    .filter((item) => item.investment.symbol)
    .every((item) => item.hasQuote);

  useEffect(() => {
    if (positions.length === 0 || !quotesReady) {
      return;
    }

    const signature = `${todayISO()}|${totalValue.toFixed(2)}`;

    if (snapshotRef.current === signature) {
      return;
    }

    snapshotRef.current = signature;

    upsertSnapshot(todayISO(), totalValue, totalCost)
      .then((snapshot) => {
        setData((prev) =>
          prev ? { ...prev, snapshots: mergeSnapshot(prev.snapshots, snapshot) } : prev,
        );
      })
      .catch(() => {
        snapshotRef.current = "";
      });
  }, [positions, quotesReady, totalValue, totalCost, setData]);

  const byClass = useMemo(() => {
    const map = new Map<string, Position[]>();

    positions.forEach((position) => {
      const list = map.get(position.investment.asset_class) ?? [];
      list.push(position);
      map.set(position.investment.asset_class, list);
    });

    return [...map.entries()]
      .map(([className, items]) => ({
        name: className,
        items: items.sort((a, b) => b.value - a.value),
        value: items.reduce((sum, item) => sum + item.value, 0),
      }))
      .sort((a, b) => b.value - a.value);
  }, [positions]);

  const classOptions = byClass.map((group) => group.name);

  const visibleGroups = classFilter
    ? byClass.filter((group) => group.name === classFilter)
    : byClass;

  const classBreakdown = byClass.map((group) => ({
    name: group.name,
    value: group.value,
    color: CLASS_COLORS[group.name] ?? FALLBACK_COLOR,
  }));

  const institutionBreakdown = useMemo(() => {
    const map = new Map<string, number>();

    positions.forEach((position) => {
      const key = position.investment.institution || "Sem instituição";
      map.set(key, (map.get(key) ?? 0) + position.value);
    });

    return [...map.entries()]
      .map(([institutionName, value], index) => ({
        name: institutionName,
        value,
        color: PALETTE[index % PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [positions]);

  const topPosition = [...positions].sort((a, b) => b.value - a.value)[0] ?? null;
  const topWeight = topPosition && totalValue > 0 ? (topPosition.value / totalValue) * 100 : 0;

  const quotedPositions = positions.filter((item) => item.hasQuote);
  const ratedPositions = positions.filter(
    (item): item is Position & { profit: number; profitPct: number } => item.profitPct !== null,
  );
  const best = [...ratedPositions].sort((a, b) => b.profitPct - a.profitPct)[0] ?? null;
  const worst = [...ratedPositions].sort((a, b) => a.profitPct - b.profitPct)[0] ?? null;
  const movers = [...quotedPositions]
    .sort((a, b) => Math.abs(b.dayChangePct) - Math.abs(a.dayChangePct))
    .slice(0, 5);

  const targetWeight = byClass.length > 0 ? 100 / byClass.length : 0;
  const idealRate = (parseNumber(rate) || 0) / 100;
  const horizons = [1, 5, 10];

  const chartData = (data?.snapshots ?? []).map((snapshot) => ({
    date: snapshot.snapshot_date,
    label: formatDateShort(snapshot.snapshot_date),
    value: Number(snapshot.total_value),
    cost: Number(snapshot.total_cost),
  }));

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : null;

  function openForm(investment?: Investment) {
    if (investment) {
      setEditingId(investment.id);
      setName(investment.name);
      setAssetClass(investment.asset_class);
      setInstitution(investment.institution ?? "");
      setSymbol(investment.symbol ?? "");
      setCurrency(investment.quote_currency || "BRL");
      setQuantity(String(investment.quantity ?? ""));
      setAvgPrice(Number(investment.avg_price) ? String(investment.avg_price) : "");
      setCurrentPrice(Number(investment.current_price) ? String(investment.current_price) : "");
    } else {
      setEditingId(null);
      setName("");
      setAssetClass(ASSET_CLASSES[0]);
      setInstitution("");
      setSymbol("");
      setCurrency("BRL");
      setQuantity("");
      setAvgPrice("");
      setCurrentPrice("");
    }

    setFormOpen(true);
  }

  function handleSymbolChange(value: string) {
    setSymbol(value);

    if (value.trim().toUpperCase().endsWith("-USD")) {
      setCurrency("USD");
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsedQuantity = parseNumber(quantity);
    const parsedPrice = parseNumber(avgPrice);

    if (!name.trim() || parsedQuantity <= 0) {
      return;
    }

    setSaving(true);

    try {
      const payload: InvestmentInput = {
        name: name.trim(),
        symbol: symbol.trim().toUpperCase(),
        asset_class: assetClass,
        institution: institution.trim() || null,
        quantity: parsedQuantity,
        avg_price: parsedPrice,
        current_price: parseNumber(currentPrice),
        quote_currency: currency,
        note: null,
      };

      if (editingId) {
        await updateInvestment(editingId, payload);
      } else {
        await createInvestment(payload);
      }

      setFormOpen(false);
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteInvestment(id);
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
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Investimentos</h1>
          <p className="text-xs text-slate-500">
            {positions.length} ativos
            {updatedLabel ? ` · cotações ${updatedLabel}` : ""}
            {quotesLoading ? " · atualizando..." : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
        >
          <IconTrendingUp width={15} height={15} />
          Atualizar
        </button>
      </div>

      <Card className="grid grid-cols-2 gap-2 p-3">
        <Stat label="Patrimônio" value={formatBRL(totalValue)} />
        <Stat label="Investido" value={totalCost > 0 ? formatBRL(totalCost) : "—"} />
        <Stat
          label="Rentabilidade"
          value={
            totalCost > 0
              ? `${formatBRL(totalProfit)} (${totalProfitPct >= 0 ? "+" : ""}${totalProfitPct.toFixed(1)}%)`
              : "—"
          }
          tone={totalCost > 0 ? (totalProfit >= 0 ? "positive" : "negative") : "neutral"}
        />
        <Stat
          label="Variação hoje"
          value={`${formatBRL(totalDayChange)} (${totalDayPct >= 0 ? "+" : ""}${totalDayPct.toFixed(1)}%)`}
          tone={totalDayChange >= 0 ? "positive" : "negative"}
        />
      </Card>

      {unknownCostCount > 0 ? (
        <p className="-mt-1 px-1 text-[11px] text-slate-400">
          {unknownCostCount} ativo(s) sem preço médio — a rentabilidade considera só os ativos com
          custo informado. Edite o ativo para preencher.
        </p>
      ) : null}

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

      {positions.length === 0 ? (
        <Card>
          <EmptyState message="Nenhum investimento cadastrado. Toque em + para começar." />
        </Card>
      ) : null}

      {view === "carteira" && positions.length > 0 ? (
        <>
          {chartData.length >= 2 ? (
            <Card>
              <SectionHeader
                title="Evolução do patrimônio"
                subtitle="Um ponto por dia, a partir das suas posições"
                action={
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Hoje</p>
                    <p className="text-sm font-semibold text-slate-900">{formatBRL(totalValue)}</p>
                  </div>
                }
              />
              <div className="px-2 pb-3">
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="invGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f172a" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#0f172a" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: "#94a3b8" }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={24}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "#94a3b8" }}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                        tickFormatter={(value) => formatCompact(Number(value))}
                      />
                      <Tooltip
                        formatter={(value) => formatBRL(Number(value))}
                        contentStyle={{
                          borderRadius: 12,
                          border: "1px solid #e2e8f0",
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#0f172a"
                        strokeWidth={2}
                        fill="url(#invGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>
          ) : null}

          {classOptions.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setClassFilter(null)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  classFilter === null
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Tudo
              </button>
              {classOptions.map((className) => {
                const active = classFilter === className;
                return (
                  <button
                    key={className}
                    type="button"
                    onClick={() => setClassFilter(active ? null : className)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: CLASS_COLORS[className] ?? FALLBACK_COLOR }}
                    />
                    {className}
                  </button>
                );
              })}
            </div>
          ) : null}

          {visibleGroups.map((group) => {
            const weight = totalValue > 0 ? (group.value / totalValue) * 100 : 0;
            return (
              <Card key={group.name}>
                <SectionHeader
                  title={group.name}
                  subtitle={`${group.items.length} ativos · ${weight.toFixed(0)}% da carteira`}
                  action={
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">Valor</p>
                      <p className="text-sm font-semibold text-slate-900">{formatBRL(group.value)}</p>
                    </div>
                  }
                />
                <div className="flex flex-col divide-y divide-slate-100 px-4 pb-3">
                  {group.items.map((position) => {
                    const item = position.investment;
                    const pct = position.profitPct;
                    const tone =
                      pct === null
                        ? "text-slate-400"
                        : pct >= 0
                          ? "text-emerald-600"
                          : "text-rose-600";
                    return (
                      <div key={item.id} className="flex items-center gap-3 py-2.5">
                        <span
                          className="h-9 w-1.5 rounded-full"
                          style={{
                            backgroundColor: CLASS_COLORS[item.asset_class] ?? FALLBACK_COLOR,
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {item.name}
                            {item.symbol ? (
                              <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                                {item.symbol}
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatNumber(item.quantity)} ×{" "}
                            {Number(item.avg_price) ? formatBRL(Number(item.avg_price)) : "—"}
                            {item.institution ? ` · ${item.institution}` : ""}
                            {item.symbol && !position.hasQuote ? " · sem cotação" : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-slate-900">
                            {formatBRL(position.value)}
                          </p>
                          <p className={`text-[11px] font-medium ${tone}`}>
                            {pct === null
                              ? "custo não informado"
                              : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`}
                          </p>
                        </div>
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => openForm(item)}
                            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600"
                          >
                            <IconPencil width={15} height={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                          >
                            <IconTrash width={15} height={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </>
      ) : null}

      {view === "analise" && positions.length > 0 ? (
        <>
          <Card>
            <SectionHeader title="Leitura da carteira" />
            <div className="flex flex-col gap-2 px-4 pb-4">
              <InsightRow
                label="Maior posição"
                value={
                  topPosition
                    ? `${topPosition.investment.name} · ${topWeight.toFixed(0)}%`
                    : "—"
                }
              />
              <InsightRow
                label="Classes na carteira"
                value={String(byClass.length)}
              />
              <InsightRow
                label="Melhor ativo"
                value={best ? `${best.investment.name} · ${best.profitPct >= 0 ? "+" : ""}${best.profitPct.toFixed(1)}%` : "—"}
              />
              <InsightRow
                label="Pior ativo"
                value={worst ? `${worst.investment.name} · ${worst.profitPct >= 0 ? "+" : ""}${worst.profitPct.toFixed(1)}%` : "—"}
              />
            </div>
          </Card>

          <Card>
            <SectionHeader title="Diversificação por classe" subtitle="Sugestão de equilíbrio" />
            <div className="px-4 pb-4 pt-2">
              <BreakdownChart data={classBreakdown} total={totalValue} />
              <div className="mt-3 flex flex-col gap-2">
                {classBreakdown.map((item) => {
                  const share = totalValue > 0 ? (item.value / totalValue) * 100 : 0;
                  const drift = share - targetWeight;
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
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {Math.abs(drift) < 8
                          ? "Equilibrado"
                          : drift > 0
                            ? `Acima do equilíbrio (${drift.toFixed(0)} pp)`
                            : `Abaixo do equilíbrio (${Math.abs(drift).toFixed(0)} pp)`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader title="Onde está alocado" subtitle="Por instituição" />
            <div className="px-4 pb-4 pt-2">
              <BreakdownChart data={institutionBreakdown} total={totalValue} />
              <div className="mt-3 flex flex-col gap-2">
                {institutionBreakdown.map((item) => {
                  const share = totalValue > 0 ? (item.value / totalValue) * 100 : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs">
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
                  );
                })}
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader title="Oscilações do dia" subtitle="Maiores variações observadas" />
            <div className="flex flex-col divide-y divide-slate-100 px-4 pb-3">
              {movers.length === 0 ? (
                <EmptyState message="Sem cotações para comparar." />
              ) : (
                movers.map((position) => (
                  <div key={position.investment.id} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-slate-800">{position.investment.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatBRL(position.price)} · {formatBRL(position.dayChange)}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold ${
                        position.dayChangePct >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {position.dayChangePct >= 0 ? "+" : ""}
                      {position.dayChangePct.toFixed(2)}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <SectionHeader
              title="Recomendações"
              subtitle="Sugestões a partir da sua própria carteira"
            />
            <div className="flex flex-col gap-2 px-4 pb-4">
              <Recommendation>
                {topWeight > 30 && topPosition
                  ? `A posição ${topPosition.investment.name} representa ${topWeight.toFixed(0)}% da carteira. Reduza a concentração em um único ativo.`
                  : "Boa dispersão entre ativos — nenhuma posição domina a carteira."}
              </Recommendation>
              {byClass.length < 3 ? (
                <Recommendation>
                  Você tem apenas {byClass.length} classe(s) de ativo. Dividir entre renda fixa, FIIs,
                  ações, ETFs e cripto reduz o risco total.
                </Recommendation>
              ) : (
                <Recommendation>
                  Sua carteira cobre {byClass.length} classes. O equilíbrio sugerido é de{" "}
                  {targetWeight.toFixed(0)}% por classe — veja acima quem está acima ou abaixo.
                </Recommendation>
              )}
              <Recommendation>
                Reforce as classes marcadas como &quot;abaixo do equilíbrio&quot; nos próximos aportes
                para diluir a concentração atual.
              </Recommendation>
            </div>
          </Card>

          <Card>
            <SectionHeader
              title="Rendimentos futuros"
              subtitle="Projeção com juros compostos sobre o patrimônio atual"
              action={
                <Select
                  className="w-auto"
                  value={rate}
                  onChange={(event) => setRate(event.target.value)}
                >
                  {RATE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}% a.a.
                    </option>
                  ))}
                </Select>
              }
            />
            <div className="grid grid-cols-3 gap-2 px-4 pb-4 pt-1">
              {horizons.map((years) => (
                <Stat
                  key={years}
                  label={`Em ${years} ano${years > 1 ? "s" : ""}`}
                  value={formatBRL(totalValue * Math.pow(1 + idealRate, years))}
                />
              ))}
            </div>
          </Card>
        </>
      ) : null}

      <button
        type="button"
        onClick={() => openForm()}
        className="fixed bottom-24 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 md:bottom-6 md:right-6"
        aria-label="Novo investimento"
      >
        <IconPlus width={24} height={24} />
      </button>

      {formOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingId ? "Editar investimento" : "Novo investimento"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <IconX width={16} height={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2">
              <Field label="Nome">
                <TextInput
                  placeholder="Ex: Petrobras PN"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
              <Field label="Classe">
                <Select value={assetClass} onChange={(event) => setAssetClass(event.target.value)}>
                  {ASSET_CLASSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Instituição" hint="Banco ou corretora">
                <TextInput
                  list="investment-institutions"
                  placeholder="XP, Rico, Binance..."
                  value={institution}
                  onChange={(event) => setInstitution(event.target.value)}
                />
                <datalist id="investment-institutions">
                  {INSTITUTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </Field>
              <Field label="Código" hint="Código do Yahoo Finance">
                <TextInput
                  list="investment-symbols"
                  placeholder="PETR4.SA, BTC-USD..."
                  value={symbol}
                  onChange={(event) => handleSymbolChange(event.target.value)}
                />
                <datalist id="investment-symbols">
                  {TICKER_SUGGESTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </Field>
              <Field label="Quantidade" hint="Cotas / unidades">
                <TextInput
                  inputMode="decimal"
                  placeholder="0"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </Field>
              <Field label="Preço médio" hint="Custo por cota (opcional)">
                <TextInput
                  inputMode="decimal"
                  placeholder="0,00"
                  value={avgPrice}
                  onChange={(event) => setAvgPrice(event.target.value)}
                />
              </Field>
              <Field label="Valor atual" hint="Renda fixa / sem cotação">
                <TextInput
                  inputMode="decimal"
                  placeholder="0,00"
                  value={currentPrice}
                  onChange={(event) => setCurrentPrice(event.target.value)}
                />
              </Field>
              <Field label="Moeda da cotação">
                <Select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                  {QUOTE_CURRENCIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="col-span-2 flex items-end">
                <Button type="submit" disabled={saving} className="w-full">
                  {saving ? "Salvando..." : editingId ? "Salvar" : "Adicionar"}
                </Button>
              </div>
            </form>

            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Só o nome e a quantidade são obrigatórios. Deixe o preço médio em branco se não souber
              (a rentabilidade fica pendente). Para renda fixa sem código, informe o valor atual
              manualmente. Cripto cotada em dólar é convertida pelo câmbio do dia.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 8 }).format(Number(value) || 0);
}

function InsightRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="min-w-0 truncate text-right text-sm font-medium text-slate-900">{value}</span>
    </div>
  );
}

function Recommendation({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
      <span className="mt-0.5 text-slate-400">
        <IconTrendingUp width={15} height={15} />
      </span>
      <p className="text-xs leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}

function BreakdownChart({
  data,
  total,
}: {
  data: Array<{ name: string; value: number; color: string }>;
  total: number;
}) {
  return (
    <div className="h-[190px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={48}
            outerRadius={78}
            paddingAngle={2}
            stroke="none"
          >
            {data.map((item) => (
              <Cell key={item.name} fill={item.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => formatBRL(Number(value))}
            contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
          />
        </PieChart>
      </ResponsiveContainer>
      <p className="mt-1 text-center text-[11px] text-slate-400">{formatBRL(total)} no total</p>
    </div>
  );
}
