"use client";

import type { RiskReport } from "@/lib/engine/types";
import type { MarketSnapshot } from "@/lib/market/types";
import { explainFunding, explainLiquidation, explainShocks, explainSlippage } from "@/lib/explain";

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

function Row({
  icon,
  label,
  value,
  note,
  tone,
  sentence,
  source,
}: {
  icon: string;
  label: string;
  value: string;
  note?: string;
  tone?: "green" | "amber" | "blue";
  sentence: string;
  source: string;
}) {
  return (
    <div className="card r">
      <div className="ico">{icon}</div>
      <div>
        <div className="rhead">
          <h3>{label}</h3>
          <span className={`big ${tone ?? ""}`}>{value}</span>
          {note ? <span className="sub">{note}</span> : null}
        </div>
        <p className="say">{sentence}</p>
        <div className="src">{source}</div>
      </div>
    </div>
  );
}

export default function RiskPanel({ report, snapshot }: { report: RiskReport; snapshot: MarketSnapshot }) {
  const fetched = new Date(snapshot.priceFetchedAt).toUTCString().slice(17, 22);
  const rate = report.side === "long" ? snapshot.funding.longPerHour : snapshot.funding.shortPerHour;
  const utilisation =
    report.side === "long" ? snapshot.funding.longUtilization : snapshot.funding.shortUtilization;

  return (
    <>
      <Row
        icon="↯"
        label="Slippage at this size"
        value={usd(report.slippageUsd)}
        note={`${report.slippagePct.toFixed(3)}%`}
        tone="green"
        sentence={explainSlippage(report)}
        source={`impact model · depth ${snapshot.depthSample ? "sample" : "live"} · +${snapshot.funding.openFeePercent}% open fee · ${fetched} UTC`}
      />

      <Row
        icon="⌁"
        label="Liquidation"
        value={usd(report.liquidationPrice)}
        note={`${report.distancePct.toFixed(1)}% away`}
        tone="amber"
        sentence={explainLiquidation(report)}
        source={`entry × (1 ${report.side === "long" ? "−" : "+"} 1/${report.leverage} ${report.side === "long" ? "+" : "−"} ${(report.mmr * 100).toFixed(2)}% maintenance) · move to ${usd(report.liquidationPrice)}`}
      />

      <Row
        icon="$"
        label="Funding over your horizon"
        value={usd(report.fundingUsd)}
        note={`${report.fundingPctOfCollateral.toFixed(2)}% of collateral`}
        sentence={explainFunding(report)}
        source={`${snapshot.funding.source} · ${(rate * 100).toFixed(4)}%/h · ${utilisation.toFixed(1)}% utilised`}
      />

      <Row
        icon="◷"
        label="How often this has happened"
        value={`${report.shockCount}×`}
        note={`in ${report.shockWindowDays} days`}
        tone="blue"
        sentence={explainShocks(report)}
        source={`daily closes, ${report.shockWindowDays}d · threshold = ${report.distancePct.toFixed(1)}%`}
      />
    </>
  );
}
