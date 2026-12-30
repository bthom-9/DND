# The Hollow Crown — AAA Development Roadmap

> **Canonical development strategy and implementation reference**
>
> Repository: [bthom-9/DND](https://github.com/bthom-9/DND)  
> Target: premium, single-player, offline-first fantasy RPG / PWA  
> Status: strategic roadmap; not a claim that the listed work is implemented  
> Audience: human developers, AI coding agents, reviewers, testers, and future maintainers

---

## 1. Purpose and authority

This document translates the AAA-quality vision for **The Hollow Crown** into a durable, actionable development framework. It defines the target product, system pillars, dependencies, implementation phases, acceptance criteria, engineering rules, and quality gates.

Use this document as the long-term product roadmap when planning features, creating GitHub issues, reviewing pull requests, or asking an LLM to work in this repository.

### How to use this document

1. Read this document together with \`ARCHITECTURE.md\` and \`CONTRIBUTING_LLMS.md\` before proposing architectural changes.
2. Inspect the current \`main\` branch before assuming a feature is missing or implemented.
3. Treat existing code as the implementation baseline, not this roadmap. This document describes the target state.
4. Break each epic into small, testable pull requests.
5. Update this document when priorities, architecture, or acceptance criteria materially change.
6. Never mark a roadmap item complete based only on the existence of a file, function, UI control, or prototype. Verify behavior, persistence, integration, and tests.

### Important content-security rule

The Hollow Crown contains protected narrative content. Do not disclose, summarize, quote, infer, or expose sealed story content, hidden locations, secret characters, quest twists, or other spoiler-protected material in issue titles, PR descriptions, commit messages, test output, logs, screenshots, documentation, or LLM responses. Discuss narrative architecture and content pipelines at the system level without revealing protected content. Preserve all existing content-validation and secrecy requirements.

---

## 2. Product vision

The Hollow Crown should become a deep, persistent, choice-driven fantasy RPG in which:

- The player can attempt almost any reasonable action using natural language or explicit game controls.
- The game adjudicates actions through consistent, authoritative rules.
- Combat is tactical, multi-actor, and mechanically coherent.
- The world continues evolving when the player is elsewhere.
- NPCs have schedules, memories, goals, relationships, and reactions.
- Factions and regional systems pursue objectives independently.
- Exploration, travel, dungeons, survival, and preparation create meaningful decisions.
- Companions are full party members with distinct personalities, tactics, and personal arcs.
- Player decisions create lasting consequences.
- The complete campaign can be saved, closed, reopened, and continued reliably.
- The experience is visually and aurally cohesive on iPhone, tablet, and desktop.
- Core gameplay remains usable offline.

The target is **premium RPG quality**, not feature count. A smaller number of deeply integrated systems is preferable to many disconnected mechanics.

### Five design pillars

1. **Living world:** time, NPCs, factions, settlements, economies, and events evolve independently.
2. **Meaningful character identity:** builds, background, personality, reputation, relationships, and decisions shape play.
3. **Tactical gameplay:** combat and non-combat challenges reward planning, skill, and adaptation.
4. **Immersion:** art, writing, sound, interface, and world simulation reinforce one coherent fantasy.
5. **Persistence and consequence:** the game remembers what happened and reflects it consistently.

---

## 3. Priority and status conventions

### Priority

- **P0 — Foundational:** blocks other work or is essential to correctness, persistence, or core play.
- **P1 — High:** necessary for the intended premium experience; follows foundational dependencies.
- **P2 — Expansion:** valuable depth or optional systems after the core experience is reliable.
- **P3 — Later/experimental:** only pursue when product value and technical cost are justified.

### Roadmap status

Roadmap checkboxes are intentionally unchecked. They must only be checked after implementation and verification on the current branch.

- [ ] Not started / not verified
- [x] Completed and verified (use only with evidence)
- [~] In progress (use only when a concrete implementation exists)

Do not infer completion from a roadmap description or an earlier conversation. Verify the current repository.

---

## 4. Development principles

### 4.1 Build one coherent game, not disconnected features

Every subsystem must use shared authoritative state and documented interfaces. A UI panel must not maintain its own competing version of health, inventory, location, time, currency, quest progress, or relationships.

### 4.2 Rules are authoritative; narrative describes their outcomes

Free-text DM responses may interpret intent and describe outcomes, but must not independently grant items, change stats, bypass prerequisites, create arbitrary quest progress, or contradict game rules. All consequential changes must pass through validated game actions.

### 4.3 Persistent state must be explicit

Any feature that affects future gameplay must define:
- What state it owns.
- When it changes.
- How it is saved.
- How it is restored.
- How old saves migrate.
- How invalid or partial state is repaired or rejected.
- Which tests prove persistence.

### 4.4 Prefer integration over feature sprawl

A new mechanic is incomplete until it works with relevant existing systems. For example, food consumption must integrate with party size, time, travel, inventory, rest, saves, and UI.

### 4.5 Preserve offline-first behavior

Core game state, rules, content needed for the current experience, and save/load must remain available offline. Network-dependent enhancements must degrade safely and must not make core gameplay inaccessible.

### 4.6 Make mobile a first-class target

Design and test for iPhone touch interaction, safe areas, small screens, interrupted sessions, browser storage limitations, and mobile performance. Desktop should expand the layout, not fork the rules.

### 4.7 Do not rewrite everything at once

Modernize incrementally. Preserve working systems, establish tests before refactors, migrate state deliberately, and keep each pull request reviewable.

---

# 5. The twelve development pillars

## Pillar 1 — Core engine, architecture, and persistence

**Priority: P0**

**Objective:** Establish a reliable foundation so all game systems agree about what happened and what is true.

### 1.1 Canonical game state

- [ ] Define one authoritative game-state schema.
- [ ] Define ownership for character, party, world, location, combat, quest, inventory, equipment, NPC, faction, time, and narrative consequence state.
- [ ] Eliminate duplicate sources of truth.
- [ ] Establish explicit module interfaces.
- [ ] Validate state at action boundaries.
- [ ] Prevent contradictory state combinations.
- [ ] Establish event names, payload schemas, and event ownership.
- [ ] Make state transitions inspectable in development builds.
- [ ] Document which data is transient, persistent, derived, or cached.

### 1.2 Action and consequence pipeline

Every meaningful action should follow a common pipeline:

1. Parse and identify intent.
2. Validate actor, target, location, prerequisites, and current mode.
3. Determine rules, checks, resource costs, and time costs.
4. Resolve success, partial success, or failure.
5. Apply authoritative state changes.
6. Emit events for dependent systems.
7. Update journal/history where appropriate.
8. Persist the resulting state.

Features:
- [ ] Standard action definitions.
- [ ] Preconditions and requirements.
- [ ] Skill and ability check interfaces.
- [ ] Action/resource/time costs.
- [ ] Explicit failure results.
- [ ] Delayed consequences.
- [ ] Idempotency protection against duplicate submissions.
- [ ] Structured action-result records.
- [ ] Action audit log suitable for debugging without revealing protected story content.

### 1.3 Location and scene invariants

Use a canonical location hierarchy:

**World → Region → Settlement/Wilderness Area → Local Area → Interior/Dungeon → Room/Encounter Space**

- [ ] A player has exactly one active location at a time.
- [ ] Entering a dungeon or interior replaces the active location context.
- [ ] Parent locations remain navigation/return context, not a second active location.
- [ ] The header displays the canonical area and current sublocation.
- [ ] Travel, rest, encounters, dialogue, and dungeon transitions use the same location model.
- [ ] Combat can begin anywhere and does not incorrectly change the player's location.
- [ ] Combat can end without restoring a stale location.
- [ ] Save/load preserves the exact active location and valid return path.
- [ ] Stale scene actions are invalidated after transitions.
- [ ] UI, NPC availability, encounters, and world simulation all read the same location state.

**Acceptance:** It is impossible for the player to occupy two locations simultaneously. Every interface and subsystem reports the same active location.

### 1.4 Save/load and recovery

- [ ] Versioned save schema.
- [ ] Explicit migrations between schema versions.
- [ ] Multiple manual save slots.
- [ ] Autosave checkpoints.
- [ ] Rolling backup/recovery strategy.
- [ ] Atomic or interruption-safe writes where supported.
- [ ] Corruption detection and safe recovery.
- [ ] Export/import with integrity validation.
- [ ] Save preview: character, location, level, playtime, and save date.
- [ ] Long-campaign storage tests.
- [ ] Browser storage quota/error handling.
- [ ] Recovery when browser storage is evicted or unavailable.
- [ ] Optional cloud backup/transfer, without making it mandatory for offline play.
- [ ] Compatibility tests for saves created by older releases.

### 1.5 Architecture quality

- [ ] Separate rules, content data, simulation, persistence, and presentation.
- [ ] Reduce uncontrolled global mutation.
- [ ] Centralize action dispatch.
- [ ] Define deterministic random seeds where useful for tests and reproducibility.
- [ ] Add structured error handling and diagnostics.
- [ ] Document dependency direction and module boundaries.
- [ ] Remove dead or duplicate code only with regression coverage.

**Exit gate:** Core state invariants are tested; saves survive reload and migration; modules use documented interfaces; major gameplay actions follow a validated pipeline.

---

## Pillar 2 — Combat and tactical rules

**Priority: P0**

**Objective:** Deliver a complete, consistent, location-independent tactical combat experience based on the project's chosen D&D rules baseline.

The project must explicitly document which D&D edition and rules interpretation it implements. Do not mix rules from different editions without documenting intentional house rules. Where official source text is not licensed for redistribution, use original summaries and appropriately licensed content.

### 2.1 Encounter lifecycle

- [ ] Start combat from any valid game location.
- [ ] Support multiple player characters, companions, enemies, allies, and neutral combatants.
- [ ] Initiative rolls, modifiers, ties, and ordering.
- [ ] Surprise/ambush handling.
- [ ] Round and turn lifecycle.
- [ ] Combatant death, defeat, retreat, surrender, and removal.
- [ ] Victory and defeat conditions.
- [ ] Reinforcements and multi-wave encounters.
- [ ] Combat interruption and recovery.
- [ ] Combat result application to world state.
- [ ] No location-specific duplicate combat engines.

### 2.2 Action economy

- [ ] Actions.
- [ ] Bonus actions.
- [ ] Reactions.
- [ ] Movement.
- [ ] Object interactions.
- [ ] Readied actions.
- [ ] Opportunity attacks.
- [ ] Help.
- [ ] Dodge.
- [ ] Disengage.
- [ ] Dash.
- [ ] Hide.
- [ ] Grapple and shove.
- [ ] Other supported class/feature actions.
- [ ] Correct reset and consumption timing.
- [ ] Clear validation when an action is unavailable.

### 2.3 Movement and tactical space

- [ ] Movement allowance and remaining movement.
- [ ] Range and reach.
- [ ] Line of sight.
- [ ] Cover.
- [ ] Difficult terrain.
- [ ] Obstacles and blocked paths.
- [ ] Elevation where supported.
- [ ] Forced movement.
- [ ] Falling and environmental damage.
- [ ] Opportunity attack triggers.
- [ ] Position-aware area effects.
- [ ] Tactical map or clear spatial representation.
- [ ] Rules for encounters without a grid.

### 2.4 Attacks, weapons, and damage

- [ ] Melee and ranged attacks.
- [ ] Weapon proficiency.
- [ ] Weapon properties.
- [ ] Finesse, versatile, heavy, two-handed, and light properties where applicable.
- [ ] Dual wielding under the chosen rules.
- [ ] Ammunition.
- [ ] Improvised weapons.
- [ ] Attack modifiers.
- [ ] Critical hits.
- [ ] Damage rolls and modifiers.
- [ ] Damage types.
- [ ] Resistance, vulnerability, and immunity.
- [ ] Temporary hit points.
- [ ] Weapon-specific and magic-item effects.
- [ ] Transparent roll breakdowns.

### 2.5 Spellcasting

- [ ] Spell catalog for supported classes and levels.
- [ ] Cantrips.
- [ ] Spell slots and recovery.
- [ ] Known, prepared, and available spells.
- [ ] Casting time.
- [ ] Components where mechanically relevant.
- [ ] Range and target validation.
- [ ] Area-of-effect resolution.
- [ ] Saving throws and spell attacks.
- [ ] Duration and expiration.
- [ ] Concentration and interruption.
- [ ] Upcasting.
- [ ] Ritual casting where supported.
- [ ] Healing, buffs, debuffs, control, summoning, and damage.
- [ ] Countering and dispelling where supported.
- [ ] Persistent effects and cleanup.
- [ ] Class feature interactions.

### 2.6 Conditions and ongoing effects

- [ ] Implement every condition in the selected rules baseline.
- [ ] Define exact mechanical effects.
- [ ] Define duration and expiration.
- [ ] Define saving throw timing.
- [ ] Define stacking and replacement rules.
- [ ] Define interaction with concentration and death.
- [ ] Test interactions between multiple conditions.
- [ ] Separate core rules conditions from clearly labelled house-rule conditions.

### 2.7 Enemy and companion combat AI

- [ ] Melee, ranged, caster, support, defensive, and specialist archetypes.
- [ ] Threat and target evaluation.
- [ ] Ability selection.
- [ ] Resource conservation.
- [ ] Group tactics.
- [ ] Retreat, surrender, and morale.
- [ ] Environmental awareness.
- [ ] Boss-specific behavior and phases.
- [ ] Difficulty changes decision quality and encounter pressure, not hidden dice odds.
- [ ] Companion tactics and player-issued commands.

### 2.8 Combat interface

- [ ] Initiative tracker.
- [ ] Active combatant and turn indicator.
- [ ] HP, AC, conditions, and resources.
- [ ] Action, bonus action, reaction, and movement availability.
- [ ] Target selection.
- [ ] Weapon and spell selection.
- [ ] Combat log.
- [ ] Dice and damage breakdowns.
- [ ] Enemy intent/telegraphing when appropriate.
- [ ] Clear end-turn control.
- [ ] Responsive mobile layout.
- [ ] No stale controls after turn or encounter changes.

### 2.9 Difficulty and fairness

- [ ] Document difficulty modes.
- [ ] Difficulty affects AI sophistication, encounter composition, and pressure.
- [ ] Do not secretly alter random outcomes to force wins or losses.
- [ ] Keep rules consistent across all locations.
- [ ] Record enough diagnostic data to reproduce combat defects.
- [ ] Balance encounter budgets and resource attrition.

**Exit gate:** A multi-character encounter with several enemies, spells, conditions, reactions, movement, items, and environmental effects resolves correctly from start to finish.

---

## Pillar 3 — Character creation, progression, and builds

**Priority: P0**

**Objective:** Make character identity mechanically meaningful and ensure the character sheet accurately reflects gameplay.

### 3.1 Character creation

- [ ] Class and supported subclass selection.
- [ ] Ancestry/race options appropriate to the rules baseline.
- [ ] Background.
- [ ] Ability score allocation.
- [ ] Skills and proficiencies.
- [ ] Saving throw proficiencies.
- [ ] Starting equipment.
- [ ] Spell selection.
- [ ] Appearance and portrait.
- [ ] Personality traits, ideals, bonds, and flaws.
- [ ] Character history.
- [ ] Creation validation and summary.
- [ ] Clear explanation of mechanical consequences.

### 3.2 Class and subclass systems

- [ ] Full supported level progression.
- [ ] Class features.
- [ ] Subclass features.
- [ ] Resource pools.
- [ ] Recovery rules.
- [ ] Class-specific combat actions.
- [ ] Class-specific exploration and dialogue interactions where justified.
- [ ] Feature prerequisites and timing.
- [ ] Automated progression tests.

### 3.3 Level progression

- [ ] XP awards and thresholds.
- [ ] Level-up flow.
- [ ] Hit point progression.
- [ ] Proficiency progression.
- [ ] Ability score improvements.
- [ ] Feats.
- [ ] Class/subclass features.
- [ ] Spell progression.
- [ ] Companion progression.
- [ ] Level-up history and summary.
- [ ] Level cap and expansion policy.

### 3.4 Character sheet and build management

- [ ] Ability scores and modifiers.
- [ ] Proficiency bonus.
- [ ] Saving throws and skills.
- [ ] AC, initiative, speed, HP, hit dice, and death saves.
- [ ] Attacks and damage.
- [ ] Spellcasting and spell resources.
- [ ] Equipment and inventory.
- [ ] Class features and feats.
- [ ] Conditions and temporary effects.
- [ ] Currency and encumbrance.
- [ ] Equipment comparison.
- [ ] Optional build presets and planning.
- [ ] Explain why a statistic has its current value.

**Exit gate:** Every selectable character option has a valid mechanical implementation, and displayed statistics are derived from authoritative state.

---

## Pillar 4 — Living world simulation

**Priority: P0**

**Objective:** Make the world evolve independently and coherently.

### 4.1 Calendar and time

- [ ] Persistent date, time, day, season, and year.
- [ ] Defined time costs for actions.
- [ ] Combat duration.
- [ ] Dialogue duration where appropriate.
- [ ] Travel duration.
- [ ] Rest and sleep.
- [ ] Crafting and other long activities.
- [ ] Quest deadlines.
- [ ] Scheduled world events.
- [ ] Sunrise, sunset, and daylight.
- [ ] Seasonal effects.
- [ ] Calendar interface.
- [ ] Consistent time advancement and event ordering.

### 4.2 NPC schedules and behavior

- [ ] Daily routines.
- [ ] Work, sleep, meals, social activity, and travel.
- [ ] Faction duties.
- [ ] Location availability.
- [ ] Weather and danger responses.
- [ ] Special event schedules.
- [ ] Emergency behavior.
- [ ] Schedule changes from world events.
- [ ] NPC memory of player interactions.
- [ ] NPC memory of important world events.
- [ ] NPC-to-NPC relationships and goals.
- [ ] Believable behavior when the player is absent.

### 4.3 Factions

- [ ] Goals and priorities.
- [ ] Leadership and internal structure.
- [ ] Resources and capabilities.
- [ ] Territory and influence.
- [ ] Alliances and rivalries.
- [ ] Internal disputes.
- [ ] Recruitment and operations.
- [ ] Political and military activity.
- [ ] Faction missions and rewards.
- [ ] Player standing and membership.
- [ ] Leadership changes and territorial outcomes.
- [ ] Faction reactions to player choices.

### 4.4 Regional simulation

- [ ] Prosperity and security.
- [ ] Food and trade availability.
- [ ] Political stability and morale.
- [ ] Population and infrastructure.
- [ ] Environmental condition.
- [ ] Regional threats.
- [ ] Recovery and deterioration.
- [ ] Permanent changes caused by the player.
- [ ] Regional events and their downstream effects.

### 4.5 World events and rumours

- [ ] Scheduled and emergent events.
- [ ] Faction conflicts.
- [ ] Trade disruptions.
- [ ] Natural and environmental events.
- [ ] Festivals and public gatherings.
- [ ] Criminal and military activity.
- [ ] Refugee and population movements.
- [ ] Rumour creation and propagation.
- [ ] Rumour reliability, distortion, and contradiction.
- [ ] Player discoveries can influence what spreads.

### 4.6 Simulation efficiency

- [ ] Simulate nearby and relevant entities in detail.
- [ ] Use summarized or scheduled updates for distant entities.
- [ ] Avoid per-frame simulation of the entire world.
- [ ] Persist checkpoints.
- [ ] Prevent duplicate event processing.
- [ ] Define catch-up behavior after long absences.
- [ ] Test large time jumps and long campaigns.

**Exit gate:** Advancing time produces consistent changes in NPCs, factions, regional state, events, and schedules, including while the player is elsewhere.

---

## Pillar 5 — Narrative, dialogue, and offline DM intelligence

**Priority: P0**

**Objective:** Make the game respond intelligently to player intent while keeping every mechanical outcome grounded in rules and state.

### 5.1 Free-text DM action resolution

- [ ] Intent classification.
- [ ] Target and object identification.
- [ ] Context and scene-mode recognition.
- [ ] Skill and ability identification.
- [ ] Rule and prerequisite validation.
- [ ] Action feasibility.
- [ ] Context-sensitive DC selection.
- [ ] Success, partial success, and failure outcomes.
- [ ] Resource and time costs.
- [ ] Consequence application through authoritative actions.
- [ ] Follow-up opportunities.
- [ ] Repeated-attempt and exploit protection.
- [ ] Dialogue, combat, exploration, and dungeon context support.
- [ ] Graceful handling of ambiguous or impossible requests.

### 5.2 DM response quality

- [ ] Context-sensitive descriptions.
- [ ] Distinct character voices.
- [ ] Personality-aware dialogue.
- [ ] Time, weather, location, and reputation awareness.
- [ ] Awareness of player injuries and conditions.
- [ ] Companion-aware narration.
- [ ] Callbacks to previous events.
- [ ] Meaningful failure descriptions.
- [ ] Avoid repetitive generic text.
- [ ] Distinguish descriptive narration from authoritative state changes.

### 5.3 Dialogue

- [ ] Multi-stage conversations.
- [ ] Dialogue trees and free-text options.
- [ ] Conversation history.
- [ ] Personality and relationship responses.
- [ ] Faction and reputation responses.
- [ ] Class, background, and ancestry interactions where appropriate.
- [ ] Persuasion, deception, intimidation, insight, negotiation, bribery, and other supported approaches.
- [ ] Gifts and threats where contextually valid.
- [ ] Interruptions and companion interjections.
- [ ] Dynamic greetings.
- [ ] Dialogue consequences and persistent flags.
- [ ] Prevent invalid options from appearing.

### 5.4 Quests and investigations

- [ ] Main, side, personal, and faction quests.
- [ ] Multi-stage quest graphs.
- [ ] Optional objectives and alternate solutions.
- [ ] Time-sensitive objectives.
- [ ] Failed, abandoned, and completed states.
- [ ] Dependencies and unlock conditions.
- [ ] Hidden objectives without leaking protected content.
- [ ] Quest journal and history.
- [ ] Clue collection and evidence reliability.
- [ ] Witness interviews.
- [ ] Contradictory evidence.
- [ ] Deduction and theory tracking.
- [ ] Multiple conclusions and consequences.

### 5.5 Narrative memory and continuity

- [ ] Major player decisions.
- [ ] NPC memories.
- [ ] Promises, debts, betrayals, crimes, and discoveries.
- [ ] Individual and public reputation.
- [ ] Faction relationships.
- [ ] Unresolved consequences.
- [ ] Later dialogue callbacks.
- [ ] Quest reactions to previous choices.
- [ ] Memory summarization that preserves authoritative facts.
- [ ] No narrative memory may override canonical game state.

### 5.6 Campaign structure

- [ ] Main campaign progression.
- [ ] Branching narrative outcomes.
- [ ] Companion-dependent variations.
- [ ] Faction-dependent variations.
- [ ] Optional story arcs.
- [ ] Multiple endings.
- [ ] Epilogues reflecting player decisions.
- [ ] Campaign completion state.
- [ ] Post-campaign play where appropriate.

### 5.7 Narrative safety and consistency

- [ ] DM cannot invent catalog items or unsupported rewards.
- [ ] DM cannot bypass checks, action economy, or prerequisites.
- [ ] DM cannot create impossible location transitions.
- [ ] DM cannot contradict established facts.
- [ ] DM cannot expose sealed content in logs or diagnostics.
- [ ] Every consequential outcome has a traceable mechanical resolution.
- [ ] Validate generated or parsed actions before applying them.

**Exit gate:** Reasonable player-authored actions can be resolved across major game modes, with consistent rules, valid consequences, and persistent continuity.

---

## Pillar 6 — Exploration, travel, dungeons, and adventure

**Priority: P1**

**Objective:** Make exploration an engaging gameplay loop involving discovery, preparation, risk, and reward.

### 6.1 World exploration

- [ ] Regions and landmarks.
- [ ] Points of interest.
- [ ] Hidden entrances and secret paths.
- [ ] Environmental storytelling.
- [ ] Discoverable resources and treasure.
- [ ] Exploration checks.
- [ ] Persistent map discoveries.
- [ ] Map annotations and journal entries.
- [ ] Dynamic encounters.
- [ ] Exploration rewards.

### 6.2 Travel

- [ ] Route selection and route risk.
- [ ] Travel time and distance.
- [ ] Terrain and weather effects.
- [ ] Travel pace.
- [ ] Navigation checks and getting lost.
- [ ] Random and authored encounters.
- [ ] Roadside discoveries.
- [ ] Campsites and rest.
- [ ] Fatigue and supply use.
- [ ] Companion reactions.
- [ ] Caravan/escort options where appropriate.
- [ ] Fast travel with clear prerequisites and consequences.

### 6.3 Dungeon generation and authored content

- [ ] Procedural layouts.
- [ ] Handcrafted dungeons.
- [ ] Hybrid authored/procedural spaces.
- [ ] Room archetypes and environmental themes.
- [ ] Multiple depths and dungeon sizes.
- [ ] Secret rooms and shortcuts.
- [ ] Encounters, treasure, safe rooms, and boss chambers.
- [ ] Persistent cleared/altered state.
- [ ] Dungeon completion records.
- [ ] Generation validation: connectivity, reachability, fairness, and no softlocks.

### 6.4 Dungeon gameplay

- [ ] Light and darkness.
- [ ] Noise and patrols.
- [ ] Stealth.
- [ ] Traps and detection.
- [ ] Lockpicking and tools.
- [ ] Search and investigation.
- [ ] Environmental hazards.
- [ ] Supply depletion.
- [ ] Encumbrance.
- [ ] Retreat and extraction.
- [ ] Risk/reward decisions.
- [ ] Dungeon-specific conditions.

### 6.5 Puzzles and bosses

- [ ] Environmental, logic, mechanical, and magical puzzles.
- [ ] Riddles and multi-room puzzles.
- [ ] Skill-based alternate solutions.
- [ ] Companion-assisted solutions.
- [ ] Clue integration and multiple valid solutions.
- [ ] Failed-attempt consequences.
- [ ] Boss-specific mechanics and phases.
- [ ] Telegraphing and environmental interactions.
- [ ] Unique rewards and persistent outcomes.

**Exit gate:** Multi-stage adventures require preparation and meaningful decisions; generated content is valid, varied, and cannot trap the player in unwinnable states.

---

## Pillar 7 — Companions, party, and relationships

**Priority: P1**

**Objective:** Make companions full characters and meaningful gameplay participants.

### 7.1 Companion identity

- [ ] Personality and voice.
- [ ] Background and history.
- [ ] Goals and values.
- [ ] Likes, dislikes, strengths, and weaknesses.
- [ ] Faction preferences.
- [ ] Combat role and abilities.
- [ ] Dialogue and personal progression.
- [ ] Individual inventory and equipment.

### 7.2 Relationships

- [ ] Trust and approval/disapproval.
- [ ] Friendship and rivalry.
- [ ] Romance only where appropriate to the intended narrative.
- [ ] Personal boundaries.
- [ ] Relationship milestones and deterioration.
- [ ] Betrayal, departure, reconciliation, and return.
- [ ] Personal quests.
- [ ] Relationship-specific dialogue.
- [ ] Persistent relationship history.

### 7.3 Party management and combat

- [ ] Recruitment and dismissal.
- [ ] Active party selection and capacity.
- [ ] Equipment and inventory management.
- [ ] Companion stats and leveling.
- [ ] Spell and resource management.
- [ ] Initiative and independent turns.
- [ ] Companion AI and player commands.
- [ ] Tactical priorities.
- [ ] Healing, support, and resource conservation.
- [ ] Downed/death rules consistent with the campaign.
- [ ] Party formation and role synergy.

### 7.4 World behavior and storytelling

- [ ] Companion schedules and travel behavior.
- [ ] Camp conversations.
- [ ] Event and faction reactions.
- [ ] Reactions to player decisions.
- [ ] Reactions to other companions.
- [ ] Companion requests and personal objectives.
- [ ] Group banter and disagreements.
- [ ] Shared history and companion-specific outcomes.

**Exit gate:** Companions have independent mechanics, persistent relationships, and meaningful influence on gameplay and story.

---

## Pillar 8 — Economy, inventory, crafting, and survival

**Priority: P1**

**Objective:** Make resources persistent and meaningful without turning routine play into excessive bookkeeping.

### 8.1 Inventory and items

- [ ] Unified item catalog and schema.
- [ ] Categories, descriptions, rarity, weight, and value.
- [ ] Stackable items and consumables.
- [ ] Quest items, equipment, and materials.
- [ ] Containers and storage.
- [ ] Sorting, filtering, and search.
- [ ] Item comparison and transfer.
- [ ] Item splitting and use.
- [ ] Item history where useful.
- [ ] Validate item ownership and quantity.

### 8.2 Encumbrance

- [ ] Carry capacity.
- [ ] Encumbrance thresholds and penalties.
- [ ] Container and equipment weight.
- [ ] Party carrying capacity.
- [ ] Stashes, storage, and banks.
- [ ] Consistent calculations across UI and rules.

### 8.3 Currency and trade

- [ ] Persistent currency.
- [ ] Merchant inventories.
- [ ] Buy/sell pricing.
- [ ] Supply and demand.
- [ ] Regional price differences.
- [ ] Merchant restocking.
- [ ] Bartering.
- [ ] Faction discounts.
- [ ] Black markets and stolen goods where supported.
- [ ] Trade routes and scarcity.
- [ ] Merchant relationships.
- [ ] Economic consequences of major events.

### 8.4 Food, water, and survival

- [ ] Persistent food and water.
- [ ] Party-based consumption.
- [ ] Spoilage and quality where useful.
- [ ] Foraging, hunting, and gathering.
- [ ] Cooking and preparation.
- [ ] Food effects.
- [ ] Dehydration/starvation consequences calibrated to avoid tedious micromanagement.
- [ ] Weather exposure and protection.
- [ ] Travel fatigue.
- [ ] Campsite setup and supplies.

### 8.5 Rest and recovery

- [ ] Short and long rests.
- [ ] Safe/unsafe resting.
- [ ] Sleep duration.
- [ ] Interrupted rests.
- [ ] Resource recovery.
- [ ] Exhaustion.
- [ ] Camp activities and companion interactions.
- [ ] Time and world-event integration.

### 8.6 Crafting and equipment progression

- [ ] Recipes and discovery.
- [ ] Material requirements.
- [ ] Crafting duration and stations.
- [ ] Upgrades and repairs.
- [ ] Durability only if it creates meaningful decisions.
- [ ] Enchanting and item effects.
- [ ] Unique crafting.
- [ ] Salvaging and gathering.
- [ ] Crafting mastery.
- [ ] Material and currency consumption verified atomically.

**Exit gate:** Currency, items, food, water, materials, weight, and equipment persist correctly and are integrated with time, travel, party, combat, and saves.

---

## Pillar 9 — Visual presentation and art direction

**Priority: P1**

**Objective:** Establish a distinctive, consistent premium visual identity. AAA quality does not require 3D graphics; it requires intentional art direction and execution.

### 9.1 Art direction

- [ ] Written visual style guide.
- [ ] Pixel resolution and scaling standards.
- [ ] Palette and lighting rules.
- [ ] Character proportions and portrait style.
- [ ] Environmental detail standards.
- [ ] UI iconography and typography standards.
- [ ] Distinct regional/environmental identities.
- [ ] Asset naming, licensing, and provenance standards.

### 9.2 Character and creature art

- [ ] Player portraits.
- [ ] Companion portraits.
- [ ] NPC portraits.
- [ ] Enemy and boss portraits.
- [ ] Expression variants.
- [ ] Emotional states.
- [ ] Equipment variations where supported.
- [ ] Consistent sprite/portrait scale.

### 9.3 Environment art

- [ ] Settlements and streets.
- [ ] Interiors, taverns, shops, and camps.
- [ ] Roads and wilderness.
- [ ] Forests, mountains, swamps, caves, and ruins.
- [ ] Dungeons and boss arenas.
- [ ] Unique landmarks.
- [ ] Environmental storytelling assets.
- [ ] Weather and time-of-day variants.

### 9.4 Animation and visual effects

- [ ] Idle, walking, and running.
- [ ] Combat attacks and reactions.
- [ ] Spellcasting and ability effects.
- [ ] Enemy movement and death.
- [ ] Fire, water, weather, and ambient motion.
- [ ] Doors, mechanisms, and interactive props.
- [ ] Lighting and shadows.
- [ ] Damage, healing, discovery, and quest effects.
- [ ] Boss phase transitions.
- [ ] Reduced-motion support.

### 9.5 Maps and spatial presentation

- [ ] World, regional, settlement, interior, dungeon, and tactical maps.
- [ ] Fog of war.
- [ ] Discovered locations and points of interest.
- [ ] Quest markers and party position.
- [ ] Enemy positions where relevant.
- [ ] Routes and map legends.
- [ ] Zoom and touch navigation.
- [ ] Responsive layout and legibility.

**Exit gate:** Art, maps, effects, portraits, and interface share one visual language and remain clear on small screens.

---

## Pillar 10 — Audio and atmosphere

**Priority: P1**

**Objective:** Use music and sound to reinforce place, tension, emotion, and action.

### 10.1 Music

- [ ] Main menu theme.
- [ ] Exploration, settlement, wilderness, and dungeon themes.
- [ ] Combat and boss themes.
- [ ] Narrative/emotional themes.
- [ ] Faction or character motifs where valuable.
- [ ] Dynamic transitions and intensity.
- [ ] Smooth fades and no abrupt looping artifacts.

### 10.2 Sound effects

- [ ] UI interactions.
- [ ] Dice.
- [ ] Weapons and impacts.
- [ ] Spells and abilities.
- [ ] Movement and doors.
- [ ] Inventory, equipment, crafting, and trade.
- [ ] Discoveries and quest events.
- [ ] Notifications.

### 10.3 Environmental sound

- [ ] Wind, rain, thunder, and water.
- [ ] Wildlife.
- [ ] Settlements, crowds, and taverns.
- [ ] Fire and machinery.
- [ ] Dungeon ambience.
- [ ] Combat environment.
- [ ] Interior-specific ambience.

### 10.4 Audio controls

- [ ] Master, music, effects, and ambience volumes.
- [ ] Mute controls.
- [ ] Persistent preferences.
- [ ] Fade transitions.
- [ ] Reduced-audio mode.
- [ ] Respect browser autoplay restrictions and user gesture requirements.
- [ ] Graceful behavior when audio assets are unavailable.

**Exit gate:** Audio is consistent, controllable, performant, and does not interfere with offline play or mobile browser behavior.

---

## Pillar 11 — User experience, interface, and accessibility

**Priority: P0**

**Objective:** Make every system understandable and usable on iPhone, tablet, and desktop.

### 11.1 Core HUD

- [ ] Canonical location and sublocation.
- [ ] Date, time, and weather.
- [ ] Health and relevant character resources.
- [ ] Currency and party status.
- [ ] Current conditions.
- [ ] Contextual notifications.
- [ ] Clear scene transitions.
- [ ] No contradictory information across panels.

### 11.2 Navigation

- [ ] Explore.
- [ ] Character.
- [ ] Inventory.
- [ ] Journal.
- [ ] Map.
- [ ] Party.
- [ ] Codex.
- [ ] Settings.
- [ ] Save management.
- [ ] Context-aware navigation.
- [ ] Clear active state and back-navigation behavior.

### 11.3 Contextual actions

- [ ] Show only currently valid actions by default.
- [ ] Explain unavailable actions when useful.
- [ ] Avoid duplicate controls.
- [ ] Separate combat, dialogue, and exploration controls.
- [ ] Invalidate stale controls after transitions.
- [ ] Preserve context when opening secondary panels.
- [ ] Ensure all controls invoke authoritative game actions.

### 11.4 Dialogue and DM interface

- [ ] Speaker name and portrait.
- [ ] Readable dialogue text.
- [ ] Typewriter effect with skip.
- [ ] Conversation history.
- [ ] Clear response choices.
- [ ] Free-text input.
- [ ] Companion interjections.
- [ ] Clear consequences and skill-check feedback.
- [ ] Mobile-friendly keyboard behavior.

### 11.5 Character and inventory UX

- [ ] Readable character sheet.
- [ ] Clear statistic breakdowns.
- [ ] Equipment comparison.
- [ ] Inventory sorting and search.
- [ ] Item details and use confirmation.
- [ ] Carry-weight and resource display.
- [ ] No hidden or ambiguous state changes.

### 11.6 Accessibility

- [ ] Adjustable text size.
- [ ] High contrast.
- [ ] Colour-independent status indicators.
- [ ] Reduced motion.
- [ ] Keyboard navigation.
- [ ] Screen-reader labels.
- [ ] Visible focus indicators.
- [ ] Adequate touch targets.
- [ ] Clear dice-roll explanations.
- [ ] Avoid conveying critical information by colour alone.

### 11.7 Device support

- [ ] iPhone portrait.
- [ ] iPhone landscape where appropriate.
- [ ] iPad.
- [ ] Desktop.
- [ ] Safe-area handling.
- [ ] Responsive maps and combat panels.
- [ ] No horizontal overflow.
- [ ] No clipped text or controls.
- [ ] No disruptive layout shifts.
- [ ] Test actual touch interaction, not only viewport emulation.

**Exit gate:** Every major game mode is usable on iPhone and desktop, with consistent rules and clear navigation.

---

## Pillar 12 — QA, balance, performance, and release engineering

**Priority: P0**

**Objective:** Establish evidence-based release quality and protect the game from regressions.

### 12.1 Automated tests

- [ ] Unit tests for every rules subsystem.
- [ ] Integration tests across subsystems.
- [ ] Combat and spell simulations.
- [ ] Conditions and action-economy tests.
- [ ] Character progression tests.
- [ ] Save/load and migration tests.
- [ ] Inventory and economy consistency tests.
- [ ] Time and NPC schedule tests.
- [ ] Faction and world-event tests.
- [ ] Quest and narrative consequence tests.
- [ ] Dungeon generation and reachability tests.
- [ ] Companion tests.
- [ ] Offline and service-worker tests.
- [ ] Location invariant tests.
- [ ] Long-duration campaign simulations.

### 12.2 End-to-end scenarios

- [ ] Create a character and begin a campaign.
- [ ] Complete dialogue and free-text actions.
- [ ] Initiate combat from different scene types.
- [ ] Complete multi-actor combat.
- [ ] Enter and exit interiors/dungeons.
- [ ] Complete a dungeon and verify persistence.
- [ ] Recruit and manage companions.
- [ ] Advance time across multiple days.
- [ ] Verify NPC schedules and world changes.
- [ ] Travel while consuming resources.
- [ ] Rest and recover.
- [ ] Craft and trade.
- [ ] Complete quests with different outcomes.
- [ ] Save, reload, and continue.
- [ ] Simulate a long campaign with a large journal and inventory.

### 12.3 Balance

- [ ] XP and progression curve.
- [ ] Class and subclass balance.
- [ ] Spell and weapon balance.
- [ ] Encounter budgets and enemy difficulty.
- [ ] Companion effectiveness.
- [ ] Loot and reward pacing.
- [ ] Resource availability.
- [ ] Economy and crafting costs.
- [ ] Difficulty presets.
- [ ] Avoid grind and mandatory repetitive chores.

### 12.4 Performance and reliability

- [ ] Startup and load performance.
- [ ] Memory usage.
- [ ] Save size and serialization time.
- [ ] Rendering and animation performance.
- [ ] Large inventory and journal performance.
- [ ] Long-session stability.
- [ ] Offline startup and asset caching.
- [ ] Browser compatibility.
- [ ] Error recovery and diagnostics.
- [ ] Graceful storage and asset failure handling.

### 12.5 Release engineering

- [ ] Versioned releases and changelog.
- [ ] CI regression gates.
- [ ] Content validation and spoiler-safe output.
- [ ] Asset integrity checks.
- [ ] Save migration verification.
- [ ] Release candidate checklist.
- [ ] Rollback procedure.
- [ ] Manual mobile acceptance test.
- [ ] Final full-campaign smoke test.

**Exit gate:** A release is blocked by critical test failures, content-validation failures, save corruption, or major mobile/desktop regressions.

---

# 6. Additional differentiating systems

These systems can distinguish The Hollow Crown after the foundational pillars are reliable. They should not displace P0 work.

## 6.1 Reactive social world

- [ ] NPCs form relationships independently of the player.
- [ ] NPCs pursue goals and change occupations where appropriate.
- [ ] NPCs can become injured, imprisoned, wealthy, or displaced.
- [ ] NPCs remember important events.
- [ ] NPCs spread, distort, or challenge rumours.
- [ ] NPCs react to danger and regional developments.
- [ ] NPC decisions create events the player may discover later.

## 6.2 Crime and law

- [ ] Crime categories and witnesses.
- [ ] Evidence and investigation.
- [ ] Guard response and pursuit.
- [ ] Bounties and wanted status.
- [ ] Stolen-goods identification.
- [ ] Arrest, jail, and escape where supported.
- [ ] Bribery and corruption.
- [ ] Regional legal differences.
- [ ] Persistent reputation consequences.

## 6.3 Reputation and social standing

- [ ] Local, regional, faction, and individual reputation.
- [ ] Public recognition and rumours.
- [ ] Titles, honours, and infamy.
- [ ] Reputation-based opportunities and restrictions.
- [ ] Reputation changes over time.
- [ ] NPC-specific relationship values remain distinct from public reputation.

## 6.4 Expanded adventure

- [ ] Expeditions and multi-day journeys.
- [ ] Treasure hunting and archaeology.
- [ ] Ancient languages and magical research.
- [ ] Monster tracking and harvesting.
- [ ] Hidden settlements and organizations.
- [ ] Political intrigue and siege events.
- [ ] Naval or underwater exploration if supported by the setting.
- [ ] Mounts and riding.
- [ ] Player-owned property, camps, businesses, or settlement projects where they support the core fantasy.

## 6.5 Endgame

- [ ] High-level encounters.
- [ ] Legendary equipment and crafting.
- [ ] Optional high-difficulty dungeons.
- [ ] Endgame faction developments.
- [ ] Long-term companion arcs.
- [ ] Character legacy and achievements.
- [ ] Campaign statistics and epilogues.
- [ ] Post-campaign world state.
- [ ] New Game Plus only if it preserves the value of campaign consequences.

---

# 7. Cross-system integration requirements

A feature is not complete until its relevant integrations work. Use this matrix during design and review.

| System | Must integrate with |
|---|---|
| Time | NPCs, quests, travel, combat duration, rest, crafting, economy, world events, saves |
| NPCs | Time, location, dialogue, quests, factions, rumours, relationships, world events |
| Factions | NPCs, reputation, regional state, economy, quests, world events |
| Combat | Location, party, inventory, spells, conditions, time, progression, saves |
| Character progression | Combat, inventory, spells, dialogue, exploration, companions |
| Dialogue/DM | Rules, location, NPC memory, quests, reputation, inventory, time |
| Quests | Narrative memory, NPCs, factions, locations, world events, rewards, saves |
| Dungeons | Location, combat, inventory, survival, time, maps, persistent world state |
| Companions | Combat, party, dialogue, relationships, travel, inventory, quests, saves |
| Economy | Time, regional state, factions, merchants, inventory, crafting, world events |
| Survival | Party, time, travel, inventory, rest, weather, saves |
| Presentation | Canonical state and actions; never independent gameplay state |
| Saves | Every persistent system and all schema migrations |

### Example: multi-day travel integration test

A player leaves a settlement and returns several days later. The expected behavior:

1. World time advances by the correct duration.
2. NPC schedules and availability update.
3. Faction activity and regional events progress.
4. Rumours may spread.
5. Merchants and supply may change.
6. Food and water consumption is applied to the party.
7. Companions react to the journey.
8. Quest deadlines and timed objectives update.
9. Journal/history records important events.
10. Saving and reloading preserves the resulting state.

This must be coordinated by the world/action pipeline, not by manually invoking unrelated UI features.

---

# 8. Recommended implementation sequence

The phases are dependency-oriented. Parallel work is permitted only when module boundaries and interfaces are stable.

## Phase 0 — Foundation and state integrity

**Priority: P0**

- [ ] Canonical state and action architecture.
- [ ] Location hierarchy and invariants.
- [ ] Save schema, migration, and recovery.
- [ ] Module ownership and interfaces.
- [ ] State diagnostics.
- [ ] Regression baseline.
- [ ] Remove duplicate mechanics safely.

**Exit gate:** No known critical state contradictions; save/load and migration are tested; major actions use validated state transitions.

## Phase 1 — Core RPG mechanics

**Priority: P0**

- [ ] Complete combat lifecycle.
- [ ] Multi-combatant initiative and turns.
- [ ] Full supported action economy.
- [ ] Spell and condition resolution.
- [ ] Character progression.
- [ ] Equipment and item rules.
- [ ] Enemy and companion combat AI.

**Exit gate:** Complete party encounters work correctly across supported classes, spells, items, conditions, and enemy types.

## Phase 2 — Living world

**Priority: P0**

- [ ] Unified time engine.
- [ ] NPC schedules and memory.
- [ ] Regional simulation.
- [ ] Faction behavior.
- [ ] Economy simulation.
- [ ] World events and rumours.
- [ ] Persistent consequences.

**Exit gate:** Time advances all relevant systems coherently, including while the player is away.

## Phase 3 — Exploration and survival

**Priority: P1**

- [ ] World exploration.
- [ ] Travel.
- [ ] Dungeon generation and authored content.
- [ ] Puzzles, traps, and bosses.
- [ ] Inventory and survival integration.
- [ ] Crafting and equipment progression.

**Exit gate:** A multi-day adventure requires preparation, risk management, and meaningful choices.

## Phase 4 — Narrative intelligence

**Priority: P0**

- [ ] Free-text DM action pipeline.
- [ ] Dialogue improvements.
- [ ] Narrative memory.
- [ ] Branching quests.
- [ ] Investigation.
- [ ] Alternative outcomes.
- [ ] Campaign endings.

**Exit gate:** Reasonable free-text actions produce valid and persistent outcomes without bypassing rules or protected-content controls.

## Phase 5 — Party depth

**Priority: P1**

- [ ] Party management.
- [ ] Companion AI and progression.
- [ ] Relationships.
- [ ] Personal arcs.
- [ ] Group dynamics.
- [ ] Companion-specific outcomes.

**Exit gate:** Party composition changes both tactical gameplay and narrative experience.

## Phase 6 — Premium presentation

**Priority: P1**

- [ ] Visual style guide and asset pipeline.
- [ ] Character and environment art.
- [ ] Maps and animation.
- [ ] Visual effects.
- [ ] Music and sound.
- [ ] Cohesive interface overhaul.

**Exit gate:** All major modes share a consistent visual/audio identity and work on target devices.

## Phase 7 — Production readiness

**Priority: P0**

- [ ] Full regression and integration suite.
- [ ] Balance and pacing.
- [ ] Accessibility.
- [ ] Performance.
- [ ] Offline reliability.
- [ ] Save recovery.
- [ ] Mobile and desktop acceptance.
- [ ] Content validation.
- [ ] Release candidate and rollback.

**Exit gate:** A long campaign can be played without critical state, persistence, rules, or usability defects.

---

# 9. First twenty implementation epics

Create GitHub issues or project milestones from these epics. Each epic should be decomposed into smaller PRs with explicit acceptance criteria.

| Order | Epic | Priority |
|---:|---|---|
| 1 | Canonical state and action architecture | P0 |
| 2 | Location and scene-state invariants | P0 |
| 3 | Save system, migration, and recovery | P0 |
| 4 | Complete combat lifecycle | P0 |
| 5 | Multi-character initiative and party turns | P0 |
| 6 | Spell and condition resolution | P0 |
| 7 | Character progression and class mechanics | P0 |
| 8 | Unified world-time engine | P0 |
| 9 | Persistent NPC simulation | P0 |
| 10 | Faction and regional simulation | P1 |
| 11 | Unified inventory and survival | P1 |
| 12 | Economy and crafting integration | P1 |
| 13 | Dungeon and exploration expansion | P1 |
| 14 | Free-text DM rules integration | P0 |
| 15 | Narrative memory and consequences | P0 |
| 16 | Companion AI and party systems | P1 |
| 17 | Quest and investigation expansion | P1 |
| 18 | Visual art and animation overhaul | P1 |
| 19 | Audio and atmosphere overhaul | P1 |
| 20 | Full-game QA and release certification | P0 |

Priorities do not imply that all P0 epics must be completed in numerical order. Follow actual dependencies and avoid parallel changes to the same state owner.

---

# 10. Definition of done for every feature

Every new feature or material refactor must satisfy all applicable criteria.

1. **Ownership:** One clearly identified module owns the mechanic.
2. **Schema:** State shape and lifecycle are documented.
3. **Interface:** Callers use documented functions/events.
4. **Rules:** Preconditions, success, failure, and costs are explicit.
5. **Persistence:** Save/load and migration behavior are defined.
6. **Testing:** Unit tests cover normal, invalid, boundary, and failure cases.
7. **Integration:** Relevant dependent systems are tested.
8. **UI:** Presentation derives from canonical state and exposes valid actions.
9. **Offline:** Core behavior works without a network connection.
10. **Performance:** Mobile performance and storage costs are considered.
11. **Security/content:** No protected narrative content is exposed.
12. **Documentation:** Relevant architecture and contributor documents are updated.

A feature must not be marked complete merely because its interface renders or its primary happy-path test passes.

---

# 11. Mandatory standards for AI coding agents and contributors

Any LLM or developer working on this repository must follow these instructions.

## Before making changes

- Read this roadmap, \`ARCHITECTURE.md\`, and \`CONTRIBUTING_LLMS.md\`.
- Inspect the current branch and current implementation.
- Identify the authoritative state owner for the affected mechanic.
- Search for existing implementations before creating new ones.
- Identify dependent systems and relevant tests.
- State the intended scope and acceptance criteria.
- Do not assume a previous conversation's description matches current code.

## While implementing

- Make the smallest coherent change.
- Preserve existing behavior unless the task explicitly changes it.
- Do not introduce a second source of truth.
- Do not implement gameplay rules only in the UI.
- Do not let narrative/free-text handling bypass rules.
- Do not silently default invalid state to zero, empty, or success.
- Do not weaken tests to make a change pass.
- Do not delete tests or diagnostics without a documented reason.
- Do not expose protected narrative content in tool output, logs, or documentation.
- Keep mobile performance and offline operation in scope.

## Before committing or opening a PR

- Run the relevant targeted tests.
- Run the repository's full required validation commands.
- Run browser tests for UI or interaction changes.
- Test persistence and reload for stateful features.
- Inspect the diff for unrelated changes.
- Update documentation when interfaces or architecture change.
- Report exact commands and actual results.
- Distinguish tests that passed from tests that were not run.
- Do not claim a merge or deployment succeeded without verifying it.

## Pull request expectations

Every PR should include:

- Problem and intended result.
- Files/modules changed.
- State ownership and interfaces affected.
- Behavior changes.
- Tests run and results.
- Save compatibility implications.
- Offline/mobile implications.
- Known limitations.
- Confirmation that protected content was not exposed.

---

# 12. GitHub issue template for roadmap work

Use this structure when converting an item into an implementation issue.

## Epic / feature

**Pillar:**  
**Priority:** P0 / P1 / P2 / P3  
**Dependencies:**  
**Current implementation:**  
**Target behavior:**

### Scope
- In scope:
- Out of scope:

### State and architecture
- Authoritative owner:
- State changes:
- Events/interfaces:
- Persistence/migration:

### Acceptance criteria
- [ ] Normal behavior works.
- [ ] Invalid actions are rejected safely.
- [ ] Failure and boundary cases are covered.
- [ ] Relevant dependent systems work.
- [ ] Save/load behavior is verified.
- [ ] Mobile and offline behavior is verified where relevant.
- [ ] Documentation is updated.

### Validation
- Commands:
- Automated test results:
- Manual test results:
- Known limitations:

---

# 13. What not to prioritize

Avoid feature sprawl and expensive work that does not improve the core experience.

- Do not add hundreds of shallow NPCs when fewer persistent characters would create more depth.
- Do not add hundreds of generic quests when authored consequences would be more memorable.
- Do not make every dungeon procedural; use handcrafted and hybrid spaces.
- Do not make survival a repetitive chore.
- Do not add multiplayer before the single-player architecture is stable and there is a clear product case.
- Do not build a 3D engine merely to appear premium; strong pixel art can support a distinctive identity.
- Do not add unconstrained AI-generated narrative that can contradict rules or canon.
- Do not add more independent state systems when integration is the greater need.
- Do not rewrite the entire application in one operation.
- Do not make every trivial action require a skill check. Use checks where uncertainty and consequences are meaningful.

---

# 14. AAA readiness checklist

Use this as a product acceptance framework. It is not a statement of current completion.

## Technical reliability
- [ ] No critical state contradictions.
- [ ] Long-term saves remain reliable.
- [ ] Major systems have automated tests.
- [ ] Offline functionality works consistently.
- [ ] Mobile performance remains acceptable.

## Gameplay
- [ ] Supported combat rules are complete and consistent.
- [ ] Character builds create meaningful differences.
- [ ] Major challenges allow multiple approaches.
- [ ] Enemies use differentiated tactics.
- [ ] Exploration and survival create meaningful decisions.

## World
- [ ] NPCs have persistent schedules and memories.
- [ ] Factions act independently.
- [ ] Regional economies and conditions evolve.
- [ ] Time creates consequences.
- [ ] Player decisions permanently change the world.

## Narrative
- [ ] Dialogue reflects history and relationships.
- [ ] Free-text actions resolve consistently.
- [ ] Quests support alternative outcomes.
- [ ] Major decisions have lasting consequences.
- [ ] Campaign endings reflect player decisions.

## Party
- [ ] Companions have complete gameplay roles.
- [ ] Companions participate meaningfully in combat.
- [ ] Relationships evolve over time.
- [ ] Companions react to the world.
- [ ] Personal stories have meaningful outcomes.

## Presentation
- [ ] Consistent art direction.
- [ ] High-quality environments and portraits.
- [ ] Purposeful animation and effects.
- [ ] Dynamic music and sound.
- [ ] Cohesive mobile and desktop interfaces.

---

# 15. Final strategic direction

The Hollow Crown should be developed toward one continuous experience:

> A persistent, single-player fantasy RPG in which the player can attempt almost anything reasonable, the game adjudicates those actions consistently, the world continues evolving around them, and the consequences of their decisions become part of the history of the campaign.

The three highest-level priorities are:

1. **Mechanical trustworthiness:** combat, progression, location, time, inventory, and saving must be correct.
2. **World persistence:** NPCs, factions, economies, events, and relationships must evolve together.
3. **Immersion through integration:** combat, dialogue, exploration, survival, companions, art, and sound must feel like parts of the same game.

Use this roadmap to decide what to build next, but always verify the current code and dependencies before implementation. The objective is not to maximize the number of completed checkboxes. It is to create a cohesive, reliable, memorable RPG.
