import type { RiskReport } from "./engine/types";

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const pct = (n: number, digits = 2) => `${n.toFixed(digits)}%`;

export function explainSlippage(r: RiskReport): string {
  if (r.slippagePct < 0.05) {
    return `A ${usd(r.notional)} order moves the pool by about ${pct(r.slippagePct, 3)}. At this size, execution cost is not what will hurt you.`;
  }
  return `A ${usd(r.notional)} order costs ${usd(r.slippageUsd)} in slippage, ${pct(r.slippagePct)} of the position, before you are even in.`;
}

export function explainLiquidation(r: RiskReport): string {
  const side = r.side === "long" ? "fall" : "rise";
  return `A ${pct(r.distancePct, 1)} ${side} in ${r.market} closes this position and costs you the ${usd(r.lossAtLiquidation)} collateral.`;
}

export function explainFunding(r: RiskReport): string {
  const days = r.holdingHours / 24;
  const ratio = r.slippageUsd > 0 ? r.fundingUsd / r.slippageUsd : 0;
  const comparison =
    ratio >= 2
      ? ` That is ${ratio.toFixed(0)}× the slippage you pay to get in.`
      : " That is smaller than your entry cost.";
  return `Held for ${days} ${days === 1 ? "day" : "days"}, funding costs ${usd(r.fundingUsd)}, ${pct(r.fundingPctOfCollateral, 2)} of your collateral at ${r.fundingApr.toFixed(0)}% annualised.${comparison}`;
}

export function explainShocks(r: RiskReport): string {
  if (r.shockCount === 0) {
    return `In the last ${r.shockWindowDays} days, ${r.market} never moved ${pct(r.distancePct, 1)} in a day against this side. Rare is not the same as safe.`;
  }
  const per = r.shockWindowDays / r.shockCount;
  return `Moves larger than your ${pct(r.distancePct, 1)} liquidation distance happened ${r.shockCount} ${r.shockCount === 1 ? "time" : "times"} in the last ${r.shockWindowDays} days, roughly one every ${per.toFixed(0)} days.`;
}
