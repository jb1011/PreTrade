export interface FundingSnapshot {
  /** borrow rate per hour, as a fraction, for each side */
  longPerHour: number;
  shortPerHour: number;
  longUtilization: number;
  shortUtilization: number;
  /** liquidity available to open on each side, in USD */
  longLiquidityUsd: number;
  shortLiquidityUsd: number;
  openFeePercent: number;
  fetchedAt: string;
  source: string;
  sample: boolean;
}

const SOL_MINT = "So11111111111111111111111111111111111111112";

type PoolInfo = {
  longBorrowRatePercent: string;
  shortBorrowRatePercent: string;
  longUtilizationPercent: string;
  shortUtilizationPercent: string;
  longAvailableLiquidity: string;
  shortAvailableLiquidity: string;
  openFeePercent: string;
};

/**
 * Jupiter charges a borrow rate per side of the market, hourly, as a percent.
 * That is what the UI calls funding: longs borrow against the pool's long
 * capacity, shorts against the short side, and utilisation sets the rate.
 */
export async function getFundingRate(): Promise<FundingSnapshot> {
  const res = await fetch(`https://perps-api.jup.ag/v1/pool-info?mint=${SOL_MINT}`, {
    next: { revalidate: 30 },
  });
  if (!res.ok) throw new Error(`pool-info ${res.status}`);
  const json = (await res.json()) as PoolInfo;

  return {
    longPerHour: Number(json.longBorrowRatePercent) / 100,
    shortPerHour: Number(json.shortBorrowRatePercent) / 100,
    longUtilization: Number(json.longUtilizationPercent),
    shortUtilization: Number(json.shortUtilizationPercent),
    longLiquidityUsd: Number(json.longAvailableLiquidity),
    shortLiquidityUsd: Number(json.shortAvailableLiquidity),
    openFeePercent: Number(json.openFeePercent),
    fetchedAt: new Date().toISOString(),
    source: "jupiter pool-info",
    sample: false,
  };
}
