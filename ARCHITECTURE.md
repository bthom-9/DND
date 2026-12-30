# The Hollow Crown — Architecture & Team-Delegation Map

This document maps the entire game into **8 large feature pillars**, their subcategories, and the exact files owned by each pillar so teams or AI contributors can work in parallel without stepping on shared wiring files.

> **Spoiler Rule:** All secret/surprise regions, NPCs, companions, quests, dialogue lines, twists, and handcrafted delve blueprints live strictly inside the base64-sealed `content/pack_vault.js`. Read `CONTRIBUTING_LLMS.md` before modifying secret content and never print or disclose vault contents in chat.

---

## 1. Core Engine, Saves & Secret Content Pipeline
Owns the runtime backbone, offline reliability, and spoiler-free content loading.
- **Event bus & state schema** (`core_engine.js`): `HC.bus`, action-cost time engine, consequence flags ledger, unified inventory weights.
- **Save integrity & migration** (`core_engine.js`, `phase4_polish.js`): Legacy v1 → v2 migration, `repair()`, checksummed save bundles, backup/restore.
- **Offline PWA & caching** (`sw.js`, `manifest.webmanifest`, `index.html`): Service worker versioning (currently `hollow-crown-v47`), asset caching, offline fallback.
- **Sealed content vault & contributor rules** (`content_engine.js`, `content/pack_vault.js`, `CONTRIBUTING_LLMS.md`): Base64-sealed pack loader, auto-registration of hidden regions, NPCs, companions, quests, twists, and delve blueprints.

## 2. Combat, Tactics & Dungeon Delving
Owns every risk/reward fight, tactical action, and subterranean expedition.
- **Core turn-based combat** (`combat_rules.js`, `economy.js`, `phase3_gameplay.js`): Shared location-independent initiative, turn order, action/bonus-action/reaction economy, spell-slot and spell resolution, item actions, conditions, concentration checks, death saves, AI archetypes, and mercy/spare flags.
- **Tactical action bar** (`aaa_live_bridge.js`): Live **Guard / Shove / Feint** buttons and unlocked class milestone triggers inside `S.fight`.
- **Dungeon delve engine** (`dungeon_delve.js`): Seeded branching DAG maps, 4 biomes, SVG fog-of-war map, **Light / Noise / Unbanked Haul** tension, safe extraction & flee penalties; local Wisdom searches persist discovered entrances and gate entry prompts until known.
- **Delver’s multitool & puzzles** (`dungeon_delve.js`): Torch, Lockpick, Crowbar, Chalk, Rope with stat-backed checks, tool combos, and 4 bespoke puzzle archetypes (*Sunken Flagstones*, *Brass Glyph Dial*, *Counterweight Valves*, *Sooted Mirrors*).
- **Boss phases & stalking patrol AI** (`dungeon_delve.js`): BFS patrol hunter, Hide/Block Passage counterplay, 2nd-phase boss escalations, biome relics, and `clearedDelves` memory.

## 3. Character Progression, Gear & Crafting
Owns hero identity, leveling math, itemization, and build synergies.
- **Hero creator & name generation** (`hollow-crown2.html`, `names.js`, `app.js`): Races, classes, ability scores, deterministic anti-repetition name generator, printable character sheet.
- **Leveling & milestone abilities** (`phase6_progression.js`): Levels 1–12 XP curve, proficiency scaling, ASI/feat queue, spell slot tiers 1–5, active class abilities.
- **Item rarity, affixes & durability** (`crafting_affixes.js`): *Common / Masterwork / Relic* tiers, 6 stat-tag affixes, wear/repair states (*Pristine → Broken*).
- **Camp crafting matrix** (`crafting_affixes.js`): Recipes tied directly to regional export materials (`ore`, `iron`, `stone`, `herbs`, `wood`, `salt`, `silk`, `food`).
- **Cross-system stat aggregator** (`stat_integration.js`): Live `weaponBonus`, `acBonus`, `checkBonus`, `lightDrainMod`, and post-combat durability wear.

## 4. Living World Simulation & Economy
Owns how the realm breathes, shifts over time, and prices goods.
- **World graph & causal events** (`phase2_world.js`, `world_expansion.js`, `living_world.js`, `world_systems.js`): Travel routes, weather, NPC schedules, escalating bandits → shortage → friction chains, delayed consequence callbacks.
- **Global simulation systems** (`aaa_world_sim.js`): 4-season calendar (28 days/season), supply-chain stress propagation, **Waking Clock** threat meter (`Dormant → Awakening`), persistent regional **Scars** (`Flourishing / Stable / Scarred`).
- **Faction territory control** (`phase7_narrative.js`): Regional control across `wardens`, `conclave`, `tidebound`, and `freefolk`.
- **Dynamic trade & town markets** (`trade_economy.js`, `economy.js`): Export discounts vs. import markups, scarcity multipliers, **Buy / Sell** material trading, **Delver’s Kit** tool restock, automatic `delve:extracted` loot drops, Map **Trade Routes & Shortages** ledger.

