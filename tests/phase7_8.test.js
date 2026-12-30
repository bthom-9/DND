/* Automated Phase 7 & Phase 8 unit and integration test suite.
 * Run with: node tests/phase7_8.test.js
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
require(path.join(ROOT, "names.js"))(HC);
require(path.join(ROOT, "phase5_unify.js"))(HC);
require(path.join(ROOT, "phase6_progression.js"))(HC);
require(path.join(ROOT, "phase7_narrative.js"))(HC);
require(path.join(ROOT, "phase8_ux_audio.js"))(HC);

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
    cls: "Bard",
    lv: 3,
    xp: 900,
    hp: 22,
    max: 22,
    at: "Emberford",
    day: 2,
    gold: 80,
    st: [10, 12, 12, 14, 10, 16],
    journal: [],
    time: { elapsed: 1440 + 600, minute: 600 }
  });
  HC.save.migrate(s);
  return s;
}

console.log("Running Hollow Crown Phase 7 & 8 tests...");

test("Load order puts phase7_narrative and phase8_ux_audio before world_expansion", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const idx = ["./phase6_progression.js", "./phase7_narrative.js", "./phase8_ux_audio.js", "./world_expansion.js"].map((p) => html.indexOf(p));
  idx.forEach((v, i) => assert(v !== -1, `Missing script ${i}`));
  for (let i = 1; i < idx.length; i++) assert(idx[i - 1] < idx[i]);
});

test("Phase 7: Clue Board tracks keywords across sources and awards XP on deduction", () => {
  const s = freshState();
  s.journal.push("Day 2: Found an ash ledger hidden inside the quarry.");
  const evals = HC.clueBoard.evaluate(s);
  const ash = evals.find((t) => t.id === "ash_ledger");
  assert.strictEqual(ash.solvable, true);

  const xpBefore = s.xp;
  const solved = HC.clueBoard.deduce(s, "ash_ledger");
  assert.strictEqual(solved.ok, true);
  assert(s.xp > xpBefore);
  assert.strictEqual(HC.flags.has(s, "deduced:ash_ledger"), true);
});

test("Phase 7: Procedural contract board creates persistent HC.names NPC contracts", () => {
  const s = freshState();
  HC.world.spawnEvent(s, "Emberford", "bandits", 2, 3);
  const ctr = HC.contracts.generateFor(s, "Emberford");
  assert.strictEqual(ctr.kind, "escort");
  assert(ctr.giver && ctr.giver.length > 3);

  HC.contracts.accept(s, ctr);
  assert.strictEqual(HC.quests.get(s, ctr.id).status, "active");

  const done = HC.contracts.complete(s, ctr.id, "combat");
  assert.strictEqual(done.ok, true);
  assert.strictEqual(s.gold, 80 + ctr.goldReward);
  assert.strictEqual(HC.quests.get(s, ctr.id).status, "completed");
});

test("Phase 7: Faction territory control flips regions and builds personalized epilogue", () => {
  const s = freshState();
  assert.strictEqual(HC.territory.controller(s, "Emberford"), "wardens");
  const shift = HC.territory.shift(s, "Emberford", "freefolk", 5, "Rebels seized the bridge.");
  assert.strictEqual(shift.flipped, true);
  assert.strictEqual(shift.controller, "freefolk");
  assert.strictEqual(HC.flags.has(s, "territory:emberford:freefolk"), true);

  const epi = HC.epilogue.build(s);
  assert.strictEqual(epi.regions.length, 12);
  assert.strictEqual(epi.hero, "Aria");
});

test("Phase 7: Campfire vignette reacts to spared flags and weather", () => {
  const s = freshState();
  HC.flags.set(s, "spared:red-bandit", { type: "spared", tags: ["mercy"] });
  const v = HC.vignettes.generate(s, "Greyhall");
  assert.strictEqual(v.type, "memory");
});

test("Phase 8: Hybrid audio track mapping, cost chips, checkpoints, badges & diagnostics work", () => {
  const s = freshState();
  assert.strictEqual(HC.audio.trackFor("Stormy"), "./audio/storm.mp3");
  assert.strictEqual(HC.audio.trackFor("Battle"), "./audio/battle.mp3");
  assert(fs.existsSync(path.join(ROOT, "audio", "README.md")));

  assert.strictEqual(HC.qol.costChip("short_chat"), "5m");
  assert.strictEqual(HC.qol.costChip("short_rest"), "1h");
  assert.strictEqual(HC.qol.costChip(90), "1h 30m");

  HC.qol.saveCheckpoint(s, "Before boss");
  s.gold = 0;
  const restored = HC.qol.restoreCheckpoint(s);
  assert.strictEqual(restored.gold, 80);

  const diag = HC.diagnostics.healthCheck(s);
  assert.strictEqual(diag.valid, true);
  assert.strictEqual(diag.hasCheckpoint, true);
});

test("Phase 8: Floating audio control stays above the fixed mobile navigation", () => {
  const source = fs.readFileSync(path.join(ROOT, "phase8_ux_audio.js"), "utf8");
  assert(source.includes("bottom:calc(64px + env(safe-area-inset-bottom))"));
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} Phase 7 & 8 test(s) passed.`);
}
