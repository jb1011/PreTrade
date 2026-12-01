"use client";

import { useMemo, useState } from "react";
import { assessTrade } from "@/lib/engine";
import type { Side } from "@/lib/engine/types";
import type { MarketSnapshot } from "@/lib/market/types";
import RiskPanel from "./RiskPanel";
import LiquidationPockets from "./LiquidationPockets";

type Prefill = {
  side?: Side;
  notional?: number;
  leverage?: number;
  hours?: number;
  fromLink: boolean;
};

export default function TradeChecker({ initial, prefill }: { initial: MarketSnapshot; prefill: Prefill }) {
  const [snapshot, setSnapshot] = useState(initial);
  // The extension hands over the trade it read from the venue, so both halves
  // of the product describe the same position. Parsed on the server.
  const [side, setSide] = useState<Side>(prefill.side ?? "long");
  const [notional, setNotional] = useState(Math.max(10, prefill.notional ?? 2000));
  const [leverage, setLeverage] = useState(prefill.leverage ?? 10);
  const [hours, setHours] = useState(prefill.hours ?? 72);
  const [refreshing, setRefreshing] = useState(false);

  // Funding and impact both depend on which side you are on: the pool has a
  // separate borrow rate and a separate liquidity bucket per side.
  const sideDepthUsd = snapshot.depthUsd;
  const sideFundingPerHour =
    side === "long" ? snapshot.funding.longPerHour : snapshot.funding.shortPerHour;

  const report = useMemo(
    () =>
      assessTrade(
        {
          market: snapshot.market,
          entry: snapshot.price,
          side,
          notional,
          leverage,
          holdingHours: hours,
        },
        {
          depthUsd: sideDepthUsd,
          fundingRatePerHour: sideFundingPerHour,
          dailyCloses: snapshot.closes,
          shockWindowDays: snapshot.closes.length,
        },
      ),
    [snapshot, side, notional, leverage, hours, sideDepthUsd, sideFundingPerHour],
  );

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/market", { cache: "no-store" });
      if (res.ok) setSnapshot(await res.json());
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="grid">
      <section className="card pad">
        <h2>Your trade</h2>

        <div className="field">
          <label>Market</label>
          <div className="control">
            <b>{snapshot.market}</b>
            <span>{snapshot.venue}</span>
          </div>
        </div>

        <div className="field">
          <label>Direction</label>
          <div className="seg">
            <button className={side === "long" ? "on-long" : ""} onClick={() => setSide("long")}>
              Long
            </button>
            <button className={side === "short" ? "on-short" : ""} onClick={() => setSide("short")}>
              Short
            </button>
          </div>
        </div>

        <div className="field">
          <label>Size (USD)</label>
          <input
            className="input"
            type="number"
            min={10}
            step={100}
            value={notional}
            onChange={(e) => setNotional(Math.max(10, Number(e.target.value) || 0))}
          />
        </div>

        <div className="field">
          <label>Leverage: {leverage}×</label>
          <input
            type="range"
            min={1.1}
            max={250}
            step={0.1}
            value={leverage}
            onChange={(e) => setLeverage(Number(e.target.value))}
          />
          <div className="hint">collateral ${(notional / leverage).toLocaleString("en-US", { maximumFractionDigits: 2 })}</div>
        </div>

        <div className="field">
          <label>Holding period</label>
          <div className="seg">
            {[24, 72, 168].map((h) => (
              <button key={h} className={hours === h ? "on-neutral" : ""} onClick={() => setHours(h)}>
                {h === 24 ? "1 day" : h === 72 ? "3 days" : "1 week"}
              </button>
            ))}
          </div>
        </div>

        <button className="cta" onClick={refresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "Refresh market data"}
        </button>

        {prefill.fromLink && (
          <div className="meta" style={{ color: "var(--good, #3DDC91)" }}>
            Prefilled from the trade open on Jupiter
          </div>
        )}

        <div className="meta">
          Entry {snapshot.price.toFixed(2)} · fetched {new Date(snapshot.priceFetchedAt).toUTCString().slice(17, 22)} UTC · no
          wallet connected, nothing is executed
        </div>
      </section>

      <div className="results">
        <RiskPanel report={report} snapshot={snapshot} />
        <LiquidationPockets report={report} pockets={snapshot.pockets} depthUsd={sideDepthUsd} />
      </div>
    </div>
  );
}
