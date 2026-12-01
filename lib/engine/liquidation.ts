import type { Side, TradeInput } from "./types";

/**
 * Calibrated from 29 live SOL-PERP positions on Jupiter (2026-12-01): the
 * maintenance margin implied by the venue's own liquidation prices is 0.28%,
 * with an interquartile range of 0.27% to 0.29%. The 2.5% this used to be was
 * a generic isolated-margin assumption and put our liquidation price dollars
 * away from the venue's.
 */
export const DEFAULT_MMR = 0.0028;

/**
 * Price at which the position is closed by the venue.
 * Long:  entry * (1 - 1/L + mmr)
 * Short: entry * (1 + 1/L - mmr)
 * This is the standard isolated-margin approximation; venues differ in how
 * maintenance margin is computed, so mmr is an input.
 */
export function liquidationPrice(entry: number, leverage: number, side: Side, mmr = DEFAULT_MMR): number {
  if (!(entry > 0)) throw new Error("entry must be positive");
  if (!(leverage >= 1)) throw new Error("leverage must be >= 1");
  const move = 1 / leverage;
  // When maintenance margin exceeds the initial margin (very high leverage),
  // the position is liquidatable at entry. Clamp rather than return a price
  // on the wrong side of the market.
  if (move <= mmr) return entry;
  const raw = side === "long" ? entry * (1 - move + mmr) : entry * (1 + move - mmr);
  return Math.max(raw, 0);
}

export function distanceToLiquidation(entry: number, liq: number, side: Side): number {
  const raw = side === "long" ? ((entry - liq) / entry) * 100 : ((liq - entry) / entry) * 100;
  return Math.max(raw, 0);
}

export function collateralFor(input: TradeInput): number {
  return input.notional / input.leverage;
}
