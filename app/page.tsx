import TradeChecker from "@/components/TradeChecker";
import { getDailyCloses, getSolPrice } from "@/lib/market/jupiter";
import { getFundingRate } from "@/lib/market/funding";
import { getPockets } from "@/lib/market/positions";
import type { MarketSnapshot } from "@/lib/market/types";

export const revalidate = 20;

type Prefill = {
  side?: "long" | "short";
  notional?: number;
  leverage?: number;
  hours?: number;
  fromLink: boolean;
};

function readPrefill(q: Record<string, string | string[] | undefined>): Prefill {
  const pick = (k: string) => {
    const v = q[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const sideRaw = pick("side");
  const side = sideRaw === "short" ? "short" : sideRaw === "long" ? "long" : undefined;
  const leverage = Number(pick("leverage"));
  const notionalParam = Number(pick("notional"));
  const collateral = Number(pick("collateral"));
  const hours = Number(pick("hours"));

  const out: Prefill = { side, fromLink: false };
  if (leverage >= 1 && leverage <= 250) out.leverage = Math.round(leverage * 10) / 10;
  if (notionalParam > 0) out.notional = notionalParam;
  else if (collateral > 0 && leverage >= 1) out.notional = collateral * leverage;
  if (hours > 0) out.hours = hours;
  out.fromLink = Boolean(out.notional && out.leverage);
  return out;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const prefill = readPrefill(await searchParams);
  let snapshot: MarketSnapshot | null = null;
  let error: string | null = null;

  try {
    const [price, closes, funding, pockets] = await Promise.all([
      getSolPrice(),
      getDailyCloses(90),
      getFundingRate(),
      getPockets().catch(() => null),
    ]);
    snapshot = {
      market: "SOL-PERP",
      venue: "Jupiter",
      price: price.price,
      priceFetchedAt: price.fetchedAt,
      priceSource: price.source,
      closes,
      funding,
      // Price v3 liquidity, not pool-info's "available liquidity": that number is
      // a configured per-market cap (10M SOL, 20M BTC and ETH, both sides), not
      // a measure of what absorbing an order actually costs.
      depthUsd: price.liquidityUsd ?? 25_000_000,
      depthSample: price.liquidityUsd === null,
      pockets,
    };
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <main className="wrap">
      <header className="topbar">
        <div className="brand">
          <span className="dot" />
          PreTrade
        </div>
        <div className="tag">maths, not advice</div>
      </header>

      {snapshot ? (
        <TradeChecker initial={snapshot} prefill={prefill} />
      ) : (
        <section className="card pad">
          <h2>Market data unavailable</h2>
          <p className="say">Could not reach the price feed right now: {error}.</p>
        </section>
      )}

      <footer className="foot">
        <span>
          Every figure is fetched and timestamped. The explanation is generated from those figures, never from memory.
        </span>
        <span>No wallet. No orders. Not investment advice.</span>
      </footer>
    </main>
  );
}
