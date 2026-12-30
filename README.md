# The Hollow Crown

A mobile-first fantasy adventure with a persistent local save. The original campaign is retained; optional systems add companion relationships, faction standing, branching investigations, discoveries, crafting, equipment, a codex, interconnected world chronicles and locally generated ambience.

## Play on iPhone

1. Enable GitHub Pages: **Settings → Pages → Deploy from a branch → main → /(root)**.
2. Open the published site in Safari: https://bthom-9.github.io/DND/
3. Use **Share → Add to Home Screen**.
4. Open the installed icon once while online so the offline cache can be prepared.

The game is a browser app, not a native App Store application. iOS may require the first online visit before offline assets are cached.

## Save safety

Saves are stored in Safari's local storage on the device. Open **Save** and copy the complete backup code somewhere safe. Use that code to restore a save after browser data is cleared or when moving to another device. The service worker caches the app shell, not the save data.

## Systems

- Original story, combat, character creation, map, journal and save/restore.
- Companion trust and optional personal chapters.
- Four faction reputations with unlocks and consequences.
- Branching investigations with ability-check, negotiation and combat approaches.
- Discoverable landmarks, field notes and campaign codex.
- Crafting materials, recipes and equippable bonuses.
- World events, travel-day progression and ambient settlement descriptions.
- Three interconnected, multi-chapter world chronicles linking Greyhall, Saltmarrow and Port Gilden through shared historical clues.
- Regional travel routes with journey times, provisions, travel logs and random road encounters.
- Persistent NPC schedules, relationship trust, rumours and multi-stage personal stories.\n- Optional locally generated ambient audio.
- Mobile touch targets, safe-area spacing, larger text and contrast controls.

## Development

