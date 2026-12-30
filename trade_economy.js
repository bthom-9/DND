/* THE HOLLOW CROWN — MATERIAL GATHERING & LIVING TRADE ECONOMY
 * Connects HC.supplyChain, HC.scars, HC.crafting, and HC.delve into a real
 * gather -> trade -> craft -> repair loop with dynamic arbitrage pricing.
 */
(function (root, factory) {
  const attach = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = attach;
  }
  if (typeof window !== "undefined" && window.HC) {
    attach(window.HC);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const BASE_PRICES = {
    ore: 6,
    iron: 9,
    stone: 5,
    herbs: 5,
    wood: 4,
    salt: 6,
    silk: 12,
    food: 4
  };

  const BIOME_DROPS = {
    barrow:  { stone: 2, iron: 1, salt: 1 },
    ruin:    { wood: 2, iron: 1, ore: 1 },
    cavern:  { ore: 2, stone: 1, herbs: 1 },
    sanctum: { salt: 2, silk: 1, herbs: 1 }
  };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureMats(s) {
    s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
    if (!s.core.materials || typeof s.core.materials !== "object") s.core.materials = {};
    return s.core.materials;
  }

  function attachTrade(HC) {
    if (!HC || !HC.bus) return HC;

    function localExports(place) {
      if (HC.supplyChain && HC.supplyChain.EXPORTS && HC.supplyChain.EXPORTS[place]) {
        return HC.supplyChain.EXPORTS[place];
      }
      return [];
    }

    function materialPrice(s, place, mat) {
      const base = BASE_PRICES[mat];
      if (!base) return 0;
      const isExport = localExports(place).includes(mat);
      let price = base * (isExport ? 0.75 : 1.3);

      if (HC.supplyChain && typeof HC.supplyChain.pricePenalty === "function") {
        price *= HC.supplyChain.pricePenalty(s, place);
      }
      if (HC.scars && typeof HC.scars.status === "function") {
        const sc = HC.scars.status(s, place);
        if (sc === "Flourishing") price *= 0.9;
        else if (sc === "Scarred") price *= 1.2;
      }
      return Math.max(1, Math.round(price));
    }

    function buyMaterial(s, place, mat, qty) {
      const amount = Math.max(1, Number(qty) || 1);
      if (!BASE_PRICES[mat]) return { ok: false, error: "Unknown material." };
      const unit = materialPrice(s, place, mat);
      const total = unit * amount;
      if ((Number(s.gold) || 0) < total) return { ok: false, error: "Not enough gold." };

      s.gold -= total;
      const mats = ensureMats(s);
      mats[mat] = (mats[mat] || 0) + amount;
      HC.bus.emit("trade:bought", { place, mat, qty: amount, total });
      return { ok: true, mat, qty: amount, unit, total, owned: mats[mat] };
    }

    function sellMaterial(s, place, mat, qty) {
      const amount = Math.max(1, Number(qty) || 1);
      const mats = ensureMats(s);
      if ((mats[mat] || 0) < amount) return { ok: false, error: `Not enough ${mat} to sell.` };

      const isExport = localExports(place).includes(mat);
      // Exporting towns pay less for goods they already produce; importing towns pay much more
      const unit = Math.max(1, Math.round(materialPrice(s, place, mat) * (isExport ? 0.65 : 0.85)));
      const total = unit * amount;

      mats[mat] -= amount;
      s.gold = (Number(s.gold) || 0) + total;
      HC.bus.emit("trade:sold", { place, mat, qty: amount, total });
      return { ok: true, mat, qty: amount, unit, total, owned: mats[mat] };
    }

    function awardDelveMaterials(s, biome) {
      const drops = BIOME_DROPS[biome] || BIOME_DROPS.barrow;
      const mats = ensureMats(s);
      const gained = {};
      Object.entries(drops).forEach(([mat, n]) => {
        mats[mat] = (mats[mat] || 0) + n;
        gained[mat] = n;
      });
      return gained;
    }

    function renderMarketHtml(s, place) {
      if (!s || !place) return "";
      const mats = ensureMats(s);
      const exportsList = localExports(place);
      const rows = Object.keys(BASE_PRICES).map((m) => {
        const buyP = materialPrice(s, place, m);
        const sellP = Math.max(1, Math.round(buyP * (exportsList.includes(m) ? 0.65 : 0.85)));
        const owned = mats[m] || 0;
        const tag = exportsList.includes(m) ? " (Local export)" : "";
        const sellBtn = owned > 0
          ? ` <button type="button" onclick="if(window.HC&&HC.trade){HC.trade.sellMaterial(S,'${esc(place)}','${m}',1);if(typeof save==='function')save();if(typeof draw==='function')draw();}">Sell (${sellP} gp)</button>`
          : "";
        return `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:3px 0;font-size:.86rem">
          <span style="min-width:128px"><b>${esc(m)}</b>${tag} · own ${owned}</span>
          <button type="button" onclick="if(window.HC&&HC.trade){HC.trade.buyMaterial(S,'${esc(place)}','${m}',1);if(typeof save==='function')save();if(typeof draw==='function')draw();}">Buy (${buyP} gp)</button>${sellBtn}
        </div>`;
      }).join("");

      return `<section data-hc-market="1" style="margin-top:10px;padding:10px;border:1px solid var(--line,#444);border-radius:8px">
        <h3>Regional Trade Goods</h3>
        ${rows}
      </section>`;
    }

    function renderMapLedgerHtml(s) {
      if (!s || !HC.supplyChain || !HC.supplyChain.EXPORTS) return "";
      const entries = Object.entries(HC.supplyChain.EXPORTS)
        .filter(([town]) => !HC.live || HC.live.isRegionVisible(s, town))
        .map(([town, goods]) => {
          const pm = HC.supplyChain.pricePenalty(s, town);
          const strain = pm > 1.01 ? ` · <b>+${Math.round((pm - 1) * 100)}% shortage</b>` : "";
          return `<p class="dim" style="margin:2px 0;font-size:.84rem"><b>${esc(town)}</b>: exports ${esc(goods.join(", "))}${strain}</p>`;
        }).join("");
      if (!entries) return "";
      return `<section data-hc-trade-ledger="1" style="margin-top:10px;padding:8px 10px;border:1px solid var(--line,#444);border-radius:8px">
        <h3 style="margin:0 0 4px">Trade Routes & Shortages</h3>
        ${entries}
      </section>`;
    }

    // Automatically grant crafting materials when extracting from a dungeon delve
    HC.bus.on("delve:extracted", (evt) => {
      const liveS = (typeof S !== "undefined" && S) ? S : ((typeof globalThis !== "undefined" && globalThis.S) ? globalThis.S : null);
      if (!liveS) return;
      const biome = (liveS.core && liveS.core.delve && liveS.core.delve.biome) || (evt && evt.biome) || "barrow";
      awardDelveMaterials(liveS, biome);
    });

    HC.trade = {
      BASE_PRICES,
      BIOME_DROPS,
      localExports,
      materialPrice,
      buyMaterial,
      sellMaterial,
      awardDelveMaterials,
      renderMarketHtml,
      renderMapLedgerHtml
    };

    return HC;
  }

  return attachTrade;
});
