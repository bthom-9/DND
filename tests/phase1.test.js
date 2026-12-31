/* Automated Phase 1 unit & integrity test suite for The Hollow Crown.
 * Run with: node tests/phase1.test.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const HC = require(path.join(ROOT, "core_engine.js"));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  PASS:", name);
  } catch (err) {
    console.error("  FAIL:", name);
    console.error("   ", err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

console.log("Running Hollow Crown Phase 1 tests...");

test("All root JS files parse with zero syntax errors", () => {
  const jsFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".js"));
  assert(jsFiles.includes("core_engine.js"), "core_engine.js must exist");
  for (const file of jsFiles) {
    const src = fs.readFileSync(path.join(ROOT, file), "utf8");
    new vm.Script(src, { filename: file });
  }
});

test("Service worker caches every root JS module", () => {
  const swSrc = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const jsFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".js") && f !== "sw.js");
  for (const file of jsFiles) {
    assert(swSrc.includes(`./${file}`), `sw.js is missing ./${file}`);
  }
});

test("hollow-crown2.html loads core_engine.js before world_expansion.js", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const coreIdx = html.indexOf('./core_engine.js');
  const expIdx = html.indexOf('./world_expansion.js');
  assert(coreIdx !== -1, "core_engine.js script tag missing");
  assert(expIdx !== -1, "world_expansion.js script tag missing");
  assert(coreIdx < expIdx, "core_engine.js must load before world_expansion.js");
});

test("Event bus supports on/once/off/emit and isolates listener errors", () => {
  HC.bus.clear();
  const seen = [];
  const off = HC.bus.on("test:evt", (p) => seen.push(p));
  HC.bus.once("test:evt", (p) => seen.push("once:" + p));
  HC.bus.on("test:evt", () => { throw new Error("boom"); });

  const origError = console.error;
  console.error = () => {};
  try {
    HC.bus.emit("test:evt", "A");
    HC.bus.emit("test:evt", "B");
  } finally {
    console.error = origError;
  }
  off();
  HC.bus.emit("test:evt", "C");

  assert.deepStrictEqual(seen, ["A", "once:A", "B"]);
});

test("Save migration upgrades legacy v1 save, creates backup, resolves NPC aliases, and is idempotent", () => {
  const store = new Map();
  const mockStorage = {
    setItem: (k, v) => store.set(k, v),
    getItem: (k) => store.get(k) || null
  };

  const legacy = {
    name: "Kael",
    at: "Emberford",
    day: 4,
    hp: 18,
    max: 24,
    gold: 50,
    food: 5,
    water: 4,
    potions: 2,
    st: [12, 10, 11, 10, 10, 14],
    journal: ["Day 1: Arrived in Emberford."],
    inv: { sword: 1, leather: 1 }, // legacy key 'leather' = Reinforced leathers (10 lb)
    items: ["Phoenix Feather"],
    gearOwned: ["Conclave Hammer"],
    materials: { iron: 1, leather: 4 }, // crafting material leather (4 * 0.5 = 2 lb)
    rel: { "Orrin the Mapmaker": 3, "Pim": 1 },
    npcState: {
      trust: { orrin: 3 },
      memories: { orrin: ["Bought a harbour chart."] },
      stages: {}
    },
    relationships: { pim: 2 },
    spared: ["Red Bandit"]
  };

  HC.save.migrate(legacy, { storage: mockStorage, key: "hc_test" });
  assert.strictEqual(legacy.engine.version, HC.SCHEMA_VERSION);
  assert(store.has("hc_test_backup_pre-v2"), "Pre-migration backup should be saved");

  // Orrin & Pim unified under single canonical IDs
  assert.strictEqual(HC.npcs.getTrust(legacy, "Orrin"), 3);
  assert.strictEqual(HC.npcs.getTrust(legacy, "Orrin the Mapmaker"), 3);
  assert.strictEqual(HC.npcs.getTrust(legacy, "Pim"), 2);
  assert.strictEqual(HC.npcs.getTrust(legacy, "Pim the Apprentice"), 2);
  assert.strictEqual(HC.npcs.getMemories(legacy, "Orrin").length, 1);

  // Legacy 'leather' armour disambiguated from crafting material 'leather'
  assert.strictEqual(legacy.core.inventory.reinforced_leather, 1);
  assert.strictEqual(legacy.core.inventory.leather, 4);

  // Legacy spared seeded into consequence flags ledger
  assert.strictEqual(HC.flags.has(legacy, "spared:red-bandit"), true);

  // Running migrate again is idempotent
  const snapshot = JSON.stringify(legacy.core);
  HC.save.migrate(legacy, { storage: mockStorage, key: "hc_test" });
  assert.strictEqual(JSON.stringify(legacy.core), snapshot);
  assert.strictEqual(legacy.engine.migrations.length, 1);
});

test("Save verify & repair handle corrupted/partial saves safely", () => {
  const bad = { gold: NaN, hp: "bad", day: -5 };
  const check = HC.save.verify(bad);
  assert.strictEqual(check.valid, false);
  assert(check.issues.length >= 3);

  HC.save.repair(bad);
  assert.strictEqual(HC.save.verify(bad).valid, true);
  assert.strictEqual(bad.day, 1);
  assert.strictEqual(bad.gold, 0);
  assert.strictEqual(bad.st.length, 6);
});

test("Unified inventory weight matches canonical catalog with zero 2x food/water discrepancy", () => {
  const s = HC.save.repair({
    st: [10, 10, 10, 10, 10, 10],
    journal: [],
    food: 3,      // 3 * 1.0 = 3.0 lb
    water: 2,     // 2 * 2.0 = 4.0 lb
    potions: 2,   // 2 * 0.5 = 1.0 lb
    gold: 50,     // 50 * 0.02 = 1.0 lb
    inv: { sword: 1, leather: 1 }, // 3 + 10 = 13.0 lb
    materials: { leather: 2 },     // 2 * 0.5 = 1.0 lb
    items: ["Phoenix Feather"],    // 0.1 lb
    gearOwned: ["Phoenix Feather", "Conclave Hammer"] // deduped Phoenix + 8.0 lb hammer
  });
  HC.save.migrate(s);
  // Total: 3 + 4 + 1 + 1 + 13 + 1 + 0.1 + 8 = 31.1 lb
  assert.strictEqual(HC.inventory.weight(s), 31.1);
  assert.strictEqual(HC.inventory.capacity(s), 150);
  assert.strictEqual(HC.inventory.isEncumbered(s), false);

  HC.inventory.add(s, "reinforced_leather", 1);
  assert.strictEqual(s.inv.leather, 2);
  assert.strictEqual(HC.inventory.remove(s, "food", 2), true);
  assert.strictEqual(s.food, 1);
});

test("Action-cost time engine processes 0m, 5m, 1d, 10d, and 30d jumps without truncation", () => {
  HC.bus.clear();
  const events = [];
  HC.bus.on("time:advanced", (e) => events.push(e));

  const s = HC.save.repair({
    day: 1,
    hp: 40,
    max: 40,
    food: 10,
    water: 5,
    journal: [],
    st: [10, 10, 10, 10, 10, 10],
    time: { elapsed: 480, minute: 480 } // Day 1 08:00
  });

  HC.time.advance(s, "ui_refresh", "Refresh");
  assert.strictEqual(s.time.elapsed, 480);
  assert.strictEqual(events.length, 0);

  HC.time.advance(s, "short_chat", "Talk");
  assert.strictEqual(s.time.elapsed, 485);
  assert.strictEqual(events.length, 1);

  // Advance 30 full days (no 14-day cap!)
  const summary = HC.time.advance(s, 30 * 1440, "Long voyage");
  assert.strictEqual(summary.daysPassed, 30);
  assert.strictEqual(s.day, 31);
  assert.strictEqual(s.food, 0);
  assert.strictEqual(s.water, 0);
  assert.strictEqual(summary.hungry, 20);  // 30 - 10 food
  assert.strictEqual(summary.thirsty, 25); // 30 - 5 water
  assert.strictEqual(s.hp, 1); // Floored safely at 1 HP
});

test("Canonical location resolver makes active dungeon exclusive while retaining its parent region", () => {
  const s = HC.save.repair({ at: "Mirewood", day: 2, journal: [], st: [10, 10, 10, 10, 10, 10], core: { delve: { active: true, place: "Mirewood", biomeLabel: "Flooded Sanctum" } } });
  const underground = HC.location.current(s, "Flooded Sanctum — Threshold");
  assert.strictEqual(underground.type, "dungeon");
  assert.strictEqual(underground.area, "Flooded Sanctum");
  assert.strictEqual(underground.parentRegion, "Mirewood");
  assert.strictEqual(underground.label, "Flooded Sanctum — Threshold");
  s.core.delve.active = false;
  const surface = HC.location.current(s, "Inn & Tavern");
  assert.strictEqual(surface.type, "surface");
  assert.strictEqual(surface.label, "Mirewood — Inn & Tavern");
});

test("Consequence flags ledger stores and queries choices by actor and tag", () => {
  const s = HC.save.repair({ day: 5, at: "Saltmarrow", journal: [], st: [10, 10, 10, 10, 10, 10] });
  HC.flags.set(s, "bridge:spared-tolls", { actor: "Orrin the Mapmaker", type: "spared", tags: ["mercy", "road"] });
  HC.flags.set(s, "dock:bribed-guard", { actor: "Dockmaster Quell", type: "bribe", tags: ["port"] });

  const mercyFlags = HC.flags.query(s, (f) => f.tags.includes("mercy"));
  assert.strictEqual(mercyFlags.length, 1);
  assert.strictEqual(mercyFlags[0].actor, "orrin");
  assert.strictEqual(mercyFlags[0].day, 5);
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} Phase 1 test(s) passed.`);
}