## 5. Narrative, Dialogue & Investigation
Owns conversations, quests, mystery solving, and endings.
- **Reactive dialogue engine** (`aaa_dialogue.js`, `talk.js`): Conditional guards (flags, race, class, feat, item, time, weather, trust, faction controller), passive whispers, trust-aware greetings.
- **Quest & contract systems** (`quests.js`, `phase3_gameplay.js`, `phase7_narrative.js`): Branching quest stages with deadlines, procedural local contract board with persistent NPCs, secret vault quest hooks.
- **Clue Board & deductions** (`phase7_narrative.js`, `aaa_live_bridge.js`): Keyword threads linking rumours, journal notes, and cleared delves into one-click XP deductions.
- **Offline DM bridge & chronicle** (`dm.js`, `phase5_unify.js`, `world_chronicles.js`): Action-cost resolution, rumour propagation across roads, campaign book aggregation, epilogue builder (`HC.epilogue`).

## 6. Companions, Relationships & Party Systems
Owns who travels with you, how they react, and their personal stories.
- **Companion profiles & loyalty** (`party.js`, `phase3_gameplay.js`): Approval reactions to faction/value choices, gear equipping, departure warnings.
- **Personal loyalty arcs** (`companion_arcs.js`, `stat_integration.js`): 3-chapter personal quests (*Lyra*, *Bram*, *Sera*), unlocked passive perks, location + trust gating (`HC.stats.canAdvanceArc`).
- **Banter & campfire scenes** (`companion_arcs.js`, `phase7_narrative.js`, `stat_integration.js`): Context-aware two-voice banter pairs (`road`, `camp`, `storm`, `town`) and reactive campfire vignettes.
- **Companion delve roles** (`dungeon_delve.js`): Active party perks for lockpicking, light drain, and early patrol detection.

## 7. Presentation, Pixel Art & Audio
Owns everything the player sees, hears, and adjusts.
- **Pixel art maps & portraits** (`maps.js`, `faces.js`, `hollow-crown2.html`): World map with fog-of-war (`isRegionVisible`), compass rose, weather FX, event badges, 80×90 contextual NPC portraits.
- **Interior headers & seasonal particles** (`atmosphere_fx.js`): State-driven SVG headers (`tavern`, `shop`, `ruin`, `camp`, `road`), seasonal snow/leaf/blossom/firefly overlays, `prefers-reduced-motion` guards.
- **HUD, settings & UI shell** (`ui.js`, `scene_ui.js`, `aaa_live_bridge.js`, `aaa_presentation.js`): Exclusive Explore / Dialogue / Combat screens; location-area navigation; character-portrait conversations; combat-only action menus; compact Season/Realm/Scar HUD strip, Difficulty presets (*Story / Classic / Hardcore*), 3-layer volume mixer, typewriter pacing.
- **Hybrid audio engine** (`phase8_ux_audio.js`, `audio/README.md`): Web Audio synth fallback, mood crossfades (`town`, `road`, `dungeon`, `tense`, `danger`), drop-in `./audio/<mood>.mp3` support.

## 8. QA, Validation & Release Engineering
Owns automated safety nets and cross-team integration checks.
- **Unit & integration suites** (`tests/phase1.test.js` – `phase7_8.test.js`, `aaa_v2.test.js`, `live_bridge.test.js`, `dungeon_delve.test.js`, `systems_v1.test.js`, `stat_integration.test.js`, `trade_economy.test.js`): Syntax checks, SW cache checks, load order, gameplay math, and UI render markers.
- **Non-spoiler vault validator** (`tests/validate_content.js`): Validates references/IDs/factions inside `content/pack_vault.js` while printing **counts and PASS/FAIL only**.
- **Browser E2E smoke tests** (`tests/ui_smoke.py`, `tests/scene_modes_smoke.py`): Local Playwright verification of live click-through flows, mobile sizing, and save/reload persistence.

---

## Delegation Rules
1. Assign each team its own feature module(s) and matching test file.
2. Keep one designated **integrator** for shared wiring files (`hollow-crown2.html`, `sw.js`, `aaa_live_bridge.js`) to prevent script-order or cache-version conflicts.
3. Route all secret content additions strictly through `content/pack_vault.js` under `CONTRIBUTING_LLMS.md`, and always run `node tests/validate_content.js` without printing decoded contents.
