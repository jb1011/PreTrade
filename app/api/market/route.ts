import { NextResponse } from "next/server";
import { getDailyCloses, getSolPrice } from "@/lib/market/jupiter";
import { getFundingRate } from "@/lib/market/funding";

export const revalidate = 20;

export async function GET() {
  try {
    const [price, closes, funding] = await Promise.all([getSolPrice(), getDailyCloses(90), getFundingRate()]);
    return NextResponse.json({
      market: "SOL-PERP",
      venue: "Jupiter",
      price: price.price,
      priceFetchedAt: price.fetchedAt,
      priceSource: price.source,
      closes,
      funding,
      depthUsd: 25_000_000,
      depthSample: true,
    });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 502 });
  }
}
