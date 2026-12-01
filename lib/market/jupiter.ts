const SOL_MINT = "So11111111111111111111111111111111111111112";

export interface PriceSnapshot {
  price: number;
  /** live spot liquidity for SOL across venues, in USD: our depth proxy */
  liquidityUsd: number | null;
  fetchedAt: string;
  source: string;
}

export async function getSolPrice(): Promise<PriceSnapshot> {
  const res = await fetch(`https://api.jup.ag/price/v3?ids=${SOL_MINT}`, {
    next: { revalidate: 20 },
  });
  if (!res.ok) throw new Error(`price ${res.status}`);
  const json = (await res.json()) as Record<string, { usdPrice: number; liquidity?: number }>;
  const entry = json[SOL_MINT];
  if (!entry?.usdPrice) throw new Error("no price in response");
  return {
    price: entry.usdPrice,
    liquidityUsd: entry.liquidity && entry.liquidity > 0 ? entry.liquidity : null,
    fetchedAt: new Date().toISOString(),
    source: "jupiter price v3",
  };
}

/** 90 daily closes. CoinGecko for now; swap for a Solana-native source before the demo. */
export async function getDailyCloses(days = 90): Promise<number[]> {
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/solana/market_chart?vs_currency=usd&days=${days}&interval=daily`,
    { next: { revalidate: 900 } },
  );
  if (!res.ok) throw new Error(`candles ${res.status}`);
  const json = (await res.json()) as { prices: [number, number][] };
  return json.prices.map(([, p]) => p);
}
