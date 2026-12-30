/* THE HOLLOW CROWN — CRAFTING, COMPANION ARCS & ATMOSPHERE v1 TEST SUITE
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
  require(path.join(ROOT, "companion_arcs.js"))(HC);
  require(path.join(ROOT, "atmosphere_fx.js"))(HC);
  return HC;
}

console.log("Running Hollow Crown Systems v1 tests...");

test("hollow-crown2.html loads all 3 new modules and sw.js caches at v37+", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  ["./crafting_affixes.js", "./companion_arcs.js", "./atmosphere_fx.js"].forEach((s) => {
    assert(html.includes(s), `Missing script ${s}`);
  });
  assert(html.includes("HC.crafting.renderPanelHtml(S)"));
  assert(html.includes("HC.arcs.renderPanelHtml(S)"));
  assert(html.includes("HC.atmosphere.renderInteriorHeader(S"));
  assert(html.includes("HC.atmosphere.renderSeasonalParticles(S)"));

  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(/hollow-crown-v(3[7-9]|[4-9][0-9])/.test(sw));
  ["crafting_affixes.js", "companion_arcs.js", "atmosphere_fx.js"].forEach((f) => {
    assert(sw.includes(f), `sw.js must cache ${f}`);
  });
});

test("HC.items rarity, affixes, durability degrade/repair, and HC.crafting recipes", () => {
  const HC = makeHC();
  const item = HC.items.createItem("Longsword", "masterwork", "keen");
  assert.strictEqual(item.name, "Keen Longsword");
  assert.strictEqual(item.statBonus, 1);
  assert.strictEqual(HC.items.conditionLabel(item.durability, item.maxDurability), "Pristine");
  HC.items.degrade(item, 50);
  assert.strictEqual(HC.items.conditionLabel(item.durability, item.maxDurability), "Cracked");
  HC.items.repair(item, 50);
  assert.strictEqual(item.durability, item.maxDurability);

  const s = { hp: 20, max: 30, core: { inventory: {}, npcs: {}, flags: {} } };
  assert.strictEqual(HC.crafting.canCraft(s, "mw_blade"), false);
  HC.crafting.addMaterial(s, "iron", 2);
  HC.crafting.addMaterial(s, "wood", 1);
  assert.strictEqual(HC.crafting.canCraft(s, "mw_blade"), true);
  const res = HC.crafting.craft(s, "mw_blade", "wardens");
  assert.strictEqual(res.ok, true);
  assert(res.item.name.includes("Warden's"));
  assert(HC.crafting.renderPanelHtml(s).includes('data-hc-crafting="1"'));
});

test("HC.arcs 3-chapter progression, completion flag/perk, and HC.banter lookup", () => {
  const HC = makeHC();
  const s = { core: { inventory: {}, npcs: {}, flags: {} } };
  const p1 = HC.arcs.getProgress(s, "lyra");
  assert.strictEqual(p1.chapter, 1);
  assert.strictEqual(HC.arcs.advance(s, "lyra").chapter, 2);
  assert.strictEqual(HC.arcs.advance(s, "lyra").chapter, 3);
  const done = HC.arcs.advance(s, "lyra", "mercy");
  assert.strictEqual(done.completed, true);
  assert(done.perk.includes("Lockpick"));
  assert(HC.flags.has(s, "arc:lyra:complete"));

  const b = HC.banter.get(["lyra", "bram"], "camp");
  assert(b && b.lines.length === 2);
  assert(HC.arcs.renderPanelHtml(s).includes('data-hc-arcs="1"'));
});

test("HC.atmosphere renders pixel interior headers and seasonal map particles", () => {
  const HC = makeHC();
  const s = { at: "Emberford", day: 90, world: { weather: "Storm" }, core: { inventory: {}, npcs: {}, flags: {} } };
  const hdr = HC.atmosphere.renderInteriorHeader(s, "tavern");
  assert(hdr.includes('data-hc-interior="tavern"'));
  assert(hdr.includes("Winter"));
  assert(hdr.includes("Storm"));

  const pts = HC.atmosphere.renderSeasonalParticles(s);
  assert(pts.includes('data-hc-particles="winter"'));
  assert(pts.includes("Snowfall"));
});


test("HC.atmosphere.detectSceneType adapts to active delve, fight, road, and tavern", () => {
  const HC = makeHC();
  assert.strictEqual(HC.atmosphere.detectSceneType({ core: { delve: { active: true } } }), "ruin");
  assert.strictEqual(HC.atmosphere.detectSceneType({ fight: { key: "bandit" } }), "ruin");
  assert.strictEqual(HC.atmosphere.detectSceneType({ world: { onRoad: true } }), "road");
  assert.strictEqual(HC.atmosphere.detectSceneType({ at: "Emberford" }), "tavern");
  assert.strictEqual(typeof HC.atmosphere.prefersReducedMotion(), "boolean");
});
console.log(`\nAll ${passed} Systems v1 test(s) passed.`);
