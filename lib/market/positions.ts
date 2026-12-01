import type { Side } from "@/lib/engine/types";

const API = "https://perps-api.jup.ag/v1";
export const SOL_MINT = "So11111111111111111111111111111111111111112";

export type PocketBucket = { price: number; size: number; side: Side };

export type Pockets = {
  buckets: PocketBucket[];
  /** wallets we could read positions for */
  accounts: number;
  /** open SOL positions found across those wallets */
  positions: number;
  /** total notional of those positions */
  notionalUsd: number;
  fetchedAt: number;
  source: string;
};

type Position = {
  marketMint: string;
  side: Side;
  sizeUsdDelta: string;
  liquidationPrice: string;
  entryPrice: string;
  markPrice: string;
};

const CACHE_MS = 60_000;
let cache: { at: number; value: Pockets } | null = null;

async function getJson<T>(url: string, timeoutMs = 7000): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Wallets ranked by realised PnL this week. Not every trader, but real ones. */
async function getTopTraders(mint: string, limit: number): Promise<string[]> {
  const year = new Date().getUTCFullYear();
  const json = await getJson<{ topTradersByPnl?: { owner: string }[] }>(
    `${API}/top-traders?marketMint=${mint}&year=${year}&week=current`,
  );
  return (json?.topTradersByPnl ?? []).slice(0, limit).map((t) => t.owner);
}

async function getPositions(owner: string): Promise<Position[]> {
  const json = await getJson<{ dataList?: Position[] }>(`${API}/positions?walletAddress=${owner}`, 6000);
  return json?.dataList ?? [];
}

async function inChunks<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    const batch = await Promise.all(items.slice(i, i + size).map(fn));
    out.push(...batch);
  }
  return out;
}

/**
 * Liquidation pockets built from real open positions, read wallet by wallet.
 * The venue has no bulk endpoint, so this samples the week's most active
 * accounts rather than the whole book. The UI has to say so.
 */
export async function getPockets(walletLimit = 140): Promise<Pockets | null> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;

  const owners = await getTopTraders(SOL_MINT, walletLimit);
  if (owners.length === 0) return cache?.value ?? null;

  const lists = await inChunks(owners, 10, getPositions);
  const positions = lists
    .flat()
    .filter((p) => p.marketMint === SOL_MINT && Number(p.sizeUsdDelta) > 0 && Number(p.liquidationPrice) > 0);

  if (positions.length === 0) return cache?.value ?? null;

  // Bucket by liquidation price, half a percent wide, so neighbouring
  // positions land in the same band instead of each getting a bar.
  const buckets = new Map<string, PocketBucket>();
  let notionalUsd = 0;

  for (const p of positions) {
    const liq = Number(p.liquidationPrice);
    // sizeUsdDelta and collateralUsd are micro-dollars: six decimals.
    const size = Math.abs(Number(p.sizeUsdDelta)) / 1e6;
    if (!Number.isFinite(liq) || !Number.isFinite(size) || size <= 0) continue;
    notionalUsd += Math.abs(Number(p.sizeUsdDelta)) / 1e6;

    const width = Math.max(liq * 0.005, 0.1);
    const centre = Math.round(liq / width) * width;
    const key = `${centre.toFixed(3)}-${p.side}`;
    const existing = buckets.get(key);
    if (existing) existing.size += size;
    else buckets.set(key, { price: Number(centre.toFixed(3)), size, side: p.side });
  }

  const value: Pockets = {
    buckets: [...buckets.values()].sort((a, b) => b.price - a.price),
    accounts: owners.length,
    positions: positions.length,
    notionalUsd,
    fetchedAt: Date.now(),
    source: `top ${owners.length} wallets by weekly PnL, Jupiter perps API`,
  };

  cache = { at: Date.now(), value };
  return value;
}
