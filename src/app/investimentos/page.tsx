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
  createMovement,
  deleteInvestment,
  deleteMovement,
  listInvestments,
  listMovements,
  listSnapshots,
  updateInvestment,
  updateMovement,
  upsertSnapshot,
  type InvestmentInput,
  type MovementInput,
} from "@/lib/api";
import { USD_SYMBOL, fetchQuotes, type Quote } from "@/lib/quotes";
import {
  ASSET_CLASSES,
  INSTITUTIONS,
  MOVEMENT_AREAS,
  MOVEMENT_KINDS,
  QUOTE_CURRENCIES,
  TICKER_SUGGESTIONS,
  type Investment,
  type InvestmentSnapshot,
  type Movement,
} from "@/lib/types";
import { formatBRL, formatCompact, formatDateShort, todayISO, weekdayLabel } from "@/lib/format";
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
  IconChevronRight,
  IconList,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconTrendingUp,
  IconX,
} from "@/components/icons";

type ViewMode = "carteira" | "analise" | "movimentos";

interface MovementFocus {
  name: string;
  symbol: string | null;
}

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
  { id: "movimentos", label: "Extrato", icon: IconBriefcase },
];

const MOVEMENT_TONES: Record<string, string> = {
  Aporte: "bg-emerald-50 text-emerald-600",
  Entrada: "bg-emerald-50 text-emerald-600",
  Compra: "bg-sky-50 text-sky-600",
  Transferência: "bg-indigo-50 text-indigo-600",
  Resgate: "bg-amber-50 text-amber-600",
  Venda: "bg-rose-50 text-rose-600",
  Saída: "bg-rose-50 text-rose-600",
};

const RATE_OPTIONS = ["4", "6", "8", "10", "12"];

const PROFIT_FILTERS: Array<{ id: "all" | "gain" | "loss"; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "gain", label: "Em alta" },
  { id: "loss", label: "Em baixa" },
];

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

interface Mover {
  name: string;
  price: number;
  dayChange: number;
  dayChangePct: number;
}

interface Holding {
  key: string;
  name: string;
  symbol: string | null;
  assetClass: string;
  positions: Position[];
  quantity: number;
  value: number;
  cost: number;
  costKnown: boolean;
  profit: number | null;
  profitPct: number | null;
  dayChange: number;
  hasQuote: boolean;
}

function buildHoldings(positions: Position[]): Holding[] {
  const map = new Map<string, Holding>();

  positions.forEach((position) => {
    const item = position.investment;
    const key = item.symbol
      ? item.symbol.toUpperCase()
      : `${item.asset_class}::${item.name}`.toLowerCase();
    const existing = map.get(key);

    if (existing) {
      existing.positions.push(position);
      existing.quantity += Number(item.quantity) || 0;
      existing.value += position.value;
      existing.dayChange += position.dayChange;
      existing.hasQuote = existing.hasQuote || position.hasQuote;

      if (position.costKnown) {
        existing.cost += position.cost;
        existing.costKnown = true;
        existing.profit = (existing.profit ?? 0) + (position.profit ?? 0);
      }

      return;
    }

    map.set(key, {
      key,
      name: item.name,
      symbol: item.symbol || null,
      assetClass: item.asset_class,
      positions: [position],
      quantity: Number(item.quantity) || 0,
      value: position.value,
      cost: position.costKnown ? position.cost : 0,
      costKnown: position.costKnown,
      profit: position.costKnown ? position.profit : null,
      profitPct: null,
      dayChange: position.dayChange,
      hasQuote: position.hasQuote,
    });
  });

  return [...map.values()]
    .map((holding) => ({
      ...holding,
      positions: [...holding.positions].sort((a, b) => b.value - a.value),
      profitPct:
        holding.costKnown && holding.cost > 0
          ? ((holding.profit ?? 0) / holding.cost) * 100
          : null,
    }))
    .sort((a, b) => b.value - a.value);
}

