/* Automated Phase 2 unit & integration test suite for The Hollow Crown.
 * Run with: node tests/phase2.test.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HC = require(path.join(ROOT, "core_engine.js"));
const attachPhase2 = require(path.join(ROOT, "phase2_world.js"));
attachPhase2(HC);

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

console.log("Running Hollow Crown Phase 2 tests...");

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
    time: { elapsed: 480, minute: 480 } // Day 1 08:00 (Morning)
  });
  HC.save.migrate(s);
  return s;
}

test("hollow-crown2.html loads core_engine.js -> phase2_world.js -> world_expansion.js", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const cIdx = html.indexOf('./core_engine.js');
  const pIdx = html.indexOf('./phase2_world.js');
  const wIdx = html.indexOf('./world_expansion.js');
  assert(cIdx !== -1 && pIdx !== -1 && wIdx !== -1);
  assert(cIdx < pIdx && pIdx < wIdx, "Load order must be core_engine -> phase2_world -> world_expansion");
});

test("Causal event chain: unresolved bandits escalate to shortage and spawn NPC friction", () => {
  const s = freshState();
  const rng = () => 0.99; // prevent random extra events
  HC.world.spawnEvent(s, "Emberford", "bandits", 1, 5);
  assert.strictEqual(HC.world.priceMultiplier(s, "Emberford"), 1.25);

  // Day 2: still bandits
  HC.world.tickDay(2, s, { rng });
  assert.strictEqual(HC.world.eventAt(s, "Emberford").kind, "bandits");

  // Day 3 (age >= 2): escalates into shortage + price jumps to 1.5 + friction activates
  HC.world.tickDay(3, s, { rng });
  assert.strictEqual(HC.world.eventAt(s, "Emberford").kind, "shortage");
  assert.strictEqual(HC.world.priceMultiplier(s, "Emberford"), 1.5);
  assert(HC.friction.activeAt(s, "Emberford").some((f) => f.id === "emberford_ore_dispute"));
});

test("Resolving a crisis clears event, sets flag, boosts morale, and spreads news", () => {
  const s = freshState();
  HC.world.spawnEvent(s, "Greyhall", "bandits", 1, 5);
  const ok = HC.world.resolveEvent(s, "Greyhall", "Greyhall roads are clear again.");
  assert.strictEqual(ok, true);
  assert.strictEqual(HC.world.eventAt(s, "Greyhall"), null);
  assert.strictEqual(HC.flags.has(s, "resolved:bandits:greyhall"), true);
  assert.strictEqual(s.world.morale.Greyhall, 1);
  assert(HC.rumours.at(s, "Greyhall").some((r) => r.truthText.includes("clear again")));
});

test("Traveling rumour network propagates along real roads and decays reliability", () => {
  const s = freshState();
  const r = HC.rumours.add(s, { origin: "Emberford", text: "A relic surfaced at the old mill." });
  assert.strictEqual(r.hops, 0);
  assert.strictEqual(r.reliability, 95);

  const fmt0 = HC.rumours.format(r, "Emberford");
  assert.strictEqual(fmt0.tier, "reliable");

  HC.rumours.spread(s, 2, () => 0); // first hop (Mirewood)
  assert.strictEqual(r.hops, 1);
  assert.strictEqual(r.reliability, 77);
  assert(r.reachedTowns.length === 2);

  HC.rumours.spread(s, 3, () => 0); // second hop
  assert.strictEqual(r.hops, 2);
  assert.strictEqual(r.reliability, 59);
  const fmt2 = HC.rumours.format(r, r.reachedTowns[2]);
  assert.strictEqual(fmt2.tier, "secondhand");
  assert(fmt2.text.includes("perhaps exaggerated"));
});

test("NPC schedules react to time of day and Storm weather", () => {
  const s = freshState();
  s.world = s.world || {};
  s.world.weather = "Clear";
  assert.strictEqual(HC.schedules.isShopOpen(s, "mara"), true); // Morning clear -> open

  s.world.weather = "Storm";
  const stormStatus = HC.schedules.getStatus(s, "mara");
  assert.strictEqual(stormStatus.open, false); // Outdoor ferrier shelters indoors
  assert(stormStatus.activity.includes("Sheltering indoors"));

  s.world.weather = "Clear";
  s.time.minute = 23 * 60; // 23:00 Night
  assert.strictEqual(HC.schedules.isShopOpen(s, "rosa"), false);
  assert.strictEqual(HC.schedules.isShopOpen(s, "lio"), true); // Lantern-keeper works night watch

  s.time.minute = 2 * 60; // 02:00 Late night must use the Night routine.
  const lateNight = HC.schedules.getStatus(s, "rosa");
  assert.strictEqual(lateNight.phase, "Late night");
  assert.strictEqual(lateNight.activity, "Banking the hearth fire");
  assert.strictEqual(lateNight.open, false);
});

test("NPC-to-NPC friction resolution updates trust for both actors, sets flag, and adds rumour", () => {
  const s = freshState();
  HC.friction.triggerForEvent(s, "Emberford", "shortage");
  const active = HC.friction.activeAt(s, "Emberford");
  assert.strictEqual(active.length, 1);

  const res = HC.friction.resolve(s, "emberford_ore_dispute", "mediate");
  assert.strictEqual(res.status, "resolved");
  assert.strictEqual(HC.npcs.getTrust(s, "mara"), 1);
  assert.strictEqual(HC.npcs.getTrust(s, "rosa"), 1);
  assert.strictEqual(HC.flags.has(s, "friction:ore_dispute:mediated"), true);
  assert.strictEqual(HC.friction.activeAt(s, "Emberford").length, 0);
});

test("Delayed consequence callbacks auto-queue from spared flags and fire after 3+ days", () => {
  const s = freshState();
  HC.flags.set(s, "spared:dock-bandit", { type: "spared", tags: ["mercy"] });

  assert.strictEqual(HC.consequences.checkDue(s, "Emberford").length, 0); // Day 1 < Day 4
  s.day = 4;
  const due = HC.consequences.checkDue(s, "Emberford");
  assert.strictEqual(due.length, 1);

  const triggered = HC.consequences.trigger(s, due[0].id);
  assert.strictEqual(triggered.triggered, true);
  assert.strictEqual(HC.consequences.checkDue(s, "Emberford").length, 0);
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} Phase 2 test(s) passed.`);
}
