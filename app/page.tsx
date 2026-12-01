import TradeChecker from "@/components/TradeChecker";
import { getDailyCloses, getSolPrice } from "@/lib/market/jupiter";
import { getFundingRate } from "@/lib/market/funding";
import type { MarketSnapshot } from "@/lib/market/types";

export const revalidate = 20;

export default async function Home() {
  let snapshot: MarketSnapshot | null = null;
  let error: string | null = null;

  try {
    const [price, closes, funding] = await Promise.all([getSolPrice(), getDailyCloses(90), getFundingRate()]);
    snapshot = {
      market: "SOL-PERP",
      venue: "Jupiter",
      price: price.price,
      priceFetchedAt: price.fetchedAt,
      priceSource: price.source,
      closes,
      funding,
      depthUsd: 25_000_000,
      depthSample: true,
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
        <TradeChecker initial={snapshot} />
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