function buildMovers(positions: Position[]): Mover[] {
  const map = new Map<string, Mover>();

  positions.forEach((position) => {
    const key = position.investment.symbol || position.investment.name;
    const existing = map.get(key);

    if (existing) {
      existing.dayChange += position.dayChange;
      return;
    }

    map.set(key, {
      name: position.investment.name,
      price: position.price,
      dayChange: position.dayChange,
      dayChangePct: position.dayChangePct,
    });
  });

  return [...map.values()]
    .sort((a, b) => Math.abs(b.dayChangePct) - Math.abs(a.dayChangePct))
    .slice(0, 5);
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
  const [movementFilter, setMovementFilter] = useState<MovementFocus | null>(null);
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
  const [search, setSearch] = useState("");
  const [institutionFilter, setInstitutionFilter] = useState<string | null>(null);
  const [profitFilter, setProfitFilter] = useState<"all" | "gain" | "loss">("all");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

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

  const hasUsdAssets = positions.some((item) => item.investment.quote_currency === "USD");
  const usdRate = quotes[USD_SYMBOL]?.price ?? 0;
  const quotesReady =
    (!hasUsdAssets || usdRate > 0) &&
    positions.filter((item) => item.investment.symbol).every((item) => item.hasQuote);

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

  const institutionOptions = useMemo(() => {
    const set = new Set<string>();
    positions.forEach((position) => {
      set.add(position.investment.institution || "Sem instituição");
    });
    return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [positions]);

  const filteredPositions = useMemo(() => {
    const term = search.trim().toLowerCase();
    return positions.filter((position) => {
      const item = position.investment;
      if (classFilter && item.asset_class !== classFilter) return false;
      if (institutionFilter && (item.institution || "Sem instituição") !== institutionFilter) {
        return false;
      }
      if (profitFilter === "gain" && !(position.profitPct !== null && position.profitPct > 0)) {
        return false;
      }
      if (profitFilter === "loss" && !(position.profitPct !== null && position.profitPct < 0)) {
        return false;
      }
      if (term) {
        const haystack = `${item.name} ${item.symbol} ${item.institution ?? ""}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [positions, search, classFilter, institutionFilter, profitFilter]);

  const holdings = useMemo(() => buildHoldings(positions), [positions]);

  const filteredHoldings = useMemo(
    () => buildHoldings(filteredPositions),
    [filteredPositions],
  );

  const filteredGroups = useMemo(() => {
    const map = new Map<string, Holding[]>();
    filteredHoldings.forEach((holding) => {
      const list = map.get(holding.assetClass) ?? [];
      list.push(holding);
      map.set(holding.assetClass, list);
    });
    return [...map.entries()]
      .map(([className, items]) => ({
        name: className,
        items,
        value: items.reduce((sum, item) => sum + item.value, 0),
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredHoldings]);

  const hasActiveFilter =
    Boolean(classFilter) ||
    Boolean(institutionFilter) ||
    profitFilter !== "all" ||
    search.trim().length > 0;

  const allCollapsed =
    filteredGroups.length > 0 && filteredGroups.every((group) => collapsed[group.name]);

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
  const worstCandidate = [...ratedPositions].sort((a, b) => a.profitPct - b.profitPct)[0] ?? null;
  const worst =
    best && worstCandidate && best.investment.id !== worstCandidate.investment.id
      ? worstCandidate
      : null;
  const movers = buildMovers(quotedPositions);

  const targetWeight = byClass.length > 0 ? 100 / byClass.length : 0;

  const metrics = useMemo(() => {
    const share = (classes: string[]) =>
      positions
        .filter((item) => classes.includes(item.investment.asset_class))
        .reduce((sum, item) => sum + item.value, 0);

    const fixed = share(["Renda Fixa", "Tesouro Direto", "Previdência"]);
    const variable = share(["Ação", "FII", "ETF", "Fundo"]);
    const crypto = share(["Cripto"]);
    const pct = (value: number) => (totalValue > 0 ? (value / totalValue) * 100 : 0);

    const sorted = [...positions].sort((a, b) => b.value - a.value);
    const top3 = sorted.slice(0, 3).reduce((sum, item) => sum + item.value, 0);
    const hhi = positions.reduce((sum, item) => sum + Math.pow(pct(item.value), 2), 0);

    const exposure = new Map<string, number>();
    positions.forEach((item) => {
      const key = item.investment.institution || "Sem instituição";
      exposure.set(key, (exposure.get(key) ?? 0) + item.value);
    });
    const topInstitution = [...exposure.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

    let score = 0;
    score += Math.min(byClass.length, 5) * 12;
    score += hhi < 1500 ? 25 : hhi < 2500 ? 15 : 5;
    score += pct(fixed) > 0 && pct(variable) > 0 ? 25 : 0;
    score += exposure.size >= 2 ? 15 : 0;

    return {
      fixedPct: pct(fixed),
      variablePct: pct(variable),
      cryptoPct: pct(crypto),
      top3Pct: pct(top3),
      hhi: Math.round(hhi),
      avgTicket: positions.length > 0 ? totalValue / positions.length : 0,
      institutionsCount: exposure.size,
      topInstitution,
      gainers: ratedPositions.filter((item) => item.profitPct > 0).length,
      losers: ratedPositions.filter((item) => item.profitPct < 0).length,
      dayUp: quotedPositions.filter((item) => item.dayChangePct > 0).length,
      dayDown: quotedPositions.filter((item) => item.dayChangePct < 0).length,
      diversificationScore: Math.min(100, Math.round(score)),
    };
  }, [positions, totalValue, byClass.length, ratedPositions, quotedPositions]);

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

  function openMovementHistory(holding: Holding) {
    setMovementFilter({ name: holding.name, symbol: holding.symbol });
    setView("movimentos");
  }

  function toggleCollapseAll() {
    const next = !allCollapsed;
    const map: Record<string, boolean> = {};
    filteredGroups.forEach((group) => {
      map[group.name] = next;
    });
    setCollapsed(map);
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
            {holdings.length} ativos
            {updatedLabel ? ` · cotações ${updatedLabel}` : ""}
            {quotesLoading ? " · atualizando..." : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            <IconTrendingUp width={15} height={15} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
          >
            <IconPlus width={15} height={15} />
            Novo
          </button>
        </div>
      </div>

      {view !== "movimentos" ? (
        <>
          <Card className="grid grid-cols-2 gap-2 p-3">
            <Stat label="Patrimônio" value={formatBRL(totalValue)} />
            <Stat label="Diversificação" value={`${metrics.diversificationScore}/100`} />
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
              {unknownCostCount} ativo(s) sem preço médio — a rentabilidade considera só os ativos
              com custo informado. Edite o ativo para preencher.
            </p>
          ) : null}
        </>
      ) : null}

      <div className="flex rounded-xl border border-slate-200 bg-white p-1">
        {VIEWS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMovementFilter(null);
                setView(item.id);
              }}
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

      {view !== "movimentos" && positions.length === 0 ? (
        <Card>
          <EmptyState message="Nenhum investimento cadastrado. Toque em + para começar." />
        </Card>
      ) : null}

      {view === "movimentos" ? <MovementsTab focus={movementFilter} /> : null}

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

          <Card className="flex flex-col gap-2.5 p-3">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                <IconSearch width={15} height={15} />
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por ativo, código ou instituição"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PROFIT_FILTERS.map((option) => {
                const active = profitFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setProfitFilter(option.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setClassFilter(null);
                    setInstitutionFilter(null);
                    setProfitFilter("all");
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-50"
                >
                  <IconX width={13} height={13} />
                  Limpar
                </button>
              ) : null}
            </div>

            {classOptions.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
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

            {institutionOptions.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {institutionOptions.map((institutionName) => {
                  const active = institutionFilter === institutionName;
                  return (
                    <button
                      key={institutionName}
                      type="button"
                      onClick={() => setInstitutionFilter(active ? null : institutionName)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {institutionName}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {filteredGroups.length > 1 ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={toggleCollapseAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  <span
                    className={`text-slate-400 transition-transform ${
                      allCollapsed ? "" : "rotate-90"
                    }`}
                  >
                    <IconChevronRight width={14} height={14} />
                  </span>
                  {allCollapsed ? "Expandir tudo" : "Recolher tudo"}
                </button>
              </div>
            ) : null}
          </Card>

          {filteredGroups.length === 0 ? (
            <Card>
              <EmptyState message="Nenhum ativo encontrado com os filtros atuais." />
            </Card>
          ) : null}

          {filteredGroups.map((group) => {
            const weight = totalValue > 0 ? (group.value / totalValue) * 100 : 0;
            const isCollapsed = collapsed[group.name] ?? false;
            return (
              <Card key={group.name}>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [group.name]: !isCollapsed }))
                  }
                  className="flex w-full items-center gap-1.5 text-left"
                >
                  <span
                    className={`mt-0.5 shrink-0 text-slate-400 transition-transform ${
                      isCollapsed ? "" : "rotate-90"
                    }`}
                  >
                    <IconChevronRight width={16} height={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <SectionHeader
                      title={group.name}
                      subtitle={`${group.items.length} ativos · ${weight.toFixed(0)}% da carteira`}
                      action={
                        <div className="text-right">
                          <p className="text-[11px] uppercase tracking-wide text-slate-400">Valor</p>
                          <p className="text-sm font-semibold text-slate-900">
                            {formatBRL(group.value)}
                          </p>
                        </div>
                      }
                    />
                  </span>
                </button>
                {isCollapsed ? null : (
                  <div className="flex flex-col divide-y divide-slate-100 px-4 pb-3">
                  {group.items.map((holding) => {
                    const pct = holding.profitPct;
                    const tone =
                      pct === null
                        ? "text-slate-400"
                        : pct >= 0
                          ? "text-emerald-600"
                          : "text-rose-600";
                    const single = holding.positions.length === 1;
                    const solePosition = holding.positions[0];
                    return (
                      <div key={holding.key} className="py-2.5">
                        <div className="flex items-center gap-3">
                          <span
                            className="h-9 w-1.5 rounded-full"
                            style={{
                              backgroundColor: CLASS_COLORS[holding.assetClass] ?? FALLBACK_COLOR,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-800">
                              {holding.name}
                              {holding.symbol ? (
                                <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                                  {holding.symbol}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {single ? (
                                <>
                                  {formatNumber(solePosition.investment.quantity)} ×{" "}
                                  {Number(solePosition.investment.avg_price)
                                    ? formatBRL(Number(solePosition.investment.avg_price))
                                    : "—"}
                                  {solePosition.investment.institution
                                    ? ` · ${solePosition.investment.institution}`
                                    : ""}
                                  {holding.symbol && !holding.hasQuote ? " · sem cotação" : ""}
                                </>
                              ) : (
                                <>
                                  {formatNumber(holding.quantity)} cotas ·{" "}
                                  {holding.positions.length} corretoras
                                </>
                              )}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-slate-900">
                              {formatBRL(holding.value)}
                            </p>
                            <p className={`text-[11px] font-medium ${tone}`}>
                              {pct === null
                                ? "custo não informado"
                                : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openMovementHistory(holding)}
                            title="Ver histórico de movimentações"
                            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600"
                          >
                            <IconList width={15} height={15} />
                          </button>
                          {single ? (
                            <div className="flex flex-col">
                              <button
                                type="button"
                                onClick={() => openForm(solePosition.investment)}
                                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600"
                              >
                                <IconPencil width={15} height={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(solePosition.investment.id)}
                                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                              >
                                <IconTrash width={15} height={15} />
                              </button>
                            </div>
                          ) : null}
                        </div>
                        {single ? null : (
                          <div className="mt-2 flex flex-col gap-1.5 pl-4">
                            {holding.positions.map((position) => (
                              <div
                                key={position.investment.id}
                                className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2"
                              >
                                <span className="min-w-0 flex-1 truncate text-xs text-slate-600">
                                  {position.investment.institution || "Sem instituição"}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {formatNumber(position.investment.quantity)} cotas
                                </span>
                                <span className="w-24 text-right text-xs font-semibold text-slate-900">
                                  {formatBRL(position.value)}
                                </span>
                                <div className="flex">
                                  <button
                                    type="button"
                                    onClick={() => openForm(position.investment)}
                                    className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white hover:text-slate-600"
                                  >
                                    <IconPencil width={14} height={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(position.investment.id)}
                                    className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                                  >
                                    <IconTrash width={14} height={14} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                )}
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
              <InsightRow
                label="Score de diversificação"
                value={`${metrics.diversificationScore}/100${
                  metrics.diversificationScore >= 70
                    ? " · bem diversificado"
                    : metrics.diversificationScore >= 45
                      ? " · razoável"
                      : " · concentrado"
                }`}
              />
              <InsightRow
                label="Renda fixa vs variável"
                value={`${metrics.fixedPct.toFixed(0)}% / ${metrics.variablePct.toFixed(0)}%`}
              />
              <InsightRow
                label="No lucro / prejuízo / sem custo"
                value={`${metrics.gainers} / ${metrics.losers} / ${unknownCostCount}`}
              />
              <InsightRow
                label="Ticket médio por ativo"
                value={formatBRL(metrics.avgTicket)}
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
                movers.map((mover) => (
                  <div key={mover.name} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-slate-800">{mover.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatBRL(mover.price)} · {formatBRL(mover.dayChange)}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold ${
                        mover.dayChangePct >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {mover.dayChangePct >= 0 ? "+" : ""}
                      {mover.dayChangePct.toFixed(2)}%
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
              {metrics.top3Pct > 60 ? (
                <Recommendation>
                  Suas 3 maiores posições somam {metrics.top3Pct.toFixed(0)}% da carteira. Tente
                  reduzir para menos de 50% para diminuir a dependência de poucos ativos.
                </Recommendation>
              ) : null}
              {metrics.topInstitution && metrics.institutionsCount > 1 ? (
                (metrics.topInstitution[1] / (totalValue || 1)) * 100 > 60 ? (
                  <Recommendation>
                    {metrics.topInstitution[0]} concentra{" "}
                    {((metrics.topInstitution[1] / (totalValue || 1)) * 100).toFixed(0)}% do seu
                    patrimônio. Dividir entre instituições reduz o risco de contraparte.
                  </Recommendation>
                ) : null
              ) : null}
              {metrics.cryptoPct > 15 ? (
                <Recommendation>
                  Cripto representa {metrics.cryptoPct.toFixed(0)}% da carteira. É uma classe de alta
                  volatilidade — muitos investidores mantêm entre 1% e 10%.
                </Recommendation>
              ) : null}
              {metrics.fixedPct < 20 ? (
                <Recommendation>
                  Sua renda fixa está em {metrics.fixedPct.toFixed(0)}%. Uma parcela em renda fixa
                  ajuda a equilibrar a volatilidade da parte variável da carteira.
                </Recommendation>
              ) : null}
              {metrics.dayDown > metrics.dayUp && metrics.dayDown > 0 ? (
                <Recommendation>
                  Hoje {metrics.dayDown} ativo(s) caem contra {metrics.dayUp} em alta. Quedas de curto
                  prazo costumam ser ruído — revise apenas se o fundamento mudou.
                </Recommendation>
              ) : null}
              {metrics.losers > metrics.gainers && metrics.losers > 0 ? (
                <Recommendation>
                  {metrics.losers} ativo(s) estão abaixo do preço médio. Avalie se é um bom ponto de
                  entrada ou se a tese mudou antes de decidir.
                </Recommendation>
              ) : null}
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

      {view !== "movimentos" ? (
        <button
          type="button"
          onClick={() => openForm()}
          className="fixed bottom-24 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 md:bottom-6 md:right-6"
          aria-label="Novo investimento"
        >
          <IconPlus width={24} height={24} />
        </button>
      ) : null}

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

function movementDetail(movement: Movement): string {
  const parts: string[] = [movement.area];

  if (movement.institution && movement.target_institution) {
    parts.push(`${movement.institution} → ${movement.target_institution}`);
  } else if (movement.institution) {
    parts.push(movement.institution);
  }

  if (movement.note) {
    parts.push(movement.note);
  }

  return parts.join(" · ");
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
        active
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

function normalizeAssetKey(value: string): string {
  return value.trim().toUpperCase().replace(/\.SA$/, "");
}

interface AssetFilter {
  label: string;
  keys: string[];
}

function buildAssetFilter(name: string, symbol: string | null): AssetFilter {
  const keys = [normalizeAssetKey(name)];

  if (symbol) {
    keys.push(normalizeAssetKey(symbol));
  }

  return { label: name || symbol || "Ativo", keys: keys.filter(Boolean) };
}

function MovementsTab({ focus }: { focus?: MovementFocus | null }) {
  const { data, loading, error, reload } = useLoader<Movement[]>(listMovements, []);
  const movements = data ?? [];

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [occurredOn, setOccurredOn] = useState(todayISO());
  const [kind, setKind] = useState<string>(MOVEMENT_KINDS[0]);
  const [area, setArea] = useState<string>(MOVEMENT_AREAS[0]);
  const [assetName, setAssetName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [institution, setInstitution] = useState("");
  const [targetInstitution, setTargetInstitution] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const [kindFilter, setKindFilter] = useState<string | null>(null);
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetFilter | null>(() =>
    focus ? buildAssetFilter(focus.name, focus.symbol) : null,
  );

  function resetForm() {
    setEditingId(null);
    setOccurredOn(todayISO());
    setKind(MOVEMENT_KINDS[0]);
    setArea(MOVEMENT_AREAS[0]);
    setAssetName("");
    setSymbol("");
    setInstitution("");
    setTargetInstitution("");
    setQuantity("");
    setUnitPrice("");
    setAmount("");
    setNote("");
  }

  function openForm(movement?: Movement) {
    if (movement) {
      setEditingId(movement.id);
      setOccurredOn(movement.occurred_on);
      setKind(movement.kind);
      setArea(movement.area);
      setAssetName(movement.asset_name);
      setSymbol(movement.symbol);
      setInstitution(movement.institution ?? "");
      setTargetInstitution(movement.target_institution ?? "");
      setQuantity(movement.quantity ? String(movement.quantity) : "");
      setUnitPrice(movement.unit_price ? String(movement.unit_price) : "");
      setAmount(movement.amount ? String(movement.amount) : "");
      setNote(movement.note ?? "");
    } else {
      resetForm();
    }

    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const parsedQuantity = parseNumber(quantity);
    const parsedUnitPrice = parseNumber(unitPrice);
    let parsedAmount = parseNumber(amount);

    if (!parsedAmount && parsedQuantity > 0 && parsedUnitPrice > 0) {
      parsedAmount = parsedQuantity * parsedUnitPrice;
    }

    const input: MovementInput = {
      occurred_on: occurredOn,
      kind,
      area,
      asset_name: assetName.trim(),
      symbol: symbol.trim(),
      institution: institution.trim() || null,
      target_institution: kind === "Transferência" ? targetInstitution.trim() || null : null,
      quantity: parsedQuantity,
      unit_price: parsedUnitPrice,
      amount: parsedAmount,
      note: note.trim() || null,
    };

    setSaving(true);

    try {
      if (editingId) {
        await updateMovement(editingId, input);
      } else {
        await createMovement(input);
      }

      setOpen(false);
      resetForm();
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteMovement(id);
    await reload();
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return movements.filter((movement) => {
      if (assetFilter) {
        const keys = [
          normalizeAssetKey(movement.asset_name),
          normalizeAssetKey(movement.symbol),
        ].filter(Boolean);

        if (!keys.some((key) => assetFilter.keys.includes(key))) {
          return false;
        }
      }

      if (kindFilter && movement.kind !== kindFilter) {
        return false;
      }

      if (areaFilter && movement.area !== areaFilter) {
        return false;
      }

      if (term) {
        const haystack =
          `${movement.asset_name} ${movement.symbol} ${movement.institution ?? ""} ${movement.target_institution ?? ""} ${movement.note ?? ""}`.toLowerCase();

        if (!haystack.includes(term)) {
          return false;
        }
      }

      return true;
    });
  }, [movements, kindFilter, areaFilter, search, assetFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, Movement[]>();

    filtered.forEach((movement) => {
      const list = map.get(movement.occurred_on) ?? [];
      list.push(movement);
      map.set(movement.occurred_on, list);
    });

    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const totalAmount = filtered.reduce((sum, movement) => sum + movement.amount, 0);

  if (loading && !data) {
    return (
      <Card>
        <EmptyState message="Carregando movimentações..." />
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <EmptyState message={error} />
      </Card>
    );
  }

  return (
    <>
      <Card className="flex flex-col gap-2.5 p-3">
        {assetFilter ? (
          <div className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-white">
            <IconList width={15} height={15} />
            <span className="min-w-0 flex-1 truncate text-xs">
              Histórico de <strong className="font-semibold">{assetFilter.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => setAssetFilter(null)}
              className="rounded-lg p-0.5 text-white/70 transition hover:text-white"
            >
              <IconX width={14} height={14} />
            </button>
          </div>
        ) : null}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-2">
          <span className="text-slate-300">
            <IconSearch width={16} height={16} />
          </span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por ativo, corretora ou observação"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="rounded-lg p-0.5 text-slate-300 hover:text-slate-500"
            >
              <IconX width={14} height={14} />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <FilterChip active={kindFilter === null} onClick={() => setKindFilter(null)}>
            Todos
          </FilterChip>
          {MOVEMENT_KINDS.map((item) => (
            <FilterChip key={item} active={kindFilter === item} onClick={() => setKindFilter(item)}>
              {item}
            </FilterChip>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <FilterChip active={areaFilter === null} onClick={() => setAreaFilter(null)}>
            Todas as áreas
          </FilterChip>
          {MOVEMENT_AREAS.map((item) => (
            <FilterChip key={item} active={areaFilter === item} onClick={() => setAreaFilter(item)}>
              {item}
            </FilterChip>
          ))}
        </div>
      </Card>

      <Card className="grid grid-cols-2 gap-2 p-3">
        <Stat label="Movimentações" value={String(filtered.length)} />
        <Stat label="Total movimentado" value={formatBRL(totalAmount)} />
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            message={
              assetFilter
                ? `Nenhuma movimentação registrada para ${assetFilter.label}.`
                : "Nenhuma movimentação registrada. Toque em + para lançar."
            }
          />
        </Card>
      ) : null}

      {grouped.map(([date, items]) => {
        const dayTotal = items.reduce((sum, movement) => sum + movement.amount, 0);

        return (
          <Card key={date}>
            <SectionHeader
              title={weekdayLabel(date)}
              subtitle={formatDateShort(date)}
              action={
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Total</p>
                  <p className="text-sm font-semibold text-slate-900">{formatBRL(dayTotal)}</p>
                </div>
              }
            />
            <div className="flex flex-col divide-y divide-slate-100 px-4 pb-3">
              {items.map((movement) => (
                <div key={movement.id} className="flex items-center gap-3 py-2.5">
                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                      MOVEMENT_TONES[movement.kind] ?? "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {movement.kind}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {movement.asset_name || movement.area}
                      {movement.symbol ? (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                          {movement.symbol}
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">{movementDetail(movement)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">
                      {formatBRL(movement.amount)}
                    </p>
                    {movement.quantity > 0 ? (
                      <p className="text-[11px] text-slate-400">
                        {formatNumber(movement.quantity)} × {formatBRL(movement.unit_price)}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => openForm(movement)}
                      className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600"
                    >
                      <IconPencil width={15} height={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(movement.id)}
                      className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                    >
                      <IconTrash width={15} height={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        );
      })}

      <button
        type="button"
        onClick={() => openForm()}
        className="fixed bottom-24 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 md:bottom-6 md:right-6"
        aria-label="Nova movimentação"
      >
        <IconPlus width={24} height={24} />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingId ? "Editar movimentação" : "Nova movimentação"}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <IconX width={16} height={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2">
              <Field label="Data">
                <TextInput
                  type="date"
                  value={occurredOn}
                  onChange={(event) => setOccurredOn(event.target.value)}
                />
              </Field>
              <Field label="Tipo">
                <Select value={kind} onChange={(event) => setKind(event.target.value)}>
                  {MOVEMENT_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Área">
                <Select value={area} onChange={(event) => setArea(event.target.value)}>
                  {MOVEMENT_AREAS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Código" hint="Opcional">
                <TextInput
                  list="movement-symbols"
                  placeholder="MXRF11.SA"
                  value={symbol}
                  onChange={(event) => setSymbol(event.target.value)}
                />
              </Field>
              <Field label="Ativo" hint="Opcional">
                <TextInput
                  placeholder="Ex: MXRF11"
                  value={assetName}
                  onChange={(event) => setAssetName(event.target.value)}
                />
              </Field>
              <Field label="Instituição" hint="Origem">
                <TextInput
                  list="movement-institutions"
                  placeholder="XP, Itaú, Binance..."
                  value={institution}
                  onChange={(event) => setInstitution(event.target.value)}
                />
              </Field>
              {kind === "Transferência" ? (
                <Field label="Destino" hint="Corretora de destino">
                  <TextInput
                    list="movement-institutions"
                    placeholder="XP, Itaú, Binance..."
                    value={targetInstitution}
                    onChange={(event) => setTargetInstitution(event.target.value)}
                  />
                </Field>
              ) : null}
              <Field label="Quantidade" hint="Opcional">
                <TextInput
                  inputMode="decimal"
                  placeholder="0"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </Field>
              <Field label="Preço unitário" hint="Opcional">
                <TextInput
                  inputMode="decimal"
                  placeholder="0,00"
                  value={unitPrice}
                  onChange={(event) => setUnitPrice(event.target.value)}
                />
              </Field>
              <Field label="Valor" hint="Vazio = Quantidade × Preço">
                <TextInput
                  inputMode="decimal"
                  placeholder="0,00"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </Field>
              <Field label="Observação" hint="Opcional">
                <TextInput
                  placeholder="Anotação"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </Field>
              <datalist id="movement-symbols">
                {TICKER_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              <datalist id="movement-institutions">
                {INSTITUTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              <div className="col-span-2 flex items-end">
                <Button type="submit" disabled={saving} className="w-full">
                  {saving ? "Salvando..." : editingId ? "Salvar" : "Adicionar"}
                </Button>
              </div>
            </form>

            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Registre aportes, compras, vendas e transferências do dia a dia. Ativo e quantidade são
              opcionais — para movimentações de dinheiro, informe apenas o valor.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
