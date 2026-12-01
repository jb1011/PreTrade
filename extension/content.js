// PreTrade content script — reads the Jupiter Perps order form you are already
// filling in, and shows what the trade costs. No wallet, no orders.
(() => {
  if (window.__PRETRADE_LOADED__) return;
  window.__PRETRADE_LOADED__ = true;

  const MMR = 0.0028;           // calibrated from 29 live Jupiter positions (2026-12-01)
  const FUNDING_FALLBACK = { long: 0.000035, short: 0.000035 }; // only if pool-info fails
  const DEPTH_FALLBACK = 25_000_000; // only if the price API gives no liquidity
  const SOL_MINT = "So11111111111111111111111111111111111111112";

  // Where "full analysis" points. Change this when the app has a deployed URL.
  const APP_URL = "https://pre-trade-wheat.vercel.app";

  const state = {
    price: null,
    priceAt: null,
    open: true,
    priceSample: true,
    depth: DEPTH_FALLBACK,
    funding: { ...FUNDING_FALLBACK },
    fundingLive: false,
  };

  // ---------- read the venue ----------

  function readTrade() {
    const collateralInput = document.querySelector('input[aria-label="Collateral amount"]');
    const leverageInput = document.querySelector('input[aria-label="Leverage"]');
    const sideRadio = document.querySelector('input[type="radio"][value="long"]:checked, input[type="radio"][value="short"]:checked');

    const amount = parseFloat((collateralInput?.value || "").replace(/[^0-9.]/g, "")) || 0;
    const leverage = parseFloat(leverageInput?.value || "") || 0;

    // Jupiter denominates collateral in the selected token (SOL by default), and
    // prints the USD value next to the field. Trust the venue's own conversion.
    const wrapText = collateralInput?.parentElement?.innerText || "";
    const usdMatch = wrapText.match(/\$([0-9][0-9,]*\.?[0-9]*)/);
    const collateralUsd = usdMatch ? parseFloat(usdMatch[1].replace(/,/g, "")) : 0;

    let side = sideRadio?.value;
    if (!side) {
      const m = location.pathname.match(/\/perps\/(long|short)/i);
      side = m ? m[1].toLowerCase() : "long";
    }
    const market = (location.pathname.match(/\/perps\/[^/]+\/([A-Za-z0-9]+)/)?.[1] || "SOL").toUpperCase() + "-PERP";

    return { collateralUsd, amount, leverage, side, market, converted: Boolean(usdMatch) };
  }

  // Jupiter prints its own liquidation price for the order you are typing.
  // Prefer it: a risk tool must never contradict the venue it sits on.
  function readVenueLiquidation() {
    const labels = [...document.querySelectorAll("div,span,p")]
      .filter((e) => e.children.length === 0 && /^liquidation price$/i.test(e.textContent.trim()));
    for (const el of labels) {
      const m = (el.parentElement?.innerText || "").match(/\$([0-9][0-9,]*\.?[0-9]*)/);
      if (m) return parseFloat(m[1].replace(/,/g, ""));
    }
    return null;
  }

  function assess({ collateralUsd, amount, leverage, side, market }, price, venueLiq) {
    const collateral = collateralUsd > 0 ? collateralUsd : amount * price;
    const notional = collateral * leverage;
    const qty = price > 0 ? notional / price : 0;
    const modeledLiq = side === "long"
      ? price * (1 - 1 / leverage + MMR)
      : price * (1 + 1 / leverage - MMR);
    const liq = venueLiq && venueLiq > 0 ? venueLiq : modeledLiq;
    const distance = side === "long" ? ((price - liq) / price) * 100 : ((liq - price) / price) * 100;
    const slipPct = Math.sqrt(notional / state.depth) * 0.1 * 100;
    const hourly = side === "long" ? state.funding.long : state.funding.short;
    const fundingDay = notional * hourly * 24;

    return { collateral, notional, qty, liq: Math.max(liq, 0), distance, slipPct, slipUsd: notional * (slipPct / 100), fundingDay };
  }

  // ---------- price ----------

  async function getPrice() {
    if (typeof window.__PRETRADE_PRICE__ === "number") {
      state.priceSample = true;
      return window.__PRETRADE_PRICE__;
    }
    try {
      const res = await fetch(`https://api.jup.ag/price/v3?ids=${SOL_MINT}`, { cache: "no-store" });
      const json = await res.json();
      const p = json?.[SOL_MINT]?.usdPrice;
      const liq = json?.[SOL_MINT]?.liquidity;
      if (typeof liq === "number" && liq > 0) state.depth = liq;
      if (typeof p === "number" && p > 0) {
        state.priceSample = false;
        return p;
      }
    } catch (e) {
      /* fall through */
    }
    // last resort: scrape the mark price off the page header
    const m = document.body.innerText.match(/\$\s?([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})/);
    state.priceSample = true;
    return m ? parseFloat(m[1].replace(/,/g, "")) : null;
  }

  // Jupiter charges a borrow rate per side, published by pool-info. That is the
  // venue's funding, hourly, as a percent.
  async function getFunding() {
    try {
      const res = await fetch(`https://perps-api.jup.ag/v1/pool-info?mint=${SOL_MINT}`, { cache: "no-store" });
      const json = await res.json();
      const long = Number(json?.longBorrowRatePercent);
      const short = Number(json?.shortBorrowRatePercent);
      if (long >= 0 && short >= 0) {
        state.funding = { long: long / 100, short: short / 100 };
        state.fundingLive = true;
        return;
      }
    } catch (e) {
      /* keep the fallback */
    }
  }

  // ---------- panel ----------

  const host = document.createElement("div");
  host.id = "pretrade-host";
  host.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,sans-serif";
  const root = host.attachShadow({ mode: "open" });
  document.documentElement.appendChild(host);

  const css = `
    :host{all:initial}
    .p{width:296px;background:#0D0F13;border:1px solid #2A2E37;border-radius:14px;
       box-shadow:0 18px 48px rgba(0,0,0,.55);color:#EDEFF2;overflow:hidden}
    .hd{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #1E222A;cursor:pointer}
    .brand{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:650}
    .dot{width:7px;height:7px;border-radius:2px;background:#3DDC91;box-shadow:0 0 10px rgba(61,220,145,.7)}
    .chev{color:#5E646F;font-size:12px}
    .body{padding:8px 12px 2px}
    .row{display:flex;align-items:baseline;justify-content:space-between;padding:6px 0;border-bottom:1px dashed #1B1F26}
    .row:last-child{border-bottom:0}
    .k{font-size:11.5px;color:#8A909C}
    .v{font-size:15px;font-weight:650;letter-spacing:-.3px}
    .n{font-size:10.5px;color:#6B727E;margin-left:6px;font-weight:400}
    .amber{color:#F2B23A}.green{color:#3DDC91}
    .say{margin:6px 12px 10px;font-size:11.5px;line-height:1.45;color:#C9CED6;background:#12151A;
         border:1px solid #1E222A;border-radius:9px;padding:8px 9px}
    .ft{padding:0 12px 10px}
    .ft .sum{font-size:10px;color:#4E545F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:5px}
    .ft .row{display:flex;align-items:center;justify-content:space-between;font-size:10px;color:#4E545F}
    a{color:#8A909C;text-decoration:none}
    a:hover{color:#EDEFF2}
    .muted{opacity:.55}
    .err{padding:10px 12px;font-size:11.5px;color:#8A909C}
  `;

  const style = document.createElement("style");
  style.textContent = css;
  root.appendChild(style);

  const panel = document.createElement("div");
  panel.className = "p";
  root.appendChild(panel);

  const usd = (n) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

  function analysisUrl(trade, r) {
    const q = new URLSearchParams({
      market: trade.market,
      side: trade.side,
      collateral: r.collateral.toFixed(2),
      notional: r.notional.toFixed(2),
      leverage: String(trade.leverage),
    });
    return `${APP_URL}/?${q.toString()}`;
  }

  function render() {
    const trade = readTrade();

    if (!state.open) {
      panel.innerHTML = `<div class="hd"><div class="brand"><span class="dot"></span>PreTrade</div><div class="chev">&#9652;</div></div>`;
      bindHeader();
      return;
    }

    if (!trade.amount || !trade.leverage || !state.price) {
      panel.innerHTML = `
        <div class="hd"><div class="brand"><span class="dot"></span>PreTrade</div><div class="chev">&#9662;</div></div>
        <div class="err">Enter a collateral amount to see what this trade costs.</div>`;
      bindHeader();
      return;
    }

    const r = assess(trade, state.price, readVenueLiquidation());
    const sample = state.priceSample ? " &middot; price approximated" : "";
    const ratio = r.slipUsd > 0 ? (r.fundingDay / r.slipUsd) : 0;

    panel.innerHTML = `
      <div class="hd"><div class="brand"><span class="dot"></span>PreTrade</div><div class="chev">&#9662;</div></div>
      <div class="body">
        <div class="row"><span class="k">Liquidation</span><span class="v amber">${usd(r.liq)}<span class="n">${r.distance.toFixed(1)}% away &middot; venue</span></span></div>
        <div class="row"><span class="k">Funding, per day</span><span class="v">${usd(r.fundingDay)}<span class="n">${state.fundingLive ? "venue rate" : "sample rate"}</span></span></div>
        <div class="row"><span class="k">Slippage, this size</span><span class="v green">${usd(r.slipUsd)}<span class="n">${r.slipPct.toFixed(2)}%</span></span></div>
      </div>
      <div class="say">A ${r.distance.toFixed(1)}% move against you closes this. Funding costs ${ratio >= 2 ? ratio.toFixed(0) + "&times; the slippage you pay to get in" : "less than your entry cost"}.</div>
      <div class="ft">
        <div class="sum">${trade.market} &middot; ${trade.leverage}&times; &middot; ${usd(r.collateral)} collateral &middot; ${usd(r.notional)} notional${sample}</div>
        <div class="row"><span>maths, not advice</span><a href="${analysisUrl(trade, r)}" target="_blank" rel="noreferrer">full analysis &nearr;</a></div>
      </div>
    `;
    bindHeader();
  }

  function bindHeader() {
    const hd = panel.querySelector(".hd");
    if (hd) hd.onclick = () => { state.open = !state.open; render(); };
  }

  // ---------- wiring ----------

  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(render, 200);
  }

  document.addEventListener("input", schedule, true);
  document.addEventListener("change", schedule, true);
  new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["value"] });

  (async () => {
    await getFunding();
    state.price = await getPrice();
    state.priceAt = Date.now();
    render();
    setInterval(async () => {
      await getFunding();
      state.price = await getPrice();
      state.priceAt = Date.now();
      render();
    }, 30000);
  })();
})();
