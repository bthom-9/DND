/* THE HOLLOW CROWN — MATERIAL GATHERING & LIVING TRADE ECONOMY TEST SUITE
 */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("  PASS:", name);
}

function makeHC() {
  const corePath = require.resolve(path.join(ROOT, "core_engine.js"));
  delete require.cache[corePath];
  const HC = require(corePath);
  require(path.join(ROOT, "aaa_world_sim.js"))(HC);
  require(path.join(ROOT, "crafting_affixes.js"))(HC);
  require(path.join(ROOT, "trade_economy.js"))(HC);
  return HC;
}

console.log("Running Hollow Crown Trade Economy tests...");

test("HTML, economy.js, and sw.js wire trade_economy.js at v39+", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  assert(html.includes("./trade_economy.js"));
  assert(html.includes("HC.trade.renderMapLedgerHtml(S)"));

  const eco = fs.readFileSync(path.join(ROOT, "economy.js"), "utf8");
  assert(eco.includes("HC.trade.renderMarketHtml(S,at)"));

  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(/hollow-crown-v(39|[4-9][0-9])/.test(sw));
  assert(sw.includes("trade_economy.js"));
});

test("export vs import pricing responds to supply stress and regional scars", () => {
  const HC = makeHC();
  const s = { day: 1, gold: 100, core: { inventory: {}, npcs: {}, flags: {} } };

  // Khaz Morun exports ore; Port Gilden does not
  const exportP = HC.trade.materialPrice(s, "Khaz Morun", "ore");
  const importP = HC.trade.materialPrice(s, "Port Gilden", "ore");
  assert(exportP < importP, `Export price (${exportP}) must be cheaper than import price (${importP})`);

  // Scarred region raises price
  HC.scars.adjust(s, "Port Gilden", -3);
  const scarredP = HC.trade.materialPrice(s, "Port Gilden", "ore");
  assert(scarredP > importP, `Scarred price (${scarredP}) should exceed stable (${importP})`);
});

test("buyMaterial, sellMaterial, and delve:extracted auto-drops feed crafting", () => {
  const HC = makeHC();
  const s = { day: 1, gold: 50, core: { inventory: {}, npcs: {}, flags: {}, delve: { biome: "cavern" } } };

  const b = HC.trade.buyMaterial(s, "Khaz Morun", "iron", 2);
  assert.strictEqual(b.ok, true);
  assert.strictEqual(s.core.materials.iron, 2);
  assert(s.gold < 50);

  const sell = HC.trade.sellMaterial(s, "Port Gilden", "iron", 1);
  assert.strictEqual(sell.ok, true);
  assert.strictEqual(s.core.materials.iron, 1);

  globalThis.S = s;
  try {
    HC.bus.emit("delve:extracted", { biome: "cavern" });
    assert(s.core.materials.ore >= 2);
    assert(s.core.materials.stone >= 1);
  } finally {
    delete globalThis.S;
  }

  assert(HC.trade.renderMarketHtml(s, "Khaz Morun").includes('data-hc-market="1"'));
  assert(HC.trade.renderMapLedgerHtml(s).includes('data-hc-trade-ledger="1"'));
});

console.log(`\nAll ${passed} Trade Economy test(s) passed.`);
