# PreTrade

Live at **https://pre-trade-wheat.vercel.app**

See the cost of a perpetual futures trade **before** you place it: slippage, funding, distance to liquidation, and how often that move has happened. No wallet, no orders, no advice.

Built for the Solana "Perps and Prediction Markets" hackathon, submissions close 8 December 2026, 22:00 Paris.

## The extension

`extension/` is a Manifest V3 Chrome extension that reads the Jupiter Perps form you are already filling in and shows the cost of that trade in a panel. No wallet, no orders, nothing typed twice.

Load it: `chrome://extensions` → Developer mode → Load unpacked → pick `extension/`. Details and caveats in `extension/README.md`.

## Run the web app

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # engine unit tests
npm run build
```

## Architecture

```
lib/engine/     pure TypeScript, no network, no UI
  liquidation   entry * (1 -+ 1/L + mmr) and distance to it
  slippage      impact model (placeholder until the venue quote is wired)
  funding       notional * rate * hours, plus APR
  shocks        count of adverse daily moves larger than the liquidation distance
lib/market/     fetchers, server-side only
lib/explain.ts  sentences generated from the numbers, never from memory
app/api/market  JSON snapshot, cached 20s
components/     form, risk cards, liquidation-pocket chart
```

The engine is pure and tested, so the UI can be swapped without touching the maths. Every card shows the number, one sentence, and the source with a timestamp.

## Data sources

| Number | Source | Status |
| --- | --- | --- |
| Price | Jupiter price v3 | live |
| 90d daily closes | CoinGecko market_chart | live |
| Depth proxy | Jupiter price v3 `liquidity` (live spot liquidity for SOL) | live |
| Liquidation pockets | Jupiter perps API: positions of the 50 top wallets | live, sampled |
| Maintenance margin | calibrated to 0.28% from 29 live positions (2026-12-01) | live data, one constant |
| Funding rate | Jupiter perps API has no funding route found yet | **stub, labelled "sample" in the UI** |

Nothing fake is presented as live: anything sampled carries a `sample` flag all the way to the UI.

## Next

1. Pockets currently read the 50 top wallets by weekly PnL, because `/v1/positions` is per wallet and the venue has no bulk endpoint. That is 29 open SOL positions and about $3M of notional, so it is a sample of the book, not the book. Drift or Phoenix publish user accounts on-chain and would give full coverage.
2. Wire the real funding rate: no documented route yet, next step is the on-chain pool account.
3. Read the trade from the venue's own form: the browser extension is the zero-friction version of this page.

## House rules

- Explain, never predict. No "should", no "expect".
- Every figure is fetched and timestamped; the model only writes the sentence.
- The app never connects a wallet and never places an order.
