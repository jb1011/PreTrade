import { describe, expect, it } from "vitest";
import { assessTrade, countShocks, distanceToLiquidation, fundingCost, liquidationPrice, DEFAULT_MMR } from "./index";
import type { MarketContext, TradeInput } from "./types";

describe("liquidation", () => {
  it("long at 5x on a 100 entry liquidates near 82.5", () => {
    expect(liquidationPrice(100, 5, "long", 0.025)).toBeCloseTo(82.5, 6);
  });

  it("short at 5x on a 100 entry liquidates near 117.5", () => {
    expect(liquidationPrice(100, 5, "short", 0.025)).toBeCloseTo(117.5, 6);
  });

  it("distance is symmetric in percent for a given leverage", () => {
    const long = distanceToLiquidation(100, liquidationPrice(100, 10, "long"), "long");
    const short = distanceToLiquidation(100, liquidationPrice(100, 10, "short"), "short");
    expect(long).toBeCloseTo(short, 6);
    // 1/10 of entry, less the maintenance margin
    expect(long).toBeCloseTo((1 / 10 - DEFAULT_MMR) * 100, 6);
  });

  it("1x has no liquidation risk worth modelling beyond maintenance", () => {
    expect(liquidationPrice(100, 1, "long", 0.025)).toBeCloseTo(2.5, 6);
  });

  it("rejects nonsense inputs", () => {
    expect(() => liquidationPrice(0, 5, "long")).toThrow();
    expect(() => liquidationPrice(100, 0.5, "long")).toThrow();
  });
});

describe("funding", () => {
  it("charges notional * rate * hours", () => {
    expect(fundingCost(2000, 0.000035, 72)).toBeCloseTo(5.04, 6);
  });
});

describe("shocks", () => {
  it("counts adverse close-to-close moves only", () => {
    const closes = [100, 90, 95, 80, 85];
    expect(countShocks(closes, 10, "long")).toBe(2); // -10% and -15.8%
    expect(countShocks(closes, 10, "short")).toBe(0);
  });
});

describe("assessTrade", () => {
  const ctx: MarketContext = {
    depthUsd: 25_000_000,
    fundingRatePerHour: 0.000035,
    dailyCloses: [100, 95, 92, 96, 90, 88],
    shockWindowDays: 6,
  };
  const input: TradeInput = {
    market: "SOL-PERP",
    entry: 100,
    side: "long",
    notional: 2000,
    leverage: 10,
    holdingHours: 72,
  };

  it("returns a coherent report", () => {
    const r = assessTrade(input, ctx);
    expect(r.collateral).toBeCloseTo(200, 6);
    expect(r.quantity).toBeCloseTo(20, 6);
    expect(r.liquidationPrice).toBeCloseTo(100 * (1 - 1 / 10 + DEFAULT_MMR), 6);
    expect(r.distancePct).toBeCloseTo((1 / 10 - DEFAULT_MMR) * 100, 6);
    expect(r.mmr).toBeCloseTo(DEFAULT_MMR, 8);
    expect(r.fundingUsd).toBeCloseTo(5.04, 6);
    expect(r.fundingPctOfCollateral).toBeCloseTo(2.52, 2);
    expect(r.slippagePct).toBeGreaterThan(0);
    expect(r.slippagePct).toBeLessThan(1);
    expect(r.shockCount).toBe(0);
  });

  it("counts more shocks when the liquidation distance shrinks", () => {
    const r = assessTrade({ ...input, leverage: 20 }, ctx);
    expect(r.distancePct).toBeCloseTo((1 / 20 - DEFAULT_MMR) * 100, 6);
    expect(r.shockCount).toBeGreaterThan(0);
  });
});
