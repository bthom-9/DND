/* Automated Phase 3 unit & integration test suite for The Hollow Crown.
 * Run with: node tests/phase3.test.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HC = require(path.join(ROOT, "core_engine.js"));
require(path.join(ROOT, "phase2_world.js"))(HC);
require(path.join(ROOT, "phase3_gameplay.js"))(HC);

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

function freshState() {
  const s = HC.save.repair({
    name: "Aria",
    at: "Emberford",
    day: 1,
    hp: 24,
    max: 24,
    gold: 50,
    food: 10,
    water: 10,
    st: [10, 10, 10, 10, 10, 10],
    journal: [],
    inv: { sword: 1 },
    time: { elapsed: 480, minute: 480 }
  });
  HC.save.migrate(s);
  return s;
}

console.log("Running Hollow Crown Phase 3 tests...");

test("Load order is core_engine -> phase2_world -> phase3_gameplay -> world_expansion", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const a = html.indexOf('./core_engine.js');
  const b = html.indexOf('./phase2_world.js');
  const c = html.indexOf('./phase3_gameplay.js');
  const d = html.indexOf('./world_expansion.js');
  assert(a !== -1 && b !== -1 && c !== -1 && d !== -1);
  assert(a < b && b < c && c < d);
});

test("Multi-route pace travel scales duration, risk, weather, and moves player", () => {
  const s = freshState();
  HC.world.ensure(s).weather = "Storm";
  HC.world.spawnEvent(s, "Greyhall", "bandits", 1, 3);

  const fast = HC.travel.plan(s, "Greyhall", "fast");
  const stealth = HC.travel.plan(s, "Greyhall", "stealthy");
  assert(fast.hours < stealth.hours);
  assert(fast.risk > stealth.risk);
  assert.strictEqual(fast.hazard, "bandits");
  assert.strictEqual(HC.travel.plan(s, "Glasshollow", "fast"), null); // no direct road

  const res = HC.travel.execute(s, "Greyhall", "cautious");
  assert.strictEqual(s.at, "Greyhall");
  assert(res.timeSummary.minutes > 0);
});

test("Surface travel is blocked while a dungeon is the current location", () => {
  const s = freshState();
  s.core.delve = { active: true, biomeLabel: "Test Dungeon", currentId: "room_1" };
  const beforeAt = s.at;
  const beforeTime = s.time.elapsed;
  assert.strictEqual(HC.travel.plan(s, "Greyhall", "cautious"), null);
  assert.strictEqual(HC.travel.execute(s, "Greyhall", "cautious"), null);
  assert.strictEqual(s.at, beforeAt);
  assert.strictEqual(s.time.elapsed, beforeTime);
});

test("Travel across midnight advances the living world for every elapsed day", () => {
  const s = freshState();
  s.time.elapsed = 22 * 60;
  s.time.minute = s.time.elapsed % 1440;
  const ticked = [];
  const originalTickDay = HC.world.tickDay;
  HC.world.tickDay = function (day, state, opts) {
    ticked.push(day);
    return originalTickDay.call(this, day, state, opts);
  };
  try {
    const result = HC.travel.execute(s, "Greyhall", "cautious");
    assert.strictEqual(result.timeSummary.daysPassed, 1);
    assert.strictEqual(s.day, 2);
    assert.deepStrictEqual(ticked, [2]);
    assert.strictEqual(s.world.lastDay, 2);
  } finally {
    HC.world.tickDay = originalTickDay;
  }
});

test("Branching quest engine tracks stages, completes with flags, and fails on missed deadlines", () => {
  const s = freshState();
  HC.quests.start(s, {
    id: "q_clear_road",
    title: "Clear the Quarry Road",
    place: "Emberford",
    stages: ["Scout", "Resolve"],
    approaches: ["combat", "negotiation"],
    deadlineDays: 2
  });
  HC.quests.advance(s, "q_clear_road", "negotiation", "Located the leader.");
  assert.strictEqual(HC.quests.get(s, "q_clear_road").stage, 1);

  HC.quests.advance(s, "q_clear_road", "negotiation", "Brokered a truce.");
  assert.strictEqual(HC.quests.get(s, "q_clear_road").status, "completed");
  assert.strictEqual(HC.flags.has(s, "quest:q_clear_road:completed"), true);

  // Overdue quest fails and triggers a shortage in its town
  HC.quests.start(s, { id: "q_late", title: "Late Caravan", place: "Saltmarrow", deadlineDays: 1 });
  s.day = 5;
  const failed = HC.quests.failExpired(s);
  assert.strictEqual(failed.length, 1);
  assert.strictEqual(HC.quests.get(s, "q_late").status, "failed");
  assert.strictEqual(HC.world.eventAt(s, "Saltmarrow").kind, "shortage");
});

test("Companions react to faction/value choices, equip gear, and can depart if loyalty falls", () => {
  const s = freshState();
  HC.companions.ensure(s, "Brannoc");
  HC.companions.ensure(s, "Sefi");

  assert.strictEqual(HC.companions.equip(s, "Brannoc", "sword"), true);
  assert.strictEqual(s.core.companions.brannoc.gear.weapon, "sword");
  assert.strictEqual(HC.inventory.count(s, "sword"), 0);

  const rx = HC.companions.reactToDecision(s, { faction: "conclave", tags: ["craft"], delta: 2, reason: "Supported the guild." });
  const br = rx.find((r) => r.id === "brannoc");
  assert(br && br.loyalty >= 3);

  // Repeated hostile decisions push Sefi out
  HC.companions.reactToDecision(s, { faction: "wardens", tags: ["mercy"], delta: -4, reason: "Betrayed the harbour." });
  HC.companions.reactToDecision(s, { faction: "tidebound", delta: -4, reason: "Seized Tidebound vessels." });
  assert.strictEqual(s.core.companions.sefi.status, "departed");
  assert.strictEqual(HC.flags.has(s, "companion:sefi:departed"), true);
});

test("Tactical combat engine manages round economy, conditions, AI archetypes, and mercy flags", () => {
  const s = freshState();
  const gob = HC.combat.createEncounter("goblin", "Scout Goblin", 2, 10);
  assert.strictEqual(HC.combat.evaluateAI(gob).action, "flee");

  const ogre = HC.combat.createEncounter("ogre", "Stone Ogre", 30, 30);
  HC.combat.applyCondition(ogre, "poisoned", 2);
  HC.combat.startRound(ogre);
  assert.strictEqual(ogre.hp, 28); // 2 poison DoT
  HC.combat.startRound(ogre);
  HC.combat.startRound(ogre); // round 3 -> heavy blow
  assert.strictEqual(HC.combat.evaluateAI(ogre).action, "heavy_blow");

  const bandit = HC.combat.createEncounter("bandit", "Bridge Bandit", 5, 16);
  assert.strictEqual(HC.combat.evaluateAI(bandit).action, "offer_terms");
  HC.combat.resolveMercy(s, bandit, "spare");
  assert.strictEqual(HC.flags.has(s, "spared:bridge-bandit"), true);
});

require("./combat_rules.test.js");

if (!process.exitCode) {
  console.log(`\nAll ${passed} Phase 3 test(s) passed.`);
}
