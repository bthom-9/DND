/* NON-SPOILER VALIDATOR FOR SEALED CONTENT PACKS
 * Verifies integrity of content/pack_vault.js without printing any names,
 * IDs, dialogue lines, quest details, or twists.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const VALID_FACTIONS = new Set(["wardens", "conclave", "tidebound", "freefolk"]);

const coreMod = require(path.join(ROOT, "core_engine.js"));
const HC = Object.assign({}, coreMod);
// Deep-copy mutable registries so validator starts clean
if (Array.isArray(coreMod.NPC_DEFS)) HC.NPC_DEFS = coreMod.NPC_DEFS.slice();
require(path.join(ROOT, "phase2_world.js"))(HC);
require(path.join(ROOT, "phase3_gameplay.js"))(HC);
require(path.join(ROOT, "content_engine.js"))(HC);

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

const stats = HC.content.stats();
const errors = [];

// 1. Non-empty vault check
if (stats.regions < 1) errors.push("No regions loaded from vault.");
if (stats.roads < 1) errors.push("No roads loaded from vault.");
if (stats.npcs < 1) errors.push("No NPCs loaded from vault.");

// 2. Road endpoints exist in HC.world.REGIONS
const regionSet = new Set(HC.world.REGIONS);
HC.content.registry.roads.forEach((rd, idx) => {
  if (!regionSet.has(rd.from)) errors.push(`Road #${idx + 1} has unknown origin region.`);
  if (!regionSet.has(rd.to)) errors.push(`Road #${idx + 1} has unknown destination region.`);
});

// 3. NPC & companion homes exist in HC.world.REGIONS
let npcIdx = 0;
HC.content.registry.npcs.forEach((npc) => {
  npcIdx++;
  if (npc.home && !regionSet.has(npc.home)) {
    errors.push(`NPC #${npcIdx} references unknown home region.`);
  }
  if (npc.faction && !VALID_FACTIONS.has(npc.faction)) {
    errors.push(`NPC #${npcIdx} references unknown faction key.`);
  }
});

let compIdx = 0;
HC.content.registry.companions.forEach((comp) => {
  compIdx++;
  if (comp.home && !regionSet.has(comp.home)) {
    errors.push(`Companion #${compIdx} references unknown home region.`);
  }
});

// 4. Dialogue guards & quest faction keys (if any)
let dlgIdx = 0;
HC.content.registry.dialogue.forEach((d) => {
  dlgIdx++;
  if (d.guard && d.guard.factionController && !VALID_FACTIONS.has(d.guard.factionController)) {
    errors.push(`Dialogue #${dlgIdx} guard references unknown faction key.`);
  }
  (d.choices || []).forEach((ch) => {
    if (ch.guard && ch.guard.factionController && !VALID_FACTIONS.has(ch.guard.factionController)) {
      errors.push(`Dialogue #${dlgIdx} choice guard references unknown faction key.`);
    }
  });
});

let qIdx = 0;
HC.content.registry.quests.forEach((q) => {
  qIdx++;
  if (q.faction && !VALID_FACTIONS.has(q.faction)) {
    errors.push(`Quest #${qIdx} references unknown faction key.`);
  }
});

// 5. Assert zero errors
if (errors.length) {
  console.error("FAIL: content vault validation errors:");
  errors.forEach((e) => console.error("  -", e));
  process.exit(1);
}

console.log(
  `PASS: sealed vault valid (${stats.regions} regions, ${stats.roads} roads, ${stats.npcs} NPCs, ${stats.companions} companion, ${stats.quests} quests, ${stats.dialogue} dialogue, ${stats.twists} twists) — zero spoilers printed.`
);