- `hollow-crown2.html`: original adventure and app shell.
- `core_engine.js`: Phase 1 canonical state schema (v2), versioned save migration & integrity checks, event bus, unified item catalog & weight engine, action-cost time engine, NPC alias registry, and consequence flags ledger.
- `phase2_world.js`: Phase 2 living-world simulation (stateful weather, causal event chains, traveling rumour network with reliability decay, time/weather-reactive NPC schedules, NPC-to-NPC friction scenes, and delayed consequence callbacks).
- `phase3_gameplay.js`: Phase 3 gameplay depth (pace-based multi-route travel, branching quest engine with deadlines, companion faction reactivity & gear, tactical combat turn economy, conditions & AI archetypes).
- `phase4_polish.js`: Phase 4 campaign cohesion & polish (unified searchable Campaign Book/Codex, live 12-region map status indicators, dynamic ambience profile, and checksummed save-bundle export/import).
- `names.js`: race-aware and role-aware fantasy name generator (`HC.names` + `window.fantasyName`) for character creation and NPCs.
- `phase5_unify.js`: Phase 5 full legacy unification bridge (`HC.ui` tab registry, `HC.factions` perks, `HC.unify` bidirectional NPC/chronicle/quest/party sync, and `HC.dmBridge` typed-DM context & action costs).
- `phase6_progression.js`: Phase 6 Levels 1–12 progression system (XP curve, dynamic proficiency, ASIs & 8 Feats at Lv 4/8/12, active class abilities Lv 3/6/10, spell slot tiers 1–5, crafting mastery, companion scaling, and Hero-tab Level-Up UI).
- `phase7_narrative.js`: Phase 7 interactive Clue Board, procedural world-state Contract Board (`HC.names` givers), 12-region faction territory control, campfire vignettes, and personalized campaign epilogue.
- `phase8_ux_audio.js`: Phase 8 hybrid MP3/Web-Audio ambience engine (plus SFX), pre-action time cost chips, checkpoint/undo snapshots, nav notification dots, and save health diagnostics.
- `audio/README.md`: exact drop-in MP3 filenames and verified free/CC0 fantasy RPG track sources.
- `content_engine.js`: data-driven expansion pack registry & sealed vault decoder (`HC.content`).
- `aaa_dialogue.js`: conditional reactive dialogue engine (`HC.dialogue`) with passive whispers & companion interjections.
- `aaa_world_sim.js`: 4-season calendar (`HC.seasons`), downstream supply-chain economy (`HC.supplyChain`), Waking Clock (`HC.wakingClock`), and region scars (`HC.scars`).
- `aaa_presentation.js`: Story/Classic/Hardcore difficulty (`HC.difficulty`), two-layer audio mixer (`HC.mixer`), and typewriter pacing (`HC.fx`).
- `content/pack_vault.js`: base64-sealed expansion vault (**do not read or spoil in chat**).
- `CONTRIBUTING_LLMS.md`: mandatory spoiler-free contributor rules and pack JSON schema for all LLMs.
- `world_expansion.js`: additive world and progression systems.\n- `world_chronicles.js`: three multi-stage narrative arcs and persistent lore discoveries.
- `living_world.js`: regional travel, provisions, map routing and persistent NPC simulation.
- `ui.js`: iPhone layout, action time costs, short rests, save slots and backups.
- `economy.js`: inventory, merchants, world events, rumours, tactical combat and save files.
- `dm.js`: location scenery and typed, rules-based Dungeon Master play.
- `actions.js`: 5e skill checks, combat actions and everyday typed commands.
- `talk.js`: spoken-style text, conversations and staged quests.
- `party.js`: prologue, companions met through checks, party loyalty.
- `maps.js`: pixel-style world and local maps tied to travel.
- `faces.js`: pixel portraits, personal and city reputation.
- `quests.js`: danger levels, puzzles, scattered clues and preparation.
- `app.js`: side menu, split layout, tap-to-roll dice, character details and printable sheet.
- `tests/phase1.test.js`: automated Node.js unit test suite covering Phase 1 migration, integrity repair, weights, time, event bus, NPC aliases, and syntax validation (`node tests/phase1.test.js`).
- `tests/phase2.test.js`: automated Node.js unit test suite covering Phase 2 weather, causal event escalation, rumour propagation/decay, NPC schedules, friction resolution, and delayed callbacks (`node tests/phase2.test.js`).
- `tests/phase3.test.js`: automated Node.js unit test suite covering Phase 3 pace travel, branching quests/deadlines, companion reactivity/equipment, and tactical combat AI (`node tests/phase3.test.js`).
- `tests/phase4.test.js`: automated Node.js unit test suite covering Phase 4 Campaign Book search/filter, live map region state, ambience profiles, and checksummed save bundles (`node tests/phase4.test.js`).
- `tests/art_names.test.js`: automated checks for `names.js` race/role/anti-repeat/seeded generation and `maps.js`/`faces.js` pixel art upgrades (`node tests/art_names.test.js`).
- `tests/phase5_6.test.js`: automated Node.js unit & integration tests covering Phase 5 unification + Phase 6 Levels 1–12 progression (`node tests/phase5_6.test.js`).
- `tests/phase7_8.test.js`: automated Node.js tests covering Phase 7 Clue Board, contracts, territory, vignettes, epilogue, and Phase 8 audio/QoL/diagnostics (`node tests/phase7_8.test.js`).
- `tests/validate_content.js`: spoiler-free validator for sealed expansion vaults (`node tests/validate_content.js`).
- `tests/aaa_v2.test.js`: spoiler-free tests for `HC.content`, `HC.dialogue`, `HC.seasons`, `HC.supplyChain`, `HC.wakingClock`, `HC.scars`, `HC.difficulty`, and `HC.mixer` (`node tests/aaa_v2.test.js`).
- `tests/smoke.py`: iPhone-sized browser test (`python3 tests/smoke.py`, needs Playwright).
- `sw.js`: offline app-shell cache.
- `manifest.webmanifest` and `icon.svg`: install metadata and app artwork.




After reviewing the current main branch, my wishlist would be considerably bigger than adding more quests, NPCs, and equipment.

I would turn The Hollow Crown into a persistent, simulation-driven fantasy RPG where the world continues to feel alive whether the player is exploring, fighting, resting, shopping, or simply talking to people.

The foundations are already there: the original campaign, companions, factions, chronicles, regional travel, NPC relationships, rumours, crafting, a journal, and the beginnings of a time and survival system.

The next step should be making all those systems work together reliably.

My wishlist for The Hollow Crown

I’ve divided this into four development priorities. The first is technical, because adding more features to the current architecture without addressing its limitations will make the game increasingly difficult to maintain.

Priority 1 — Build a proper RPG engine

Highest priority

These are the improvements I would make before expanding the game world much further.

1. A genuine persistent world clock

The current implementation has a clock and day/night phases, but NPC schedules are still relatively simplistic. The generic action wrapper also advances time by ten minutes whenever go() is called, regardless of what the player actually did.

I would replace that with a proper action-based time engine.

Every action would have an explicit time cost.

Action	Example time cost
Short conversation	5 minutes
Extended conversation	15 minutes
Search a room	10 minutes
Investigate a clue	30 minutes
Eat a meal	30 minutes
Purchase supplies	10 minutes
Craft an item	1–4 hours
Travel	Based on distance and terrain
Short rest	1 hour
Long rest	8 hours

