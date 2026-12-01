export function fundingCost(notional: number, ratePerHour: number, hours: number): number {
  return notional * ratePerHour * hours;
}

export function fundingApr(ratePerHour: number): number {
  return ratePerHour * 24 * 365 * 100;
}
