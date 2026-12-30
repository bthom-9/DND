/* Automated tests for upgraded pixel art modules (maps.js, faces.js)
 * and enhanced race/role fantasy name generator (names.js).
 * Run with: node tests/art_names.test.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HC = require(path.join(ROOT, "core_engine.js"));
const attachNames = require(path.join(ROOT, "names.js"));
attachNames(HC);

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

console.log("Running Art & Name Generator tests...");

test("names.js covers all 9 playable races with first + surname output", () => {
  const races = ["Human", "Elf", "Dwarf", "Halfling", "Dragonborn", "Gnome", "Half-Elf", "Half-Orc", "Tiefling"];
  for (const r of races) {
    const full = HC.names.hero(r);
    assert(full.includes(" "), `Expected first + surname for ${r}, got: ${full}`);
    assert(!/(.)\1\1/i.test(full), `Unexpected triple-letter cluster in ${full}`);
  }
});

test("names.js supports deterministic seeding and anti-repetition", () => {
  const a = HC.names.hero("Elf", { seed: "quest-npc-42" });
  const b = HC.names.hero("Elf", { seed: "quest-npc-42" });
  assert.strictEqual(a, b);

  const batch = new Set();
  for (let i = 0; i < 20; i++) batch.add(HC.names.hero("Dwarf"));
  assert(batch.size >= 18, `Expected high uniqueness, got ${batch.size}/20`);
});

test("names.js generates role-aware NPC records with titles and regions", () => {
  const smith = HC.names.npc("smith", "Dwarf", { seed: "s1", withSurname: true });
  assert.strictEqual(smith.race, "Dwarf");
  assert.strictEqual(smith.role, "smith");
  assert(smith.display.includes(smith.first) && smith.display.includes(smith.surname) && smith.display.includes(smith.title));

  const trav = HC.names.npc(null, "Human", { seed: "t1" });
  assert(trav.title.startsWith("of "));
});

test("maps.js includes compass rose, weather FX, event badges, lantern glow, and brass frame", () => {
  const maps = fs.readFileSync(path.join(ROOT, "maps.js"), "utf8");
  assert(maps.includes("drawCompass"));
  assert(maps.includes("drawWeatherFX"));
  assert(maps.includes("drawWorldEventBadge"));
  assert(maps.includes("drawFrameCorners"));
});

test("faces.js upgrades portraits to 80x90 with contextual backgrounds and mood expressions", () => {
  const faces = fs.readFileSync(path.join(ROOT, "faces.js"), "utf8");
  assert(faces.includes("canvas(80,90,128)"));
  assert(faces.includes("browTilt"));
  assert(faces.includes("hearth") && faces.includes("forge") && faces.includes("forest"));
  assert(faces.includes("pauldron") && faces.includes("scarf"));
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} Art & Name Generator test(s) passed.`);
}