The world should respond to the clock:

* Shops open and close.
* NPCs follow individual schedules.
* Guards change shifts.
* Taverns become busier in the evening.
* Some quests become available only at particular times.
* Certain characters sleep, work, travel, or visit other locations.
* Weather and world events change.
* Some opportunities disappear if ignored for too long.

I would also introduce a proper calendar with weekdays, seasons, festivals, and important world dates.

The goal: If you spend an entire day investigating something, the world should have changed by the time you finish.

2. A complete inventory and economy

The current resource tracking is a useful starting point, but it isn’t yet a complete inventory system.

I would build one unified inventory database.

Every item should have:

* Unique item ID.
* Name and description.
* Category and rarity.
* Weight.
* Purchase and sale value.
* Stackability.
* Equipment slot, if applicable.
* Bonuses and special effects.
* Durability, where applicable.
* Whether it is consumable, quest-related, or sellable.

I would introduce:

System	Function
Backpack	All carried items
Equipment	Weapon, armour, shield, accessories
Currency	Gold, silver, copper
Storage	Personal chests and rented storage
Merchants	Buy and sell individual items
Loot	Proper item drops
Encumbrance	Weight affects movement and travel
Consumables	Food, water, potions and other supplies

I would also make merchants location-specific. A blacksmith should sell different things from an apothecary, and a remote settlement shouldn’t necessarily have the same prices as a major trading city.

One important correction: the current implementation calculates estimated weights for several item categories, but doesn’t yet enforce encumbrance or consistently route every item reward through one inventory interface. That needs to be resolved before the weight system becomes a meaningful gameplay mechanic.

3. A proper save architecture

The current game uses local browser storage and exportable JSON save codes. That’s functional, but I would strengthen it considerably.

My wishlist:

* Automatic saving after every meaningful action.
* Multiple save slots.
* Autosave and manual save.
* Versioned save migrations.
* Automatic backup before migration.
* Save integrity checks.
* Recovery from corrupted saves.
* Export/import backups.
* Optional cloud synchronization across devices.

The cloud feature would be particularly valuable if you intend to play on both your iPhone and computer.

I would keep local saves as the primary mechanism and introduce cloud synchronization as an optional layer.

4. Automated testing

This is probably the least exciting feature, but one of the most important.

The game has several JavaScript files that extend and override existing functions. This makes script ordering and state interactions particularly important.

I would introduce:

* Automated JavaScript unit tests.
* Automated browser tests.
* iPhone-sized viewport testing.
* Save migration tests.
* Combat simulation tests.
* Inventory and economy tests.
* Time progression tests.
* Quest completion and failure tests.

Phase 1 update: daily food and water depletion now runs through `HC.time.advance()` in `core_engine.js` with no elapsed-day cap, and item weights are unified across both `world_systems.js` and `economy.js` (resolving the prior 2× discrepancy).

I would fix these types of problems before introducing more interconnected mechanics.

Priority 2 — Make the world genuinely alive

Biggest gameplay opportunity

This is where I think The Hollow Crown could become substantially better than a conventional text adventure.

5. Individual NPC personalities and lives

Every important NPC should have their own persistent identity.

I would give each NPC:

* Name, age, appearance and personality.
* Occupation and home.
* Daily schedule.
* Family and friends.
* Personal objectives.
* Likes and dislikes.
* Relationship with the player.
* Memories of previous interactions.
* Knowledge of world events.
* Opinions about other NPCs and factions.

For example:

You meet a blacksmith in Emberford.

Initially, he is suspicious of you. You help him recover stolen materials. His trust increases. Eventually, he offers better equipment and tells you about a secret weaponsmith in another settlement.

But there is more.

You return several days later and discover that he is arguing with a merchant because the merchant has been selling stolen materials.

You can intervene, ignore the situation, or take advantage of it.

The important part is that these events should persist.

NPCs should not exist solely to give the player quests. They should have lives independent of the player.

The current NPC system has trust, memories, rumours, and personal quest arcs. I would evolve those into a proper NPC simulation rather than just adding more characters.

6. A real rumour and information network

The existing rumour system is a good foundation.

I would expand it so that information actually moves through the world.

Examples:

* A merchant tells you about a dangerous road.
* A traveller carries that information to another settlement.
* A tavern keeper hears a distorted version.
* A guard gives you a different account.
* You discover that the original rumour was deliberately planted.

