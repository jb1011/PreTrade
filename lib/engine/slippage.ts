/**
 * Placeholder impact model until the venue quote endpoint is wired.
 * Impact grows with the square root of size relative to available depth.
 */
export function estimateSlippage(notional: number, depthUsd: number): { usd: number; pct: number } {
  if (depthUsd <= 0) return { usd: 0, pct: 0 };
  const pct = Math.sqrt(notional / depthUsd) * 0.1;
  return { usd: notional * pct, pct: pct * 100 };
}
