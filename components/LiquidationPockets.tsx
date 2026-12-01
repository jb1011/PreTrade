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

export default function LiquidationPockets({
  report,
  sample,
  depthUsd,
}: {
  report: RiskReport;
  sample: boolean;
  depthUsd: number;
}) {
  // Price runs along the bottom now, size up the side. The price range covers
  // the buckets and the entry, and pulls in your liquidation only when it is
  // close enough to be worth drawing.
  const bucketPrices = SAMPLE.map((b) => b.price);
  const coreLo = Math.min(...bucketPrices, report.entry);
  const coreHi = Math.max(...bucketPrices, report.entry);
  const liqOnChart = report.liquidationPrice > coreLo * 0.85 && report.liquidationPrice < coreHi * 1.15;

  const rawLo = liqOnChart ? Math.min(coreLo, report.liquidationPrice) : coreLo;
  const rawHi = liqOnChart ? Math.max(coreHi, report.liquidationPrice) : coreHi;
  const pad = Math.max((rawHi - rawLo) * 0.12, 0.5);
  const xMin = rawLo - pad;
  const xMax = rawHi + pad;
  const xOf = (p: number) => ((p - xMin) / (xMax - xMin)) * 100;
  const xTicks = [0, 1, 2, 3, 4].map((i) => Math.round(xMin + ((xMax - xMin) / 4) * i));
  const rawMax = Math.max(...SAMPLE.map((b) => b.size));
  const step = Math.ceil(rawMax / 4 / 5e6) * 5e6 || 5e6;
  const yMax = step * 4;
  const yTicks = [0, 1, 2, 3, 4].map((i) => step * i);

  // The cluster that matters is your own side: longs liquidating below you (or
  // shorts above you) are what turns a fall into a cascade.
  const sameSide = SAMPLE.filter((b) => b.side === report.side);
  const biggest = sameSide.sort((a, b) => b.size - a.size)[0];
  const clusterPrice = biggest ? biggest.price : report.entry;
  const clusterDist = ((report.entry - clusterPrice) / report.entry) * 100;
  const insideCluster = liqOnChart && Math.abs(report.liquidationPrice - clusterPrice) / report.entry < 0.015;
  const liqFromEntry = (Math.abs(report.entry - report.liquidationPrice) / report.entry) * 100;

  // When a cluster is liquidated the venue has to trade the other side of it:
  // shorts get bought back, longs get sold. Same impact model as the entry
  // slippage, so the two numbers are at least consistent with each other.
  const clusterSize = biggest ? biggest.size : 0;
  const pushPct = depthUsd > 0 && clusterSize > 0 ? Math.sqrt(clusterSize / depthUsd) * 10 : 0;
  const pushingUp = biggest?.side === "short";
  const landing = pushPct > 0 ? clusterPrice * (1 + (pushingUp ? pushPct : -pushPct) / 100) : clusterPrice;
  const furtherSameSide = sameSide
    .filter((b) => (pushingUp ? b.price > clusterPrice : b.price < clusterPrice))
    .sort((a, b) => (pushingUp ? a.price - b.price : b.price - a.price))[0];
  const reachesFurther =
    furtherSameSide !== undefined && (pushingUp ? landing >= furtherSameSide.price : landing <= furtherSameSide.price);

  const first = biggest
    ? `$${(biggest.size / 1e6).toFixed(1)}M of ${biggest.side}s would be liquidated around $${clusterPrice.toFixed(
        1,
      )}, ${Math.abs(clusterDist).toFixed(1)}% ${clusterDist > 0 ? "below" : "above"} entry.`
    : "No positions of your side are near enough to matter.";

  const push =
    !biggest || pushPct <= 0
      ? ""
      : ` Closing them means ${pushingUp ? "buying" : "selling"} that much, which our impact model prices at roughly ${pushPct.toFixed(
          1,
        )}%, carrying price to about $${landing.toFixed(1)}${
          reachesFurther ? `, through the next band at $${furtherSameSide.price.toFixed(1)}` : ""
        }.`;

  const liqDist = Math.abs(report.entry - report.liquidationPrice);
  const clusterDistAbs = Math.abs(report.entry - clusterPrice);
  const liqComesFirst = liqDist < clusterDistAbs;

  const second = !biggest
    ? ""
    : insideCluster
      ? `Your own liquidation at ${report.liquidationPrice.toFixed(
          2,
        )} sits inside that cluster, so you would be part of the cascade rather than a spectator.`
      : liqComesFirst
        ? `Your own liquidation at ${report.liquidationPrice.toFixed(
            2,
          )} comes first, ${liqFromEntry.toFixed(1)}% from entry, so you are closed before that band is reached.`
        : `Your own liquidation at ${report.liquidationPrice.toFixed(
            2,
          )} sits beyond that band, so the liquidations it triggers would push you toward your level.`;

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

      <div className="chart2">
        <div className="plot2">
          {yTicks.map((v) => (
            <div key={v} className="gline" style={{ bottom: `${(v / yMax) * 100}%`, top: "auto" }} />
          ))}
          {yTicks.slice(1).map((v) => (
            <div key={`y${v}`} className="ylab2" style={{ bottom: `${(v / yMax) * 100}%`, left: 0 }}>
              ${(v / 1e6).toFixed(0)}M
            </div>
          ))}

          <div className="vline price" style={{ left: `${xOf(report.entry)}%` }}>
            <span>price {report.entry.toFixed(2)}</span>
          </div>

          {liqOnChart && (
            <div className="vline you" style={{ left: `${xOf(report.liquidationPrice)}%` }}>
              <span>your liquidation {report.liquidationPrice.toFixed(2)}</span>
            </div>
          )}

          {xTicks.map((p) => (
            <div key={`x${p}`} className="xlab" style={{ left: `${xOf(p)}%` }}>
              ${p}
            </div>
          ))}

          {SAMPLE.map((b) => (
            <div key={`${b.price}-${b.side}`}>
              <div
                className={`vbar ${b.side}`}
                style={{
                  left: `${xOf(b.price)}%`,
                  width: "24px",
                  height: `${(b.size / yMax) * 100 * 0.92}%`,
                }}
              />
              <div
                className="vbar-label"
                style={{ left: `${xOf(b.price)}%`, bottom: `${(b.size / yMax) * 100 * 0.92}%`, position: "absolute" }}
              >
                ${(b.size / 1e6).toFixed(1)}M
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="say">
        {first}
        {push} {second}
      </p>
    </div>
  );
}