Rumours should have:

* Source.
* Reliability.
* Age.
* Geographic reach.
* Associated NPCs.
* Consequences if acted upon.

This would create opportunities for investigation without constantly relying on explicit quest markers.

7. A dynamic world-event system

I would introduce events that happen independently of the player.

Examples:

* Bandit activity increases along a trade route.
* A settlement experiences a food shortage.
* A noble family enters a political dispute.
* A travelling merchant arrives.
* A monster begins occupying a nearby ruin.
* A faction takes control of a strategic location.
* A festival attracts visitors.
* A major NPC disappears.

These events should have consequences.

If a road becomes dangerous, merchants might stop using it. If merchants stop using it, supplies become scarce. If supplies become scarce, prices rise and relationships deteriorate.

This creates a world where events have a chain of consequences rather than simply generating random flavour text.

8. More meaningful travel

I would make travel a complete gameplay system.

Features:

* Regional maps with different terrain.
* Weather affecting journey duration.
* Daytime and nighttime travel risks.
* Camping and camp management.
* Hunting and gathering.
* Roadside discoveries.
* Travelling merchants.
* Hidden locations.
* Ambushes and rescue opportunities.
* Companion-specific travel dialogue.
* Different route choices with meaningful consequences.

I would also distinguish between travelling quickly, carefully, and stealthily.

A dangerous mountain pass might be faster but more likely to produce an encounter. A longer forest route might provide opportunities to gather materials.

Travel should be an experience, not simply a button that changes the player’s location.

Priority 3 — Make the RPG deeper

9. A substantially better combat system

The current combat is relatively simple. I would expand it into a tactical, turn-based system.

My wishlist:

* Initiative order.
* Movement and positioning.
* Action, bonus action and reaction.
* Armour, shields and weapon properties.
* Conditions and status effects.
* Resistances and vulnerabilities.
* Enemy-specific abilities.
* Enemy AI.
* Companion combat roles.
* Environmental effects.
* Boss phases.
* Meaningful escape and surrender mechanics.

I would also give enemies distinct behaviour.

A goblin might flee when its leader dies. A bandit might demand money rather than fight. An intelligent enemy might target your healer.

Combat should reward preparation, character builds, and tactical decisions.

10. Proper character development

The character system should go beyond increasing HP and damage.

I would introduce:

* Skill proficiency.
* Character backgrounds.
* Feats.
* More meaningful class progression.
* Specializations.
* Spell progression.
* Weapon proficiency.
* Class-specific dialogue.
* Character-specific quest outcomes.

For example, a Rogue should have options that a Paladin does not. A high-Charisma Bard should be able to resolve situations through dialogue that might otherwise require combat.

Your character should feel different depending on how you build them.

11. Meaningful companion systems

Companions should have their own:

* Equipment.
* Combat abilities.
* Personal quests.
* Opinions.
* Relationship progression.
* Character conflicts.
* Dialogue during exploration.
* Reactions to major decisions.

I would also introduce companion approval and disagreement.

A companion might refuse to participate in a decision that conflicts with their values. Another might leave the party if trust deteriorates sufficiently.

This creates genuine consequences for player decisions.

12. A much deeper quest engine

The current game has investigations, personal quests, chronicles, and generated side quests.

I would introduce a proper quest-state engine.

Each quest would support:

* Multiple stages.
* Optional objectives.
* Alternative solutions.
* Hidden objectives.
* Time limits.
* Failure conditions.
* NPC dependencies.
* Faction dependencies.
* Multiple endings.
* Long-term consequences.

I would also make quest chains connect to one another.

Completing one quest could unlock another, change an NPC’s behaviour, alter merchant availability, or permanently change a settlement.

Priority 4 — Turn it into a polished premium-feeling app

13. A complete visual identity

The game already has a dark fantasy visual direction. I would take it much further.

I would redesign the interface around a consistent visual language:

* Illustrated locations.
* Character portraits.
* Animated dice.
* Illustrated inventory items.
* Proper equipment slots.
* World map with discovered locations.
* Quest and journal illustrations.
* Distinct visual treatment for dialogue, combat, and exploration.

The interface should feel like an interactive fantasy journal rather than a collection of web forms.

14. A much better dialogue system

I would make conversations more interactive.

Instead of simply selecting from two or three buttons, conversations could include:

* Persuasion.
* Deception.
* Intimidation.
* Insight.
* Knowledge checks.
* Relationship-dependent dialogue.
* Previous-choice references.
* Hidden dialogue options.
* Companion interruptions.

