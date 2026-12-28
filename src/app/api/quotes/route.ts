import { NextResponse } from "next/server";

const YAHOO_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

interface QuoteEntry {
  symbol: string;
  price: number;
  previousClose: number;
  currency: string;
}

async function fetchQuote(symbol: string): Promise<QuoteEntry | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?interval=1d&range=1d`;

    const response = await fetch(url, {
      headers: { "User-Agent": YAHOO_UA, Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const json = (await response.json()) as {
      chart?: { result?: Array<{ meta?: Record<string, unknown> }> };
    };
    const meta = json.chart?.result?.[0]?.meta;

    if (!meta) {
      return null;
    }

    const price = Number(meta.regularMarketPrice ?? 0);

    return {
      symbol: String(meta.symbol ?? symbol),
      price,
      previousClose: Number(meta.chartPreviousClose ?? meta.previousClose ?? price),
      currency: String(meta.currency ?? "BRL"),
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("symbols") ?? "";

  const symbols = [
    ...new Set(
      raw
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];

  if (symbols.length === 0) {
    return NextResponse.json({ quotes: {}, updatedAt: null });
  }

  // Sempre busca o dólar para converter ativos cotados em USD.
  const targets = [...new Set([...symbols, "USDBRL=X"])];
  const entries = await Promise.all(
    targets.map(async (symbol) => ({ symbol, entry: await fetchQuote(symbol) })),
  );

  const quotes: Record<string, QuoteEntry> = {};

  for (const { symbol, entry } of entries) {
    if (entry) {
      quotes[symbol] = entry;
    }
  }

  return NextResponse.json({ quotes, updatedAt: new Date().toISOString() });
}
