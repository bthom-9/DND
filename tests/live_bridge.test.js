/* THE HOLLOW CROWN — AAA LIVE BRIDGE TEST SUITE (NON-SPOILER)
 * Tests live UI wiring, fog-of-war gating, supply-chain pricing, combat bar,
 * journal boards, settings panel, HTML load order, and service worker caching.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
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
  require(path.join(ROOT, "phase2_world.js"))(HC);
  require(path.join(ROOT, "phase3_gameplay.js"))(HC);
  require(path.join(ROOT, "names.js"))(HC);
  require(path.join(ROOT, "phase6_progression.js"))(HC);
  require(path.join(ROOT, "phase7_narrative.js"))(HC);
  require(path.join(ROOT, "phase8_ux_audio.js"))(HC);
  require(path.join(ROOT, "content_engine.js"))(HC);
  require(path.join(ROOT, "aaa_dialogue.js"))(HC);
  require(path.join(ROOT, "aaa_world_sim.js"))(HC);
  require(path.join(ROOT, "aaa_presentation.js"))(HC);
  require(path.join(ROOT, "aaa_live_bridge.js"))(HC);
  return HC;
}

console.log("Running Hollow Crown Live Bridge tests...");

test("script load order and UI hooks in hollow-crown2.html, economy.js, talk.js", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const idxVault = html.indexOf("./content/pack_vault.js");
  const idxBridge = html.indexOf("./aaa_live_bridge.js");
  const idxExp = html.indexOf("./world_expansion.js");
  assert(idxVault > -1 && idxBridge > idxVault && idxBridge < idxExp, "aaa_live_bridge.js must load between pack_vault.js and world_expansion.js");
  assert(html.includes("HC.live.syncTwists(S)"));
  assert(html.includes("HC.live.hudStripHtml(S)"));
  assert(html.includes("HC.live.combatBarHtml(S)"));
  assert(html.includes("HC.live.journalBoardsHtml(S)"));
  assert(html.includes("HC.live.settingsPanelHtml(S)"));
  assert(html.includes("HC.live.isRegionVisible(S,p)"));
  const combatRules = html.indexOf("./combat_rules.js");
  const sceneUi = html.indexOf("./scene_ui.js");
  assert(sceneUi > combatRules, "scene_ui.js must load after combat_rules.js");
  const sceneSource = fs.readFileSync(path.join(ROOT, "scene_ui.js"), "utf8");
  assert(sceneSource.includes("HC.location.current(S,detail).label"), "scene banner must use the canonical location resolver");
  const coreSource = fs.readFileSync(path.join(ROOT, "core_engine.js"), "utf8");
  assert(coreSource.includes("const location = {") && coreSource.includes("    location,"), "core engine must export the canonical location resolver");
  const combatSource = fs.readFileSync(path.join(ROOT, "combat_rules.js"), "utf8");
  assert(combatSource.includes("HC.location.current(s,detail)"), "combat context must use the same location resolver");
  ["explore", "dialogue", "combat", "Where do you want to go?", "hc-dialogue-portrait"].forEach((term) => assert(sceneSource.includes(term), "scene UI is missing " + term));
  const swScene = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(swScene.includes('"./scene_ui.js"'), "service worker must cache the exclusive scene UI");

  const eco = fs.readFileSync(path.join(ROOT, "economy.js"), "utf8");
  assert(eco.includes("HC.live.priceMultiplier(S,at)"));
  assert(eco.includes("Supply strain:"));

  const talk = fs.readFileSync(path.join(ROOT, "talk.js"), "utf8");
  assert(talk.includes("HC.live.dialogueGreeting(S,name)"));
  assert(talk.includes("HC.live.syncTwists(S)"));
});

test("shared combat rules load after gameplay wiring and expose a location-neutral turn economy", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const app = html.indexOf('./app.js');
  const rules = html.indexOf('./combat_rules.js');
  assert(app > -1 && rules > app, "combat_rules.js must load after the legacy gameplay functions");
  assert(html.includes("window.HC_COMBAT_DATA = { FOES, SP, LIST, C, d, roll, say, save, prof, sm, check }"), "combat data must be exposed to the shared rules module");
  const engine = fs.readFileSync(path.join(ROOT, "combat_rules.js"), "utf8");
  ["initiative", "bonusAction", "reaction", "endPlayerTurn", "rollDeathSave", "combat:started"].forEach((term) => {
    assert(engine.includes(term), "shared combat rules are missing " + term);
  });
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(sw.includes('"./combat_rules.js"'), "service worker must cache the shared combat rules module");
});

test("combat routes crafted weapon bonuses, delve boss phases, and delve victories", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const eco = fs.readFileSync(path.join(ROOT, "economy.js"), "utf8");
  assert(eco.includes("HC.stats.weaponBonus(S)"), "crafted weapon bonus must reach the shared damage calculation");
  assert(eco.includes("HC.delve.checkBossPhase(S)"), "delve boss phase must be checked in the enemy turn");
  assert(eco.includes("HC.combat.resolveVictory=win"), "delve-aware win handler must be exposed to the base combat loop");
  const combatRules = fs.readFileSync(path.join(ROOT, "combat_rules.js"), "utf8");
  assert(combatRules.includes("HC.combat.resolveVictory"), "shared combat rules must resolve delve victory after the final enemy falls");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(sw.includes("hollow-crown-v58"), "changed PWA assets must invalidate the previous service-worker cache");
  assert(eco.includes("if(a=='feint')"), "Feint button must have a working tactic handler");
  assert(eco.includes("const foe=FOES[F.key];if(F.key!='king'&&foe&&F.hp<foe[1]/2)"), "delve enemy keys must not dereference missing ordinary foes");
});

test("sw.js caches aaa_live_bridge.js at hollow-crown-v33", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(/hollow-crown-v(3[3-9]|[4-9][0-9])/.test(sw));
  assert(sw.includes('"./aaa_live_bridge.js"'));
});

test("hudStripHtml renders season, realm clock, scar status, and faction control", () => {
  const HC = makeHC();
  const s = {
    day: 30,
    at: "Emberford",
    world: { activeEvents: {} },
    core: { inventory: {}, npcs: {}, flags: {} }
  };
  HC.scars.adjust(s, "Emberford", 3);
  const html = HC.live.hudStripHtml(s);
  assert(html.includes("Summer"));
  assert(html.includes("Dormant"));
  assert(html.includes("Flourishing"));
  assert(html.includes('data-hc-hud="1"'));
});

test("fog-of-war hides sealed vault regions until visited or discovered (no spoilers)", () => {
  const HC = makeHC();
  const vaultCode = fs.readFileSync(path.join(ROOT, "content", "pack_vault.js"), "utf8");
  const ctx = {
    window: { HC },
    globalThis: null,
    Buffer,
    TextDecoder,
    atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
    console
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(vaultCode, ctx, { filename: "content/pack_vault.js" });

  const s = { at: "Emberford", seenPlaces: [], core: { inventory: {}, npcs: {}, flags: {} } };
  assert.strictEqual(HC.live.isRegionVisible(s, "Emberford"), true);

  const vaultNames = Array.from(HC.content.registry.regions.keys());
  assert(vaultNames.length === 2, "Expected 2 sealed vault regions");
  // Hidden before discovery
  assert.strictEqual(HC.live.isRegionVisible(s, vaultNames[0]), false);
  assert.strictEqual(HC.live.isRegionVisible(s, vaultNames[1]), false);
  // Visible once discovered flag is set
  HC.flags.set(s, `discovered:${vaultNames[0]}`, { type: "discovery" });
  assert.strictEqual(HC.live.isRegionVisible(s, vaultNames[0]), true);
  assert.strictEqual(HC.live.isRegionVisible(s, vaultNames[1]), false);
  // Map badge also stays blank when hidden
  assert.strictEqual(HC.live.mapOverlayBadge(s, vaultNames[1]), "");
});

test("priceMultiplier reflects supply-chain shortage penalty", () => {
  const HC = makeHC();
  const s = {
    day: 1,
    world: { activeEvents: { Greyhall: { kind: "bandits" } } },
    core: { inventory: {}, npcs: {}, flags: {} }
  };
  const impacted = HC.supplyChain.propagate(s);
  assert(impacted.length > 0);
  const dest = impacted[0].to;
  assert(HC.live.priceMultiplier(s, dest) > 1.0);
});

test("combatBarHtml, journalBoardsHtml, and settingsPanelHtml render cleanly", () => {
  const HC = makeHC();
  const s = {
    day: 1,
    at: "Emberford",
    shards: [],
    fight: { key: "bandit", n: "Bandit" },
    core: { inventory: {}, npcs: {}, flags: {}, settings: {} }
  };
  const cb = HC.live.combatBarHtml(s);
  assert(cb.includes('data-hc-combat="1"'));
  assert(cb.includes("Guard") && cb.includes("Shove") && cb.includes("Feint"));
  assert.strictEqual(HC.live.combatBarHtml({}), "");

  const jb = HC.live.journalBoardsHtml(s);
  assert(jb.includes('data-hc-boards="1"'));
  assert(jb.includes("Clue Board"));

  const sp = HC.live.settingsPanelHtml(s);
  assert(sp.includes('data-hc-settings="1"'));
  assert(sp.includes("Difficulty") && sp.includes("Audio Mixer") && sp.includes("Text Pacing"));
  assert(sp.includes("Hardcore"));
});

test("responsive scene layout keeps dungeon and contextual actions visible", () => {
  const ui = fs.readFileSync(path.join(ROOT, "ui.js"), "utf8");
  const delve = fs.readFileSync(path.join(ROOT, "dungeon_delve.js"), "utf8");
  const maps = fs.readFileSync(path.join(ROOT, "maps.js"), "utf8");
  const faces = fs.readFileSync(path.join(ROOT, "faces.js"), "utf8");
  assert(ui.includes("hc-scene-grid"), "Story UI must use the responsive scene grid");
  assert(ui.includes("data-hc-delve") && ui.includes("grid.append(encounter)"), "Dungeon and combat panels must remain visible in the encounter area");
  assert(ui.includes("grid.append(actions)"), "Current scene choices must be rendered in the visible action panel");
  assert(delve.includes("data-hc-delve-map") && delve.includes("KNOWN PASSAGES"), "Dungeon map must expose the upgraded accessible map surface");
  assert(maps.includes("function polishPixelScene") && (maps.match(/polishPixelScene/g) || []).length >= 3, "World and local maps must receive the pixel finishing pass");
  assert(faces.includes("Final pixel-cluster pass"), "Portraits must include the refined pixel-material pass");
});
console.log(`\nAll ${passed} Live Bridge test(s) passed.`);