NPCs should remember important conversations and reference them later.

15. A proper journal and codex

I would consolidate the existing Journal, Codex, quest history, NPC memories, and discoveries into a unified reference system.

The player should be able to review:

* Active and completed quests.
* Important decisions.
* NPC profiles and memories.
* Known rumours.
* Faction relationships.
* Discovered locations.
* Historical events.
* Important clues.
* Character progression.
* Travel history.

I would also make it possible to search the journal and filter entries by NPC, location, quest, and date.

16. A world that remembers player decisions

This is the feature I would consider most important from a storytelling perspective.

The game should maintain a persistent record of consequential choices.

For example:

You spare a bandit leader early in the campaign.

Several days later, that bandit leader returns. Perhaps they help you, perhaps they betray you, or perhaps they have changed.

You might encounter someone who heard about your actions.

The game should be able to reference those decisions without requiring you to remember every detail yourself.

The development roadmap I would actually follow

I would not build all these features simultaneously. I would prioritize them as follows.

Phase 1 — Technical foundation

Do first

* Refactor the shared game state and action system.
* Fix clock advancement and daily resource accounting.
* Build a unified inventory and economy.
* Introduce versioned save migrations and recovery.
* Establish automated browser and gameplay tests.

Phase 2 — Living world

* Individual NPC schedules and routines.
* NPC relationships and memory.
* Rumour propagation.
* Dynamic world events.
* Meaningful travel, weather and camping.

Phase 3 — RPG depth

* Tactical combat.
* Character progression.
* Companion development.
* Expanded dialogue.
* Branching quest engine.
* Merchant and crafting economy.

Phase 4 — Premium experience

* Illustrated locations and characters.
* Redesigned inventory and character interface.
* Interactive world map.
* Enhanced journal and codex.
* Audio, animations and accessibility.
* Optional cloud saves.

My five biggest recommendations

If I had to select only five major investments, they would be:

Rank	Investment	Why it matters
1	Proper underlying game engine	Makes every future system more reliable
2	Living NPC simulation	Makes the world feel inhabited
3	Unified inventory and economy	Creates meaningful resource management
4	Persistent choices and consequences	Makes the story feel personal and coherent
5	Tactical combat and character development	Creates meaningful RPG depth

One architectural decision I would make

I would also make a fairly significant change to how the game is built.

Right now, the original adventure is largely contained in hollow-crown2.html, while the expansion systems are separate JavaScript files that extend or override existing functions.

That has been a practical way to develop the game, but I would eventually move toward a modular architecture:

THE HOLLOW CROWN
│
├── Core Engine
│   ├── Game State
│   ├── Action Manager
│   ├── Time Engine
│   ├── Save Manager
│   └── Event System
│
├── Character Systems
│   ├── Character Creation
│   ├── Attributes & Skills
│   ├── Inventory
│   ├── Equipment
│   └── Progression
│
├── World Simulation
│   ├── NPC Schedules
│   ├── Relationships
│   ├── Rumours
│   ├── Factions
│   ├── Economy
│   └── World Events
│
├── Gameplay
│   ├── Combat
│   ├── Exploration
│   ├── Travel
│   ├── Crafting
│   └── Quests
│
├── Narrative
│   ├── Main Campaign
│   ├── Personal Stories
│   ├── World Chronicles
│   └── Dialogue
│
└── Interface
    ├── Story
    ├── Character
    ├── Inventory
    ├── World Map
    ├── Journal
    └── Settings

The important distinction is that the underlying engine would manage time, state, inventory, and consequences. Individual gameplay systems would use that engine rather than independently modifying shared state.

That would make the game much easier to expand without breaking previously implemented features.

My overall assessment

The Hollow Crown has a promising foundation, but I would not describe its current implementation as a fully developed living-world RPG yet.

The biggest gap is not the amount of content. It is the integration between systems.

A world-class version should have the following characteristics:

* Consistency: Actions, time, resources, and consequences always behave predictably.
* Persistence: NPCs, locations, relationships, inventory, and decisions are remembered.
* Interdependence: Systems influence each other rather than operating as isolated features.
* Agency: There are multiple meaningful ways to approach problems.
* Reactivity: The world responds to what the player does and what the player neglects to do.
* Presentation: The interface makes the experience feel like a cohesive fantasy RPG.

My strongest recommendation is to stop adding isolated features temporarily and build Phase 1 properly. A reliable engine with a smaller amount of interconnected content will produce a substantially better game than dozens of loosely connected features.
