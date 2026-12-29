import { USD_SYMBOL, type Quote } from "./quotes";
import type { Investment } from "./types";

export interface Position {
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

export function buildPositions(
  investments: Investment[],
  quotes: Record<string, Quote>,
): Position[] {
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
