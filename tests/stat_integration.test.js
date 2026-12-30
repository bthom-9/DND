/* THE HOLLOW CROWN — CROSS-SYSTEM STAT INTEGRATION TEST SUITE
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
  require(path.join(ROOT, "crafting_affixes.js"))(HC);
  require(path.join(ROOT, "companion_arcs.js"))(HC);
  require(path.join(ROOT, "dungeon_delve.js"))(HC);
  require(path.join(ROOT, "stat_integration.js"))(HC);
  return HC;
}

console.log("Running Hollow Crown Stat Integration tests...");

test("HTML, companion_arcs, dungeon_delve, and sw.js wire stat_integration.js at v38+", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  assert(html.includes("./stat_integration.js"));
  assert(html.includes("HC.stats.acBonus(S)"));
  assert(html.includes("HC.stats.summaryHtml(S)"));

  const dd = fs.readFileSync(path.join(ROOT, "dungeon_delve.js"), "utf8");
  assert(dd.includes("HC.stats.lightDrainMod"));

  const ca = fs.readFileSync(path.join(ROOT, "companion_arcs.js"), "utf8");
  assert(ca.includes("HC.stats.canAdvanceArc"));

  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(/hollow-crown-v(3[8-9]|[4-9][0-9])/.test(sw));
  assert(sw.includes("stat_integration.js"));
});

test("crafted weapon bonus, broken penalty, AC bonus, and relic checks compute accurately", () => {
  const HC = makeHC();
  const s = {
    at: "Emberford",
    items: ["Signet of the Cold Mound", "Charter of the Ash Watch", "Phosphor Fang Pendant"],
    fight: { key: "bandit" },
    core: {
      inventory: {},
      npcs: {},
      flags: { "arc:bram:complete": true, "arc:sera:complete": true },
      craftedGear: [],
      delve: { active: true, inDarkness: true },
      delveRelics: {}
    }
  };

  const blade = HC.items.createItem("Masterwork Blade", "masterwork", "keen");
  const cloak = HC.items.createItem("Shadow Cloak", "masterwork", "wardens");
  s.core.craftedGear.push(cloak, blade);

  assert.strictEqual(HC.stats.weaponBonus(s), 2); // +1 masterwork + +1 keen
  assert.strictEqual(HC.stats.acBonus(s), 3);     // +1 wardens + +1 bram + +1 signet in dark
  assert.strictEqual(HC.stats.checkBonus(s, "crowbar"), 0); // +2 Charter - 2 darkness
  assert.strictEqual(HC.stats.lightDrainMod(s), -6); // -3 Phosphor - 3 Sera

  // Broken weapon applies -2 penalty
  blade.durability = 0;
  assert.strictEqual(HC.stats.weaponBonus(s), -2);
});

test("delve moveTo applies lightDrainMod and combat:ended degrades active gear", () => {
  const HC = makeHC();
  const s = {
    at: "Emberford",
    day: 1,
    hp: 30,
    max: 30,
    items: ["Phosphor Fang Pendant"],
    core: {
      inventory: {},
      npcs: {},
      flags: { "arc:sera:complete": true },
      craftedGear: [HC.items.createItem("Masterwork Blade", "masterwork", "keen")]
    }
  };
  const d = HC.delve.start(s, { seed: "light-mod", biome: "cavern", tiers: 3 });
  const nextId = HC.delve.adjacentIds(d, d.currentId)[0];
  HC.delve.moveTo(s, nextId);
  // Base 12 - 6 mod = 6 light cost -> 94%
  assert.strictEqual(d.light, 94);

  const beforeDur = s.core.craftedGear[0].durability;
  globalThis.S = s;
  try {
    HC.bus.emit("combat:ended", { key: "bandit" });
    assert.strictEqual(s.core.craftedGear[0].durability, beforeDur - 4);
  } finally {
    delete globalThis.S;
  }
});

test("arc gating requires matching place and trust; auto-banter triggers cleanly", () => {
  const HC = makeHC();
  const s = {
    at: "Emberford",
    pal: "Lyra",
    world: { weather: "Storm" },
    core: { inventory: {}, npcs: {}, flags: {}, companions: { lyra: { status: "active" }, bram: { status: "active" } } }
  };
  // Lyra Ch 1 is in Port Gilden, trust >= 1
  assert.strictEqual(HC.stats.canAdvanceArc(s, "lyra").ok, false);
  assert(HC.stats.canAdvanceArc(s, "lyra").reason.includes("Port Gilden"));

  s.at = "Port Gilden";
  assert.strictEqual(HC.stats.canAdvanceArc(s, "lyra").ok, false);
  assert(HC.stats.canAdvanceArc(s, "lyra").reason.includes("trust"));

  HC.npcs.setTrust(s, "Lyra", 2, "helped");
  assert.strictEqual(HC.stats.canAdvanceArc(s, "lyra").ok, true);

  const b = HC.stats.maybeBanter(s, "camp");
  assert(b && b.lines.length === 2);
});

console.log(`\nAll ${passed} Stat Integration test(s) passed.`);
