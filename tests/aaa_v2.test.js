/* THE HOLLOW CROWN — AAA V2 TEST SUITE (NON-SPOILER)
 * Tests content engine, reactive dialogue, world simulation, presentation
 * helpers, HTML load order, and service worker caching.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.join(__dirname, "..");

const attachWorld = require(path.join(ROOT, "phase2_world.js"));
const attachGameplay = require(path.join(ROOT, "phase3_gameplay.js"));
const attachContent = require(path.join(ROOT, "content_engine.js"));
const attachDialogue = require(path.join(ROOT, "aaa_dialogue.js"));
const attachWorldSim = require(path.join(ROOT, "aaa_world_sim.js"));
const attachPresentation = require(path.join(ROOT, "aaa_presentation.js"));

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("  PASS:", name);
}

function makeHC() {
  // Fresh require of core_engine per test to avoid cross-test mutation
  const corePath = require.resolve(path.join(ROOT, "core_engine.js"));
  delete require.cache[corePath];
  const HC = require(corePath);
  attachWorld(HC);
  attachGameplay(HC);
  attachContent(HC);
  attachDialogue(HC);
  attachWorldSim(HC);
  attachPresentation(HC);
  return HC;
}

console.log("Running Hollow Crown AAA v2 tests...");

test("script load order in hollow-crown2.html", () => {
  const html = fs.readFileSync(path.join(ROOT, "hollow-crown2.html"), "utf8");
  const idxP8 = html.indexOf("./phase8_ux_audio.js");
  const idxCE = html.indexOf("./content_engine.js");
  const idxDlg = html.indexOf("./aaa_dialogue.js");
  const idxSim = html.indexOf("./aaa_world_sim.js");
  const idxPres = html.indexOf("./aaa_presentation.js");
  const idxVault = html.indexOf("./content/pack_vault.js");
  const idxExp = html.indexOf("./world_expansion.js");
  assert(idxP8 > -1 && idxCE > idxP8, "content_engine.js must load after phase8_ux_audio.js");
  assert(idxDlg > idxCE && idxSim > idxDlg && idxPres > idxDlg && idxVault > idxPres, "AAA v2 scripts must load in order");
  assert(idxVault < idxExp, "pack_vault.js must load before world_expansion.js");
});

test("sw.js caches all AAA v2 modules at hollow-crown-v32", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert(/hollow-crown-v(3[2-9]|[4-9][0-9])/.test(sw), "sw.js cache version should be >= hollow-crown-v32");
  ["content_engine.js", "aaa_dialogue.js", "aaa_world_sim.js", "aaa_presentation.js", "content/pack_vault.js"].forEach((f) => {
    assert(sw.includes(f), `sw.js must cache ${f}`);
  });
});

test("sealed vault loads expected counts without disclosing content", () => {
  const HC = makeHC();
  const baseRegionCount = HC.world.REGIONS.length;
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

  const st = HC.content.stats();
  assert.strictEqual(st.regions, 2);
  assert.strictEqual(st.roads, 4);
  assert.strictEqual(st.npcs, 4);
  assert.strictEqual(st.companions, 1);
  assert.strictEqual(st.quests, 2);
  assert.strictEqual(st.dialogue, 1);
  assert.strictEqual(st.twists, 2);
  assert.strictEqual(HC.world.REGIONS.length, baseRegionCount + 2);
});

test("HC.dialogue guards, whispers, companion interjections & greeting", () => {
  const HC = makeHC();
  const s = {
    race: "Human",
    cls: "Rogue",
    day: 1,
    hour: 22,
    at: "Emberford",
    world: { weather: "Storm" },
    core: {
      inventory: { lockpick: 1 },
      npcs: { gate_guard: { trust: -3, memories: [] } },
      flags: { met_watch: true },
      companions: { lyra: { status: "active" } }
    }
  };
  const node = {
    id: "synth_node",
    text: "Synthetic prompt.",
    guard: { requiresFlag: "met_watch", cls: "Rogue", item: "lockpick" },
    whispers: [
      { text: "Visible whisper", guard: { weather: "Storm" } },
      { text: "Hidden whisper", guard: { race: "Elf" } }
    ],
    interjections: [
      { companionId: "lyra", text: "Lyra chimes in." },
      { companionId: "absent", text: "Should not appear." }
    ],
    choices: [
      { label: "Pick lock", guard: { item: "lockpick" } },
      { label: "Elven greeting", guard: { race: "Elf" } }
    ]
  };
  const out = HC.dialogue.evaluateNode(s, node);
  assert(out !== null);
  assert.strictEqual(out.whispers.length, 1);
  assert.strictEqual(out.interjections.length, 1);
  assert.strictEqual(out.choices.length, 1);
  assert.strictEqual(HC.dialogue.evaluateNode(s, { id: "blocked", guard: { forbidsFlag: "met_watch" } }), null);
  HC.npcs.setTrust(s, "gate_guard", -3, "test");
  assert(HC.dialogue.greeting(s, "gate_guard").includes("Make it quick"));
});

test("HC.seasons cycles 4 seasons at 28 days each", () => {
  const HC = makeHC();
  assert.strictEqual(HC.seasons.current({ day: 1 }).name, "Spring");
  assert.strictEqual(HC.seasons.current({ day: 29 }).name, "Summer");
  assert.strictEqual(HC.seasons.current({ day: 57 }).name, "Autumn");
  const win = HC.seasons.current({ day: 85 });
  assert.strictEqual(win.name, "Winter");
  assert.strictEqual(win.mountainPassHard, true);
  assert.strictEqual(HC.seasons.current({ day: 113 }).year, 2);
});

test("HC.supplyChain, HC.wakingClock, and HC.scars respond to world simulation", () => {
  const HC = makeHC();
  const s = {
    day: 1,
    world: { activeEvents: { Greyhall: { kind: "bandits" } } },
    core: { inventory: {}, npcs: {}, flags: {} }
  };
  globalThis.S = s;
  try {
    const impacted = HC.supplyChain.propagate(s);
    assert(impacted.length > 0, "Greyhall bandits should stress neighboring supply lines");
    const dest = impacted[0].to;
    assert(HC.supplyChain.pricePenalty(s, dest) > 1.0);

    HC.wakingClock.advance(s, 20, "test");
    assert.strictEqual(HC.wakingClock.stage(s), "Stirring");
    HC.wakingClock.advance(s, 60, "test");
    assert.strictEqual(HC.wakingClock.stage(s), "Awakening");

    HC.scars.adjust(s, "Emberford", 3);
    assert.strictEqual(HC.scars.status(s, "Emberford"), "Flourishing");
    HC.scars.adjust(s, "Mirewood", -3);
    assert.strictEqual(HC.scars.status(s, "Mirewood"), "Scarred");
    assert.strictEqual(HC.scars.status(s, "Saltmarrow"), "Stable");

    const beforeClock = HC.wakingClock.value(s);
    HC.bus.emit("world:day_ticked", { day: 2 });
    assert(HC.wakingClock.value(s) > beforeClock);
  } finally {
    delete globalThis.S;
  }
});

test("HC.difficulty and HC.mixer operate cleanly", () => {
  const HC = makeHC();
  const s = { core: { inventory: {}, npcs: {}, flags: {} } };
  assert.strictEqual(HC.difficulty.get(s).id, "classic");
  assert.strictEqual(HC.difficulty.set(s, "hardcore"), true);
  assert.strictEqual(HC.difficulty.get(s).permadeath, true);
  assert.strictEqual(HC.difficulty.set(s, "invalid"), false);

  assert.strictEqual(HC.mixer.setLayer("music", 0.8), true);
  assert.strictEqual(HC.mixer.setLayer("sfx", 2.0), true);
  assert.strictEqual(HC.mixer.get().sfx, 1.0);
  assert.strictEqual(HC.mixer.setLayer("nope", 0.5), false);
});

console.log(`\nAll ${passed} AAA v2 test(s) passed.`);
