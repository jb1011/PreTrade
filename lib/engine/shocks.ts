/**
 * How many times, in the window, the asset moved more than `thresholdPct`
 * against a given side, measured close-to-close on daily candles.
 */
export function countShocks(closes: number[], thresholdPct: number, side: "long" | "short"): number {
  if (closes.length < 2 || thresholdPct <= 0) return 0;
  let count = 0;
  for (let i = 1; i < closes.length; i++) {
    const move = ((closes[i] - closes[i - 1]) / closes[i - 1]) * 100;
    const adverse = side === "long" ? -move : move;
    if (adverse >= thresholdPct) count++;
  }
  return count;
}
