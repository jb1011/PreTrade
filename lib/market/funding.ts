export interface FundingSnapshot {
  ratePerHour: number;
  source: string;
  sample: boolean;
}

/**
 * TODO(day 2): Jupiter's perps API exists at https://perps-api.jup.ag (paths are
 * documented in their OpenAPI but not public yet; /v1/positions works, the
 * market-stats path needs confirming). Until then this returns a labelled
 * sample so the UI never pretends to know something it does not.
 */
export async function getFundingRate(): Promise<FundingSnapshot> {
  return { ratePerHour: 0.000035, source: "sample, not live", sample: true };
}
