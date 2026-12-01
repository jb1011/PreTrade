export * from "./types";
export * from "./liquidation";
export * from "./slippage";
export * from "./funding";
export * from "./shocks";

import { collateralFor, distanceToLiquidation, liquidationPrice, DEFAULT_MMR } from "./liquidation";
import { estimateSlippage } from "./slippage";
import { fundingApr, fundingCost } from "./funding";
import { countShocks } from "./shocks";
import type { MarketContext, RiskReport, TradeInput } from "./types";

export function assessTrade(input: TradeInput, ctx: MarketContext): RiskReport {
  const mmr = input.mmr ?? DEFAULT_MMR;
  const liq = liquidationPrice(input.entry, input.leverage, input.side, mmr);
  const distance = distanceToLiquidation(input.entry, liq, input.side);
  const slip = estimateSlippage(input.notional, ctx.depthUsd);
  const funding = fundingCost(input.notional, ctx.fundingRatePerHour, input.holdingHours);
  const collateral = collateralFor(input);

  return {
    market: input.market,
    side: input.side,
    entry: input.entry,
    notional: input.notional,
    quantity: input.notional / input.entry,
    leverage: input.leverage,
    collateral,
    liquidationPrice: liq,
    mmr,
    distancePct: distance,
    lossAtLiquidation: collateral,
    slippageUsd: slip.usd,
    slippagePct: slip.pct,
    fundingUsd: funding,
    fundingApr: fundingApr(ctx.fundingRatePerHour),
    fundingPctOfCollateral: collateral > 0 ? (funding / collateral) * 100 : 0,
    shockCount: countShocks(ctx.dailyCloses, distance, input.side),
    shockWindowDays: ctx.shockWindowDays,
    holdingHours: input.holdingHours,
  };
}
