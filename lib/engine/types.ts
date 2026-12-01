export type Side = "long" | "short";

export interface TradeInput {
  market: string;
  entry: number;
  side: Side;
  notional: number;
  leverage: number;
  holdingHours: number;
  /** maintenance margin rate, e.g. 0.025 for 2.5% */
  mmr?: number;
}

export interface MarketContext {
  depthUsd: number;
  fundingRatePerHour: number;
  /** daily candles, oldest first, close prices */
  dailyCloses: number[];
  shockWindowDays: number;
}

export interface RiskReport {
  market: string;
  side: Side;
  entry: number;
  notional: number;
  quantity: number;
  leverage: number;
  collateral: number;
  liquidationPrice: number;
  /** maintenance margin used, as a fraction */
  mmr: number;
  /** positive number: how far price must move against you, in percent */
  distancePct: number;
  /** what you lose at liquidation: the collateral */
  lossAtLiquidation: number;
  slippageUsd: number;
  slippagePct: number;
  fundingUsd: number;
  fundingApr: number;
  fundingPctOfCollateral: number;
  shockCount: number;
  shockWindowDays: number;
  holdingHours: number;
}
