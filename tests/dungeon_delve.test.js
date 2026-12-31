/* THE HOLLOW CROWN — MULTITOOL DUNGEON DELVE v2 TEST SUITE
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
  require(path.join(ROOT, "dungeon_delve.js"))(HC);
  return HC;
}

console.log("Running Hollow Crown Dungeon Delve v2 tests...");

test("hollow-crown2.html loads dungeon_delve.js, economy.js restocks kit, and sw.js caches at v35+", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const idxBridge = html.indexOf("./aaa_live_bridge.js");
  const idxDelve = html.indexOf("./dungeon_delve.js");
  const idxExp = html.indexOf("./world_expansion.js");
  assert(idxBridge > -1 && idxDelve > idxBridge && idxDelve < idxExp);
  assert(html.includes("HC.delve.renderPanelHtml(S)"));

  const eco = fs.readFileSync(path.join(ROOT, "economy.js"), "utf8");
  assert(eco.includes("HC.delve.restockTools"));

  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(/hollow-crown-v(3[5-9]|[4-9][0-9])/.test(sw));
  assert(sw.includes('"./dungeon_delve.js"'));
});

test("dungeon entry prompt is hidden until a local entrance is discovered and persists in saves", () => {
  const HC = makeHC();
  const s = { at: "Emberford", day: 1, hp: 20, max: 20, gold: 0, xp: 0, st: [10, 10, 10, 10, 10, 10], journal: [] };
  assert.strictEqual(HC.delve.isEntranceDiscovered(s, s.at), false);
  assert.strictEqual(HC.delve.renderPanelHtml(s), "");
  const found = HC.delve.discoverEntrance(s, s.at);
  assert.strictEqual(found.ok, true);
  assert.strictEqual(found.alreadyKnown, false);
  assert.strictEqual(HC.delve.isEntranceDiscovered(s, s.at), true);
  const panel = HC.delve.renderPanelHtml(s);
  assert(panel.includes('data-hc-delve-cta="1"'));
  assert(panel.includes("Enter discovered dungeon"));
  const duplicate = HC.delve.discoverEntrance(s, s.at);
  assert.strictEqual(duplicate.alreadyKnown, true);
  assert.deepStrictEqual(s.discoveredDelves, ["Emberford"]);
  const restored = JSON.parse(JSON.stringify(s));
  assert.strictEqual(HC.delve.isEntranceDiscovered(restored, "Emberford"), true);
});

test("deterministic seeded DAG connects entrance to boss with zero orphans", () => {
  const HC = makeHC();
  const s1 = { at: "Emberford", day: 3, hp: 30, max: 30, gold: 50, xp: 0, st: [12, 14, 12, 14, 12, 10], journal: [] };
  const s2 = { at: "Emberford", day: 3, hp: 30, max: 30, gold: 50, xp: 0, st: [12, 14, 12, 14, 12, 10], journal: [] };
  const d1 = HC.delve.start(s1, { seed: "fixed-seed-42", biome: "barrow", tiers: 4 });
  const d2 = HC.delve.start(s2, { seed: "fixed-seed-42", biome: "barrow", tiers: 4 });

  assert.strictEqual(d1.nodes.length, d2.nodes.length);
  assert.deepStrictEqual(d1.edges, d2.edges);

  const seen = new Set([d1.nodes[0].id]);
  const q = [d1.nodes[0].id];
  while (q.length) {
    const cur = q.shift();
    HC.delve.adjacentIds(d1, cur).forEach((nid) => {
      if (!seen.has(nid)) {
        seen.add(nid);
        q.push(nid);
      }
    });
  }
  assert.strictEqual(seen.size, d1.nodes.length);
  assert(d1.nodes.some((n) => n.kind === "boss"));
});

test("surface and dungeon are mutually exclusive current locations; active delves cannot be replaced", () => {
  const HC = makeHC();
  const s = { at: "Mirewood", day: 2, hp: 24, max: 24, gold: 0, xp: 0, st: [10, 10, 10, 10, 10, 10], journal: [] };
  const d = HC.delve.start(s, { seed: "single-location", biome: "sanctum", tiers: 3 });
  assert.strictEqual(HC.delve.currentLocationLabel(s), "Flooded Sanctum — Threshold");
  assert.strictEqual(HC.location.current(s, HC.delve.currentLocationLabel(s)).label, "Flooded Sanctum — Threshold");
  assert.strictEqual(HC.location.current(s).parentRegion, "Mirewood");
  assert.strictEqual(HC.location.current(s).type, "dungeon");
  const same = HC.delve.start(s, { seed: "must-not-replace", biome: "ruin", tiers: 3 });
  assert.strictEqual(same, d);
  assert.strictEqual(d.seed, "single-location");
  assert.strictEqual(HC.delve.extract(s).ok, true);
  assert.strictEqual(HC.delve.currentLocationLabel(s), "Mirewood");
});

test("multitools support stat checks, chalk puzzle DC reduction, rope snare, and tool limits", () => {
  const HC = makeHC();
  const s = { at: "Greyhall", day: 2, hp: 30, max: 30, gold: 50, xp: 0, st: [14, 16, 12, 14, 12, 10], journal: [] };
  const d = HC.delve.start(s, { seed: "tools-v2", biome: "ruin", tiers: 3 });

  const nextId = HC.delve.adjacentIds(d, d.currentId)[0];
  HC.delve.moveTo(s, nextId);
  const cur = HC.delve.getNode(d, d.currentId);
  cur.kind = "puzzle";
  cur.puzzleDc = 13;
  cur.locked = false;
  cur.trapActive = false;
  cur.cleared = false;

  // Chalk cuts puzzle DC by 3
  const chalkRes = HC.delve.useTool(s, "chalk");
  assert.strictEqual(chalkRes.ok, true);
  assert.strictEqual(cur.marked, true);
  assert.strictEqual(cur.puzzleDc, 10);

  // Lockpick DEX check with forced high roll succeeds silently
  cur.locked = true;
  const pickOk = HC.delve.useTool(s, "lockpick", { roll: 18 });
  assert.strictEqual(pickOk.ok, true);
  assert.strictEqual(pickOk.success, true);
  assert.strictEqual(cur.locked, false);

  // Rope rigs patrol snare
  const ropeRes = HC.delve.useTool(s, "rope");
  assert.strictEqual(ropeRes.ok, true);
  assert.strictEqual(cur.snared, true);

  // Out-of-uses guard
  HC.delve.useTool(s, "rope");
  assert.strictEqual(HC.delve.useTool(s, "rope").ok, false);

  // Town restock works and deducts gold
  const restock = HC.delve.restockTools(s, "torch", 2);
  assert.strictEqual(restock.ok, true);
  assert.strictEqual(s.gold, 42);
});

test("combat handoff launches S.fight and stalking patrol wakes at >=60 noise", () => {
  const HC = makeHC();
  const s = { at: "Khaz Morun", day: 4, hp: 30, max: 30, gold: 0, xp: 0, st: [14, 12, 14, 10, 10, 10], journal: [] };
  const d = HC.delve.start(s, { seed: "patrol-v2", biome: "cavern", tiers: 3 });

  const boss = d.nodes.find((n) => n.kind === "boss");
  const fight = HC.delve.startCombatEncounter(s, boss);
  assert(fight && s.fight && s.fight.n === boss.foeName);

  // Raise noise past 60 to wake patrol hunter
  d.noise = 62;
  const nextId = HC.delve.adjacentIds(d, d.currentId)[0];
  HC.delve.moveTo(s, nextId);
  assert.strictEqual(d.patrol.active, true);
});

test("boss clear awards biome relic, adjusts HC.scars, and banks on extraction", () => {
  const HC = makeHC();
  const s = { at: "Mirewood", day: 5, hp: 30, max: 30, gold: 10, xp: 100, items: [], journal: [] };
  const d = HC.delve.start(s, { seed: "relic-v2", biome: "sanctum", tiers: 3 });

  const boss = d.nodes.find((n) => n.kind === "boss");
  d.currentId = boss.id;
  boss.visited = true;
  boss.locked = false;
  boss.trapActive = false;

  const res = HC.delve.resolveRoom(s);
  assert.strictEqual(res.ok, true);
  assert(d.haulRelics.includes("Censer of Still Tides"));
  assert.strictEqual(HC.scars.status(s, "Mirewood"), "Stable"); // +1 toward Flourishing

  const ext = HC.delve.extract(s);
  assert.strictEqual(ext.ok, true);
  assert(s.items.includes("Censer of Still Tides"));
  assert.strictEqual(d.active, false);
});

test("blueprint registration and SVG vignette render cleanly with fog-of-war", () => {
  const HC = makeHC();
  assert.strictEqual(HC.delve.registerBlueprint({
    id: "custom_bp",
    title: "Hidden Vault Test",
    biome: "barrow",
    place: "Emberford",
    nodes: [
      { id: "n0", tier: 0, lane: 0, lanesInTier: 1, kind: "entrance", label: "Entry", icon: "⌂", desc: "Start", visited: true, cleared: true, lootGold: 0, xpReward: 0 },
      { id: "n1", tier: 1, lane: 0, lanesInTier: 1, kind: "boss", label: "Vault Core", icon: "♛", desc: "End", foeName: "Test Guardian", visited: false, cleared: false, lootGold: 80, xpReward: 150 }
    ],
    edges: [["n0", "n1"]]
  }), true);

  const s = { at: "Emberford", day: 1, hp: 20, max: 20, gold: 0, xp: 0, journal: [] };
  const d = HC.delve.start(s, { blueprintId: "custom_bp" });
  assert.strictEqual(d.biomeLabel, "Hidden Vault Test");
  const panel = HC.delve.renderPanelHtml(s);
  assert(panel.includes("vignette"));
  assert(panel.includes("Hidden Vault Test"));
});


test("v3 combat victory callback, flee penalty, patrol counterplay & interactive puzzles", () => {
  const HC = makeHC();
  const s = { at: "Emberford", day: 1, hp: 30, max: 30, gold: 0, xp: 0, pal: "Lyra (Rogue)", items: [], journal: [] };
  const d = HC.delve.start(s, { seed: "v3-loop", biome: "barrow", tiers: 3 });

  // Companion perk resolves rogue
  assert.strictEqual(HC.delve.getCompanionPerk(s).id, "nimble_hands");

  // Interactive 3-step puzzle widget
  const nextId = HC.delve.adjacentIds(d, d.currentId)[0];
  HC.delve.moveTo(s, nextId);
  const room = HC.delve.getNode(d, d.currentId);
  room.kind = "puzzle";
  room.locked = false;
  room.trapActive = false;
  room.cleared = false;
  for (let i = 0; i < 3; i++) {
    const h = HC.delve.attemptPuzzleStep(s, "hint");
    assert.strictEqual(h.ok, true);
    const step = HC.delve.attemptPuzzleStep(s, h.hint);
    assert.strictEqual(step.ok, true);
  }
  assert.strictEqual(room.cleared, true);

  // Patrol counterplay: hide & collapse
  d.noise = 70;
  d.patrol.active = true;
  const hideRes = HC.delve.hideFromPatrol(s);
  assert.strictEqual(hideRes.ok, true);
  assert(hideRes.noise < 70);
  d.patrol.active = true;
  const colRes = HC.delve.collapseCorridor(s);
  assert.strictEqual(colRes.ok, true);
  assert.strictEqual(d.patrol.active, false);

  // Complete combat victory on boss awards relic with trade-off stats
  const boss = d.nodes.find((n) => n.kind === "boss");
  const cv = HC.delve.completeCombatVictory(s, `delve:${boss.id}`);
  assert.strictEqual(cv.ok, true);
  assert(d.haulRelics.length > 0);
  const ext = HC.delve.extract(s);
  assert.strictEqual(ext.ok, true);
  assert(s.core.delveRelics && Object.keys(s.core.delveRelics).length > 0);

  // Flee loses 25% of unbanked haul
  const d2 = HC.delve.start(s, { seed: "v3-flee", biome: "ruin", tiers: 3 });
  d2.haulGold = 40;
  const fl = HC.delve.handleFlee(s);
  assert.strictEqual(fl.lostGold, 10);
  assert.strictEqual(d2.haulGold, 30);

  // Animated torch flicker in vignette
  const vig = HC.delve.renderRoomVignette(d2, d2.nodes[0]);
  assert(vig.includes("<animate"));
});

test("v3 content_engine forwards delveBlueprints to HC.delve cleanly", () => {
  const HC = makeHC();
  require(path.join(ROOT, "content_engine.js"))(HC);
  const reg = HC.content.registerPack({
    packId: "test_pack",
    delveBlueprints: [{ id: "bp_from_pack", title: "Pack Vault", biome: "cavern", place: "Emberford" }]
  });
  assert.strictEqual(reg.ok, true);
  assert.strictEqual(reg.counts.delveBlueprints, 1);
});


test("v4 bespoke rune_dial puzzle, checkBossPhase, and clearedDelves memory", () => {
  const HC = makeHC();
  const s = { at: "Emberford", day: 7, hp: 30, max: 30, gold: 0, xp: 0, discoveries: [], journal: [] };
  const d = HC.delve.start(s, { seed: "v4-boss", biome: "sanctum", tiers: 3 });

  // Bespoke rune_dial puzzle uses Crown/Eye/Wave labels
  const r = d.nodes[1];
  d.currentId = r.id;
  r.kind = "puzzle";
  r.puzzleId = "rune_dial";
  r.cleared = false;
  r.locked = false;
  r.trapActive = false;
  const h = HC.delve.attemptPuzzleStep(s, "hint");
  assert(["Crown", "Eye", "Wave"].includes(h.hint));
  assert(HC.delve.renderPanelHtml(s).includes("Crown"));

  // Boss phase 2 triggers once below 50% HP
  s.fight = { key: "boss", hp: 15, max: 42 };
  const bp = HC.delve.checkBossPhase(s);
  assert(bp && s.fight.delvePhase2 === true);
  assert(d.light < 100);
  assert.strictEqual(HC.delve.checkBossPhase(s), null);

  // Boss clear records clearedDelves & discovery clue
  const boss = d.nodes.find((n) => n.kind === "boss");
  d.currentId = boss.id;
  boss.locked = false;
  boss.trapActive = false;
  HC.delve.resolveRoom(s);
  assert.strictEqual(s.core.clearedDelves["Emberford"], 7);
  assert(s.discoveries.some((x) => x.includes("sanctum clue")));
});
test("Ordinary dungeon combatants cannot trigger the delve boss phase", () => {
  const HC = makeHC();
  const s = { at: "Emberford", day: 7, hp: 30, max: 30, gold: 0, xp: 0, journal: [] };
  HC.delve.start(s, { seed: "boss-phase-guard", biome: "sanctum", tiers: 3 });
  s.fight = { key: "delve_foe", hp: 8, max: 18 };
  assert.strictEqual(HC.delve.checkBossPhase(s), null);
  assert.strictEqual(s.fight.delvePhase2, undefined);
  s.fight = { key: "boss", hp: 20, max: 42 };
  assert(HC.delve.checkBossPhase(s));
  assert.strictEqual(s.fight.delvePhase2, true);
});

console.log(`\nAll ${passed} Dungeon Delve v3 test(s) passed.`);
