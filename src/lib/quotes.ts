export interface Quote {
  symbol: string;
  price: number;
  previousClose: number;
  currency: string;
}

export interface QuotesResponse {
  quotes: Record<string, Quote>;
  updatedAt: string | null;
}

/** Símbolo do dólar usado para converter ativos cotados em USD (cripto). */
export const USD_SYMBOL = "USDBRL=X";

/**
 * Busca cotações em tempo real pelo proxy interno (/api/quotes), que por sua vez
 * consulta o Yahoo Finance. Sem chave de API.
 */
export async function fetchQuotes(symbols: string[]): Promise<QuotesResponse> {
  const unique = [...new Set(symbols.filter(Boolean))];

  if (unique.length === 0) {
    return { quotes: {}, updatedAt: null };
  }

  const response = await fetch(`/api/quotes?symbols=${encodeURIComponent(unique.join(","))}`);

  if (!response.ok) {
    throw new Error("Não foi possível buscar as cotações.");
  }

  return (await response.json()) as QuotesResponse;
}
