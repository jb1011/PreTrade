"use client";

import type { RiskReport } from "@/lib/engine/types";

// Sample buckets until positions are indexed from a venue that exposes them
// (Drift/Phoenix on-chain accounts). Never presented as live.
const SAMPLE = [
  { price: 75.5, size: 3.1e6, side: "short" as const },
  { price: 77.8, size: 1.7e6, side: "short" as const },
  { price: 60.9, size: 18.4e6, side: "long" as const },
  { price: 59.0, size: 8.6e6, side: "long" as const },
  { price: 57.2, size: 4.5e6, side: "long" as const },
  { price: 56.0, size: 1.9e6, side: "long" as const },
];

export default function LiquidationPockets({ report, sample }: { report: RiskReport; sample: boolean }) {
  // The axis covers the buckets and the entry price. Your own liquidation joins
  // the range only if it is close enough to keep the chart readable: at 1x it
  // sits near zero and would squash everything else into a sliver.
  const bucketPrices = SAMPLE.map((b) => b.price);
  const coreLo = Math.min(...bucketPrices, report.entry);
  const coreHi = Math.max(...bucketPrices, report.entry);
  const liqOnChart = report.liquidationPrice > coreLo * 0.85 && report.liquidationPrice < coreHi * 1.15;

  const rawLo = liqOnChart ? Math.min(coreLo, report.liquidationPrice) : coreLo;
  const rawHi = liqOnChart ? Math.max(coreHi, report.liquidationPrice) : coreHi;
  const pad = Math.max((rawHi - rawLo) * 0.12, 0.5);
  const min = Math.floor(rawLo - pad);
  const max = Math.ceil(rawHi + pad);
  const ticks = [0, 1, 2, 3, 4, 5].map((i) => Math.round(min + ((max - min) / 5) * i));
  const toTop = (p: number) => ((max - p) / (max - min)) * 100;
  const widest = Math.max(...SAMPLE.map((b) => b.size));

  // Bars sit close together in price, so their labels would overlap. Push each
  // label down far enough to clear the previous one.
  const rows = [...SAMPLE].sort((a, b) => b.price - a.price);
  const labelTop = new Map<number, number>();
  let lastLabel = -Infinity;
  for (const b of rows) {
    const y = toTop(b.price);
    const placed = Math.max(y, lastLabel + 9);
    labelTop.set(b.price, placed);
    lastLabel = placed;
  }

  // The cluster that matters is your own side: longs liquidating below you (or
  // shorts above you) are what turns a fall into a cascade.
  const sameSide = SAMPLE.filter((b) => b.side === report.side);
  const biggest = sameSide.sort((a, b) => b.size - a.size)[0];
  const clusterPrice = biggest ? biggest.price : report.entry;
  const clusterDist = ((report.entry - clusterPrice) / report.entry) * 100;
  const insideCluster = liqOnChart && Math.abs(report.liquidationPrice - clusterPrice) / report.entry < 0.015;
  const liqFromEntry = (Math.abs(report.entry - report.liquidationPrice) / report.entry) * 100;

  const first = biggest
    ? `$${(biggest.size / 1e6).toFixed(1)}M of ${biggest.side}s would be liquidated around $${clusterPrice.toFixed(
        1,
      )}, ${Math.abs(clusterDist).toFixed(1)}% ${clusterDist > 0 ? "below" : "above"} entry.`
    : "No positions of your side are near enough to matter.";

  const second = insideCluster
    ? `Your own liquidation at ${report.liquidationPrice.toFixed(
        2,
      )} sits inside that cluster, so you would be part of the cascade rather than a spectator.`
    : liqOnChart
      ? `Your own liquidation at ${report.liquidationPrice.toFixed(2)} sits ${Math.abs(
          ((report.liquidationPrice - clusterPrice) / report.entry) * 100,
        ).toFixed(1)}% away from it.`
      : `Your own liquidation at ${report.liquidationPrice.toFixed(
          2,
        )} is ${liqFromEntry.toFixed(0)}% below entry, off this chart. At that distance the clusters above are not what closes you.`;

  return (
    <div className="card pad">
      <div className="hd">
        <h2>Liquidation pockets · {report.market}</h2>
        <div className="live">
          <span className="dot" />
          {sample ? "sample data" : "live, 2s"}
        </div>
      </div>
      <p className="sub">Where positions get forcibly closed, by price. A cluster is a magnet: price often runs to it.</p>

      <div className="chart">
        <div className="plot">
          {ticks.map((p) => (
            <div key={p} className="gline" style={{ top: `${toTop(p)}%` }} />
          ))}

          <div className="priceline" style={{ top: `${toTop(report.entry)}%` }}>
            <span>price {report.entry.toFixed(2)}</span>
          </div>

          {liqOnChart && (
            <div className="youline" style={{ top: `${toTop(report.liquidationPrice)}%` }}>
              <span>your liquidation {report.liquidationPrice.toFixed(2)}</span>
            </div>
          )}

          {SAMPLE.map((b) => {
            const top = toTop(b.price);
            const label = labelTop.get(b.price) ?? top;
            return (
              <div
                key={`${b.price}-${b.side}`}
                className={`bar ${b.side}`}
                style={{ top: `${top}%`, width: `${(b.size / widest) * 74}%` }}
              >
                <span style={{ top: `${label - top}px` }}>
                  ${(b.size / 1e6).toFixed(1)}M {b.side === "long" ? "longs" : "shorts"}
                </span>
              </div>
            );
          })}
        </div>

        {ticks.map((p) => (
          <div key={`l${p}`} className="ylab" style={{ top: `${toTop(p)}%` }}>
            ${p}
          </div>
        ))}
      </div>

      <p className="say">
        {first} {second}
      </p>
    </div>
  );
}
