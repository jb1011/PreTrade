import type { FundingSnapshot } from "./funding";

export interface MarketSnapshot {
  market: string;
  venue: string;
  price: number;
  priceFetchedAt: string;
  priceSource: string;
  closes: number[];
  funding: FundingSnapshot;
  depthUsd: number;
  depthSample: boolean;
}
