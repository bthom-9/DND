/* Automated Phase 5 & Phase 6 unit and integration test suite.
 * Run with: node tests/phase5_6.test.js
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

function freshHero(cls) {
  const s = HC.save.repair({
    name: "Kael",
    cls: cls || "Wizard",
    lv: 1,
    xp: 0,
    hp: 10,
    max: 10,
    at: "Emberford",
    day: 2,
    gold: 50,
    st: [10, 12, 12, 16, 10, 12],
    journal: [],
    factions: { wardens: 3, conclave: 2 },
    time: { elapsed: 1440 + 600, minute: 600 }
  });
  HC.save.migrate(s);
  return s;
}

console.log("Running Hollow Crown Phase 5 & 6 tests...");

test("Load order puts phase5_unify.js and phase6_progression.js before world_expansion.js", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const idx = ["./names.js", "./phase5_unify.js", "./phase6_progression.js", "./world_expansion.js"].map((p) => html.indexOf(p));
  idx.forEach((v, i) => assert(v !== -1, `Missing script ${i}`));
  for (let i = 1; i < idx.length; i++) assert(idx[i - 1] < idx[i]);
});

test("Phase 5: UI tab registry and faction perks work cleanly", () => {
  HC.ui.registerTab("Custom", (s) => `Hello ${s.name}`);
  assert.strictEqual(HC.ui.hasTab("Custom"), true);
  assert.strictEqual(HC.ui.renderTab("Custom", { name: "Kael" }), "Hello Kael");

  const s = freshHero();
  assert.strictEqual(HC.factions.travelRiskBonus(s), -1); // wardens >= 2
  assert.strictEqual(HC.factions.craftTimeMultiplier(s), 0.85); // conclave >= 2
});

test("Phase 5: unify.syncAll merges S.talk, S.party, S.chronicles, and S.quests into HC.*", () => {
  const s = freshHero();
  s.talk = { "Orrin the Mapmaker": { trust: 3, stage: 2 } };
  s.party = [{ name: "Brannoc", ok: 4 }];
  s.chronicleChoices = { ash_ledger: "revealed" };
  s.chronicles = { ash: 2 };
  s.quests = [{ id: "legacy_mill", title: "Old Mill", done: true }];

  const res = HC.unify.syncAll(s);
  assert(res.npcs >= 2);
  assert.strictEqual(HC.npcs.getTrust(s, "orrin"), 3);
  assert.strictEqual(HC.flags.has(s, "companion:joined:brannoc"), true);
  assert.strictEqual(HC.flags.has(s, "chronicle:ash-ledger"), true);
  assert.strictEqual(HC.quests.get(s, "chronicle_ash").stage, 2);
  assert.strictEqual(HC.quests.get(s, "legacy-mill").status, "completed");
});

test("Phase 5: offline DM bridge resolves action costs and returns live world context", () => {
  const s = freshHero();
  HC.world.spawnEvent(s, "Emberford", "bandits", 2, 3);
  const ctx = HC.dmBridge.contextFor(s, "search for clues about raiders");
  assert.strictEqual(ctx.cost.key, "search_room");
  assert.strictEqual(ctx.cost.minutes, 10);
  assert.strictEqual(ctx.activeEvent.kind, "bandits");
  assert(ctx.rumours.length >= 1);
});

test("Phase 6: Levels 1-12 XP curve, proficiency scaling, and ASI/feat queue", () => {
  const s = freshHero("Fighter");
  assert.strictEqual(HC.progression.prof(1), 2);
  assert.strictEqual(HC.progression.prof(5), 3);
  assert.strictEqual(HC.progression.prof(9), 4);

  const up4 = HC.progression.awardXP(s, 2700, "combat");
  assert.strictEqual(up4.level, 4);
  assert.strictEqual(s.core.progression.pendingLevelUps.length, 1);

  // Pick Tough feat (+2 HP per level retroactively -> +8 HP at Lv 4)
  const hpBefore = s.max;
  const featRes = HC.feats.applyASI(s, "feat", { featId: "tough" });
  assert.strictEqual(featRes.ok, true);
  assert.strictEqual(s.max, hpBefore + 8);
  assert.strictEqual(HC.feats.has(s, "tough"), true);

  // Push all the way to Level 12!
  const up12 = HC.progression.awardXP(s, 100000, "chronicle");
  assert.strictEqual(up12.level, 12);
  assert.strictEqual(HC.progression.nextXP(12), null);
  assert.strictEqual(s.core.progression.pendingLevelUps.length, 2); // Lv 8 & Lv 12 queued
});

test("Phase 6: Active class milestone abilities unlock, consume uses, and recharge on rest", () => {
  const s = freshHero("Rogue");
  HC.progression.awardXP(s, 23000, "clue"); // Lv 7 -> unlocks Lv 3 & Lv 6 Rogue abilities
  const list = HC.abilities.unlockedFor(s);
  assert(list.some((a) => a.id === "cunning_action"));
  assert(list.some((a) => a.id === "uncanny_dodge"));

  const use1 = HC.abilities.use(s, "cunning_action");
  assert.strictEqual(use1.ok, true);
  assert.strictEqual(use1.remaining, 2);

  HC.abilities.recharge(s, "short");
  const after = HC.abilities.unlockedFor(s).find((a) => a.id === "cunning_action");
  assert.strictEqual(after.uses, 3);
});

test("Phase 6: Spell slot tiers 1-5, crafting mastery, and companion growth work together", () => {
  const wiz = freshHero("Wizard");
  HC.progression.awardXP(wiz, 48000, "chronicle"); // Lv 9 -> 5th-level spell slot!
  const slots = HC.spells.slotsFor(wiz);
  assert.strictEqual(slots.length, 5);
  assert.strictEqual(slots[4], 1); // 1 fifth-level slot at Lv 9

  const war = freshHero("Warlock");
  HC.progression.awardXP(war, 64000, "combat"); // Lv 10 -> 2x 5th-level pact slots
  assert.deepStrictEqual(HC.spells.slotsFor(war), [0, 0, 0, 0, 2]);

  // Crafting mastery + Conclave bench perk
  HC.crafting.recordCraft(wiz, 50); // Journeyman
  assert.strictEqual(HC.crafting.tierFor(wiz).tier, "Journeyman");
  assert(HC.crafting.craftTimeMinutes(wiz, 120) < 120);

  // Companion level scaling & trust-gated perks
  HC.npcs.setTrust(wiz, "orrin", 4, "Recovered his charts.");
  assert.strictEqual(HC.companionGrowth.levelFor(wiz), 8);
  assert.strictEqual(HC.companionGrowth.unlockedPerks(wiz, "orrin").length, 2);
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} Phase 5 & 6 test(s) passed.`);
}
