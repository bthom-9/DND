/* Automated Phase 4 unit & integration test suite for The Hollow Crown.
 * Run with: node tests/phase4.test.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HC = require(path.join(ROOT, "core_engine.js"));
require(path.join(ROOT, "phase2_world.js"))(HC);
require(path.join(ROOT, "phase3_gameplay.js"))(HC);
require(path.join(ROOT, "phase4_polish.js"))(HC);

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

function seededState() {
  const s = HC.save.repair({
    name: "Aria",
    at: "Emberford",
    day: 4,
    hp: 24,
    max: 24,
    gold: 60,
    food: 8,
    water: 8,
    st: [10, 10, 10, 10, 10, 10],
    journal: ["Day 1: Reached Emberford.", "Day 3: Heard thunder over the ford."],
    time: { elapsed: 3 * 1440 + 1260, minute: 1260 } // Day 4 21:00 (Evening)
  });
  HC.save.migrate(s);
  HC.quests.start(s, { id: "q_harbour", title: "Harbour Audit", place: "Port Gilden", deadlineDays: 4 });
  HC.flags.set(s, "spared:red-bandit", { actor: "Red Bandit", type: "spared", tags: ["mercy"] });
  HC.npcs.setTrust(s, "Orrin", 2, "Returned his lost map.");
  HC.world.spawnEvent(s, "Emberford", "festival", 4, 2);
  HC.rumours.add(s, { origin: "Saltmarrow", text: "Smugglers moved a crate under the pier." });
  return s;
}

console.log("Running Hollow Crown Phase 4 tests...");

test("Load order is core_engine -> phase2_world -> phase3_gameplay -> phase4_polish -> world_expansion", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const idx = [
    "./core_engine.js",
    "./phase2_world.js",
    "./phase3_gameplay.js",
    "./phase4_polish.js",
    "./world_expansion.js"
  ].map((p) => html.indexOf(p));
  idx.forEach((v, i) => assert(v !== -1, `Missing script at index ${i}`));
  for (let i = 1; i < idx.length; i++) {
    assert(idx[i - 1] < idx[i], `Script ordering violation at index ${i}`);
  }
});

test("Unified Campaign Book aggregates and filters across quests, flags, NPCs, rumours, events & journal", () => {
  const s = seededState();
  const all = HC.codex.buildEntries(s);
  const cats = new Set(all.map((e) => e.category));
  ["quest", "flag", "npc", "rumour", "event", "journal"].forEach((c) => assert(cats.has(c), `Missing category ${c}`));

  const harbour = HC.codex.filter(s, { query: "harbour" });
  assert.strictEqual(harbour.length, 1);
  assert.strictEqual(harbour[0].category, "quest");

  const salt = HC.codex.filter(s, { place: "Saltmarrow" });
  assert(salt.some((e) => e.category === "rumour"));

  const html = HC.codex.renderHTML(s, { query: "", category: "all" });
  assert(html.includes("Campaign Book"));
  assert(html.includes("Live World Map Status"));
});

test("Live mapState reports badges for all 12 regions including events & conflicts", () => {
  const s = seededState();
  const regions = HC.mapState.allRegions(s);
  assert.strictEqual(regions.length, 12);
  const ember = regions.find((r) => r.place === "Emberford");
  assert.strictEqual(ember.badge, "Festival");
  assert(ember.openShops >= 1);
});

test("Dynamic ambience profile responds to events, weather, and time of day", () => {
  const s = seededState();
  const fest = HC.ambience.describe(s, "Emberford");
  assert.strictEqual(fest.mood, "Festive");

  s.world.activeEvents = {};
  s.world.weather = "Storm";
  s.time.minute = 23 * 60; // Night
  const storm = HC.ambience.describe(s, "Emberford");
  assert.strictEqual(storm.mood, "Stormy");
  assert.strictEqual(storm.lighting, "Lantern-lit");
});

test("Checksummed save bundle detects tampering and auto-migrates legacy raw v1 saves", () => {
  const s = seededState();
  const bundle = HC.backup.createBundle(s);
  assert.strictEqual(bundle.schemaVersion, HC.SCHEMA_VERSION);

  const okRes = HC.backup.verifyAndParseBundle(JSON.stringify(bundle));
  assert.strictEqual(okRes.ok, true);
  assert.strictEqual(okRes.checksumValid, true);

  // Tamper with payload
  const tampered = JSON.parse(JSON.stringify(bundle));
  tampered.data.gold = 99999;
  const badRes = HC.backup.verifyAndParseBundle(tampered);
  assert.strictEqual(badRes.ok, false);
  assert.strictEqual(badRes.checksumValid, false);
  assert.strictEqual(badRes.save, null);
  assert.strictEqual(badRes.migrated, false);
  assert.strictEqual(tampered.data.gold, 99999, "Rejected bundle payload must not be migrated or mutated.");

  // Bundles without a checksum are not trusted.
  const missingChecksum = JSON.parse(JSON.stringify(bundle));
  delete missingChecksum.checksum;
  const missingRes = HC.backup.verifyAndParseBundle(missingChecksum);
  assert.strictEqual(missingRes.ok, false);
  assert.strictEqual(missingRes.checksumValid, false);
  assert.strictEqual(missingRes.save, null);

  // Legacy raw v1 save auto-migrates cleanly
  const rawV1 = JSON.stringify({ st: [10, 10, 10, 10, 10, 10], journal: [], day: 2, gold: 10 });
  const migRes = HC.backup.verifyAndParseBundle(rawV1);
  assert.strictEqual(migRes.ok, true);
  assert.strictEqual(migRes.migrated, true);
  assert.strictEqual(migRes.save.engine.version, HC.SCHEMA_VERSION);
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} Phase 4 test(s) passed.`);
}
