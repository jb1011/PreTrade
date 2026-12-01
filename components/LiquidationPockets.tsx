"use client";

import type { RiskReport } from "@/lib/engine/types";
import type { PocketBucket, Pockets } from "@/lib/market/positions";

// Fallback only. Used while the venue is unreachable, and labelled as sample.
const SAMPLE: PocketBucket[] = [
  { price: 75.5, size: 3.1e6, side: "short" },
  { price: 77.8, size: 1.7e6, side: "short" },
  { price: 60.9, size: 18.4e6, side: "long" },
  { price: 59.0, size: 8.6e6, side: "long" },
  { price: 57.2, size: 4.5e6, side: "long" },
  { price: 56.0, size: 1.9e6, side: "long" },
];

export default function LiquidationPockets({
  report,
  pockets,
  depthUsd,
}: {
  report: RiskReport;
  pockets: Pockets | null;
  depthUsd: number;
}) {
  const live = Boolean(pockets && pockets.buckets.length > 0);
  const inRange = live
    ? pockets!.buckets.filter((b) => b.price > report.entry * 0.55 && b.price < report.entry * 1.55)
    : [];
  const buckets = live && inRange.length > 0 ? inRange.slice(0, 40) : SAMPLE;
  const usingSample = !live || inRange.length === 0;

  // Price along the bottom, size up the side. The range covers the buckets and
  // the entry, and only pulls in your liquidation when it is close enough to be
  // worth drawing.
  const prices = buckets.map((b) => b.price);
  const coreLo = Math.min(...prices, report.entry);
  const coreHi = Math.max(...prices, report.entry);
  const liqOnChart = report.liquidationPrice > coreLo * 0.85 && report.liquidationPrice < coreHi * 1.15;

  const rawLo = liqOnChart ? Math.min(coreLo, report.liquidationPrice) : coreLo;
  const rawHi = liqOnChart ? Math.max(coreHi, report.liquidationPrice) : coreHi;
  const pad = Math.max((rawHi - rawLo) * 0.12, 0.5);
  const xMin = rawLo - pad;
  const xMax = rawHi + pad;
  const xOf = (p: number) => ((p - xMin) / (xMax - xMin)) * 100;
  // Round intervals, not equal slices: equal slices land on $55, $63, $72, $81.
  const niceStep = (raw: number) => {
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / pow;
    const mult = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return mult * pow;
  };
  const xStep = niceStep((xMax - xMin) / 7);
  const xTicks: number[] = [];
  for (let t = Math.ceil(xMin / xStep) * xStep; t <= xMax + 1e-9; t += xStep) {
    xTicks.push(Number(t.toFixed(2)));
  }

  const rawMax = Math.max(...buckets.map((b) => b.size));
  const yStep = Math.max(niceStep(rawMax / 4), 1e4);
  const yMax = Math.ceil(rawMax / yStep) * yStep;
  const yTicks: number[] = [];
  for (let t = yStep; t <= yMax + 1e-9; t += yStep) yTicks.push(t);
  const barWidth = Math.min(22, Math.max(5, 620 / buckets.length));

  // Label only the biggest few: with twenty real buckets every label would collide.
  const labelled = new Set(
    [...buckets]
      .sort((a, b) => b.size - a.size)
      .slice(0, 4)
      .map((b) => `${b.price}-${b.side}`),
  );

  // The cluster that matters is your own side: longs liquidating below you (or
  // shorts above you) are what turns a fall into a cascade.
  const sameSide = buckets.filter((b) => b.side === report.side);
  const biggest = [...sameSide].sort((a, b) => b.size - a.size)[0];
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

  // How much sits on each side of the current price: longs liquidate below,
  // shorts above. This is the number that tells you which way a cascade runs.
  const belowUsd = buckets
    .filter((b) => b.side === "long" && b.price < report.entry)
    .reduce((sum, b) => sum + b.size, 0);
  const aboveUsd = buckets
    .filter((b) => b.side === "short" && b.price > report.entry)
    .reduce((sum, b) => sum + b.size, 0);

  const split =
    belowUsd + aboveUsd > 0
      ? `$${(belowUsd / 1e6).toFixed(1)}M of longs would be liquidated below $${report.entry.toFixed(
          2,
        )}, $${(aboveUsd / 1e6).toFixed(1)}M of shorts above it.`
      : "";

  const first = biggest
    ? `The biggest band sits ${Math.abs(clusterDist).toFixed(1)}% ${
        clusterDist > 0 ? "below" : "above"
      } entry at $${clusterPrice.toFixed(1)}, holding $${(clusterSize / 1e6).toFixed(1)}M of ${biggest.side}s.`
    : "No positions of your side are near enough to matter.";

  const push =
    !biggest || pushPct <= 0
      ? ""
      : ` Closing them means ${pushingUp ? "buying" : "selling"} that much, which our impact model prices at roughly ${pushPct.toFixed(
          1,
        )}%, carrying price to about $${landing.toFixed(1)}.`;

  const liqDist = Math.abs(report.entry - report.liquidationPrice);
  const clusterDistAbs = Math.abs(report.entry - clusterPrice);
  const liqComesFirst = liqDist < clusterDistAbs;

  const second = !biggest
    ? ""
    : insideCluster
      ? `Your own liquidation at ${report.liquidationPrice.toFixed(
          2,
        )} sits inside that cluster, so you would be part of the cascade rather than a spectator.`
      : liqFromEntry > 45
        ? `At ${report.leverage}× your liquidation is ${liqFromEntry.toFixed(
            0,
          )}% from entry, far enough that these bands are not what closes you.`
        : liqComesFirst
          ? `Your own liquidation at ${report.liquidationPrice.toFixed(
              2,
            )} comes first, ${liqFromEntry.toFixed(1)}% from entry, so you are closed before that band is reached.`
          : `Your own liquidation at ${report.liquidationPrice.toFixed(
              2,
            )} sits beyond that band, so the liquidations it triggers would push you toward your level.`;

  const coverage = live
    ? ` ${pockets!.positions} open SOL positions across the ${pockets!.accounts} most active wallets, $${(
        pockets!.notionalUsd / 1e6
      ).toFixed(1)}M notional.`
    : "";

  const items: string[] = [];

  if (split) {
    items.push(`$${(belowUsd / 1e6).toFixed(1)}M of longs would be liquidated below $${report.entry.toFixed(2)}, $${(aboveUsd / 1e6).toFixed(1)}M of shorts above it.`);
  }

  if (biggest) {
    items.push(
      `The biggest band is $${(clusterSize / 1e6).toFixed(1)}M of ${biggest.side}s at $${clusterPrice.toFixed(
        1,
      )}, ${Math.abs(clusterDist).toFixed(1)}% ${clusterDist > 0 ? "below" : "above"} entry.` +
        (pushPct > 0
          ? ` Closing it means ${pushingUp ? "buying" : "selling"} that much, about ${pushPct.toFixed(
              1,
            )}% on our impact model, so price would run to roughly $${landing.toFixed(1)}.`
          : ""),
    );
    items.push(second);
  } else {
    items.push("No positions of your side are near enough to matter.");
  }

  return (
    <div className="card pad">
      <div className="hd">
        <h2>Liquidation pockets · {report.market}</h2>
        <div className="live">
          <span className="dot" />
          {usingSample ? "sample data" : `live · ${pockets!.accounts} wallets`}
        </div>
      </div>
      <p className="sub">
        Where positions get forcibly closed, by price. A cluster is a magnet: price often runs to it.
        {coverage}
      </p>

      <div className="chart2">
        <div className="plot2">
          {yTicks.map((v) => (
            <div key={v} className="gline" style={{ bottom: `${(v / yMax) * 100}%`, top: "auto" }} />
          ))}
          {yTicks.map((v) => (
            <div key={`y${v}`} className="ylab2" style={{ bottom: `${(v / yMax) * 100}%`, left: 0 }}>
              ${(v / 1e6).toFixed(1)}M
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

          {buckets.map((b) => {
            const height = Math.min((b.size / yMax) * 100, 100);
            const key = `${b.price}-${b.side}`;
            return (
              <div key={key}>
                <div
                  className={`vbar ${b.side}`}
                  style={{ left: `${xOf(b.price)}%`, width: `${barWidth}px`, height: `${height}%` }}
                />
                {labelled.has(key) && (
                  <div
                    className="vbar-label"
                    style={{ left: `${xOf(b.price)}%`, bottom: `${height}%`, position: "absolute" }}
                  >
                    ${(b.size / 1e6).toFixed(2)}M
                  </div>
                )}
              </div>
            );
          })}

          {xTicks.map((p) => (
            <div key={`x${p}`} className="xlab" style={{ left: `${xOf(p)}%` }}>
              ${p}
            </div>
          ))}
        </div>
      </div>

      <ul className="say bullets">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
