# PreTrade extension

Reads the Jupiter Perps order form you are already filling in, and shows what the trade costs. No wallet connection, no order placement, no network calls except one price lookup.

## Load it

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. **Load unpacked** → select this `extension/` folder
4. Open any Jupiter perps page, type an amount, the panel appears bottom right

Click the header to collapse it. It survives navigation inside jup.ag.

## How it reads the trade

Nothing is typed twice. The script reads the venue's own DOM:

| Field | Source |
| --- | --- |
| Collateral | `input[aria-label="Collateral amount"]`, USD value taken from the venue's own conversion label |
| Leverage | `input[aria-label="Leverage"]` |
| Side | `input[type=radio][value=long|short]`, falling back to the URL |
| Market | `/perps/<side>/<MARKET>` in the URL |
| Liquidation price | **the venue's own printed liquidation price**, preferred over our formula |
| Price | Jupiter price v3, refreshed every 30s |

Jupiter denominates the amount field in the selected token, not in USD. Reading the input value alone would understate the position by the token price, so the script takes the USD figure the venue prints beside it.

## The rule that matters

**Never contradict the venue.** Jupiter prints its own liquidation price for the order in progress, so the panel uses that number and only falls back to the modelled one if the row is missing. A tool that argues with the exchange's own liquidation figure is worse than no tool.

The modelled fallback uses `entry * (1 -+ 1/L + mmr)` with `mmr = 2.5%`, which is a placeholder and does not match Jupiter (their implied maintenance margin is nearer 0.3%, likely fees included). Calibrate before showing the fallback to anyone.

## Still stubbed

- **Funding rate**: constant `0.000035/h`, labelled "sample rate" in the panel. The real per-market rate comes from Jupiter's perps API once the right endpoint is confirmed.
- **Pool depth**: constant `$25,000,000`, used for the impact estimate, labelled as a model in the UI.
- **Full analysis link**: points at the static mock until the app is deployed.

## Files

- `manifest.json` — MV3, one content script on `jup.ag/*`, host permission for the price API
- `content.js` — everything, ~200 lines, no build step
- `icon.png` — 128px
