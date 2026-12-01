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
  const min = 55;
  const max = 80;
  const toTop = (p: number) => ((max - p) / (max - min)) * 100;
  const widest = Math.max(...SAMPLE.map((b) => b.size));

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
          {[80, 75, 70, 65, 60, 55].map((p) => (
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

        {[80, 75, 70, 65, 60, 55].map((p) => (
          <div key={`l${p}`} className="ylab" style={{ top: `${toTop(p)}%` }}>
            ${p}
          </div>
        ))}
      </div>

      <p className="say">
        ${(18.4).toFixed(1)}M of longs would be liquidated between $60 and $61, and your own liquidation sits at{" "}
        {report.liquidationPrice.toFixed(2)}
        {report.liquidationPrice >= 59 && report.liquidationPrice <= 61.5
          ? ", right inside that cluster. If price reaches $61, the liquidations themselves push it toward your level."
          : "."}
      </p>
    </div>
  );
}
