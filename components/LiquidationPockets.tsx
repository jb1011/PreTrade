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
  // The axis has to contain the buckets, the entry and your own liquidation,
  // otherwise the marker for your position silently falls off the chart.
  const prices = [...SAMPLE.map((b) => b.price), report.entry, report.liquidationPrice];
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = Math.max((hi - lo) * 0.1, 1);
  const min = Math.floor(lo - pad);
  const max = Math.ceil(hi + pad);
  const ticks = [0, 1, 2, 3, 4, 5].map((i) => Math.round(min + ((max - min) / 5) * i));
  const toTop = (p: number) => ((max - p) / (max - min)) * 100;
  const widest = Math.max(...SAMPLE.map((b) => b.size));

  // The cluster that matters is your own side: longs liquidating below you (or
  // shorts above you) are what turns a fall into a cascade.
  const sameSide = SAMPLE.filter((b) => b.side === report.side);
  const biggest = sameSide.sort((a, b) => b.size - a.size)[0];
  const clusterPrice = biggest ? biggest.price : report.entry;
  const clusterDist = ((report.entry - clusterPrice) / report.entry) * 100;
  const insideCluster = Math.abs(report.liquidationPrice - clusterPrice) / report.entry < 0.015;

  const clusterPrime = biggest
    ? `$${(biggest.size / 1e6).toFixed(1)}M of ${biggest.side}s would be liquidated around $${clusterPrice.toFixed(1)}, ${Math.abs(clusterDist).toFixed(1)}% ${clusterDist > 0 ? "below" : "above"} entry. ${
        insideCluster
          ? `Your own liquidation at ${report.liquidationPrice.toFixed(2)} sits inside that cluster, so you would be part of the cascade rather than a spectator.`
          : `Your own liquidation at ${report.liquidationPrice.toFixed(2)} sits ${(Math.abs(((report.liquidationPrice - clusterPrice) / report.entry) * 100)).toFixed(1)}% away from it.`
      }`
    : "No positions of your side are near enough to matter.";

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

          <div className="youline" style={{ top: `${toTop(report.liquidationPrice)}%` }}>
            <span>your liquidation {report.liquidationPrice.toFixed(2)}</span>
          </div>

          {SAMPLE.map((b) => (
            <div
              key={`${b.price}-${b.side}`}
              className={`bar ${b.side}`}
              style={{ top: `${toTop(b.price)}%`, width: `${(b.size / widest) * 74}%` }}
            >
              <span>${(b.size / 1e6).toFixed(1)}M {b.side === "long" ? "longs" : "shorts"}</span>
            </div>
          ))}
        </div>

        {ticks.map((p) => (
          <div key={`l${p}`} className="ylab" style={{ top: `${toTop(p)}%` }}>
            ${p}
          </div>
        ))}
      </div>

      <p className="say">
        {clusterPrime}
      </p>
    </div>
  );
}
