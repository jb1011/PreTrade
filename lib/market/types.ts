import type { FundingSnapshot } from "./funding";
import type { Pockets } from "./positions";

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
  /** real liquidation pockets, or null when the venue could not be read */
  pockets: Pockets | null;
}
