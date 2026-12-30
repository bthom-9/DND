/* THE HOLLOW CROWN — PHASE 6 PROGRESSION & BUILD DEPTH (LEVELS 1–12)
 * Attaches to HC:
 *   HC.progression     — Levels 1–12 XP curve, proficiency (+2/+3/+4), non-combat XP & level-up queue
 *   HC.feats           — 8 feats + ASI (+2 or +1/+1) at levels 4, 8, and 12 with real mechanical effects
 *   HC.abilities       — Active class milestone abilities (Lv 3, 6, 10) with short/long rest uses
 *   HC.spells          — Spell slot progression tiers 1–5 (full/half/pact casters) & preparation
 *   HC.crafting        — Crafting mastery tiers (Apprentice/Journeyman/Master) & masterwork bonuses
 *   HC.companionGrowth — Companion level scaling & loyalty-gated signature upgrades
 *
 * Works in both browser (augments window.HC + adds Level-Up UI to Hero tab) and Node.js.
 */
(function (root, factory) {
  const attach = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = attach;
  }
  if (typeof window !== "undefined" && window.HC) {
    attach(window.HC);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_LEVEL = 12;
  // Total XP required to reach index+1 (Lv 1 = 0, Lv 2 = 300 ... Lv 12 = 100000)
  const XP_TABLE = Object.freeze([0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000]);
  const ASI_LEVELS = Object.freeze([4, 8, 12]);
  const ABILITY_NAMES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

  const HIT_DICE = {
    Barbarian: 12, Fighter: 10, Paladin: 10, Ranger: 10,
    Bard: 8, Cleric: 8, Druid: 8, Monk: 8, Rogue: 8, Warlock: 8,
    Sorcerer: 6, Wizard: 6
  };

  const FEATS = {
    tough:          { id: "tough", name: "Tough", desc: "+2 max HP per level (applied immediately and retroactively)." },
    keen_mind:      { id: "keen_mind", name: "Keen Mind", desc: "+2 to Investigation & History checks and +15% clue XP." },
    silver_tongue:  { id: "silver_tongue", name: "Silver Tongue", desc: "+2 to Persuasion & Deception and 10% better merchant prices." },
    skirmisher:     { id: "skirmisher", name: "Skirmisher", desc: "+1 AC in light/no armour and easier retreat from combat." },
    field_medic:    { id: "field_medic", name: "Field Medic", desc: "Short rests heal +4 HP and potions restore +50% more." },
    master_crafter: { id: "master_crafter", name: "Master Crafter", desc: "Crafting takes 25% less time and yields +1 mastery XP." },
    arcane_initiate:{ id: "arcane_initiate", name: "Arcane Initiate", desc: "+1 bonus 1st-level spell slot and +1 spell attack/DC." },
    road_warden:    { id: "road_warden", name: "Road Warden", desc: "+25 lb carry capacity and -1 travel encounter risk." }
  };

  // Milestone class abilities unlocked at Lv 3, 6, 10
  const CLASS_ABILITIES = {
    Barbarian: [
      { level: 3, id: "reckless_strike", name: "Reckless Strike", rest: "short", maxUses: 2, desc: "Gain advantage on your next melee strike." },
      { level: 6, id: "iron_vitality", name: "Iron Vitality", rest: "long", maxUses: 1, desc: "Clear poisoned/frightened and gain temp HP." },
      { level: 10, id: "titan_presence", name: "Titan Presence", rest: "long", maxUses: 1, desc: "Attempt to frighten all nearby foes." }
    ],
    Bard: [
      { level: 3, id: "cutting_words", name: "Cutting Words", rest: "short", maxUses: 2, desc: "Reduce an enemy attack roll or DC." },
      { level: 6, id: "countercharm", name: "Countercharm", rest: "short", maxUses: 1, desc: "Shield party from frightened conditions." },
      { level: 10, id: "grand_inspiration", name: "Grand Inspiration", rest: "long", maxUses: 2, desc: "Restore morale and boost any check by +4." }
    ],
    Cleric: [
      { level: 3, id: "channel_divinity", name: "Channel Divinity", rest: "short", maxUses: 1, desc: "Heal an ally or turn undead foes." },
      { level: 6, id: "blessed_ward", name: "Blessed Ward", rest: "short", maxUses: 2, desc: "Grant +2 AC for 2 rounds." },
      { level: 10, id: "divine_intervention", name: "Divine Intervention", rest: "long", maxUses: 1, desc: "Invoke aid in a dire crisis." }
    ],
    Druid: [
      { level: 3, id: "wild_aspect", name: "Wild Aspect", rest: "short", maxUses: 2, desc: "Adopt a hardy beast trait for 1 encounter." },
      { level: 6, id: "briar_snare", name: "Briar Snare", rest: "short", maxUses: 1, desc: "Restrain or slow hostile pursuers." },
      { level: 10, id: "storm_call", name: "Storm Call", rest: "long", maxUses: 1, desc: "Summon lightning and clear fog." }
    ],
    Fighter: [
      { level: 3, id: "action_surge", name: "Action Surge", rest: "short", maxUses: 1, desc: "Take one extra action immediately." },
      { level: 6, id: "tactical_parry", name: "Tactical Parry", rest: "short", maxUses: 2, desc: "Use your reaction to blunt a heavy blow." },
      { level: 10, id: "indomitable", name: "Indomitable", rest: "long", maxUses: 1, desc: "Reroll a failed saving throw." }
    ],
    Monk: [
      { level: 3, id: "step_of_wind", name: "Step of the Wind", rest: "short", maxUses: 2, desc: "Disengage or dash as a bonus action." },
      { level: 6, id: "stunning_palm", name: "Stunning Palm", rest: "short", maxUses: 2, desc: "Attempt to stun a struck enemy." },
      { level: 10, id: "stillness_of_mind", name: "Stillness of Mind", rest: "short", maxUses: 1, desc: "End frightened or poisoned on yourself." }
    ],
    Paladin: [
      { level: 3, id: "divine_smite", name: "Divine Smite", rest: "long", maxUses: 2, desc: "Add radiant burst damage on a melee hit." },
      { level: 6, id: "aura_of_resolve", name: "Aura of Resolve", rest: "long", maxUses: 1, desc: "Bolster party saves against fear." },
      { level: 10, id: "oath_beacon", name: "Oath Beacon", rest: "long", maxUses: 1, desc: "Inspire town/companion loyalty in crisis." }
    ],
    Ranger: [
      { level: 3, id: "trackers_eye", name: "Tracker's Eye", rest: "short", maxUses: 2, desc: "Spot hidden ambushers and boost forage odds." },
      { level: 6, id: "volley_shot", name: "Volley Shot", rest: "short", maxUses: 1, desc: "Strike multiple enemies in a round." },
      { level: 10, id: "vanish", name: "Vanish", rest: "short", maxUses: 1, desc: "Slip into cover as a bonus action." }
    ],
    Rogue: [
      { level: 3, id: "cunning_action", name: "Cunning Action", rest: "short", maxUses: 3, desc: "Hide or disengage as a bonus action." },
      { level: 6, id: "uncanny_dodge", name: "Uncanny Dodge", rest: "short", maxUses: 2, desc: "Halve incoming damage once per round." },
      { level: 10, id: "shadow_mastery", name: "Shadow Mastery", rest: "long", maxUses: 1, desc: "Bypass guards or locked routes seamlessly." }
    ],
    Sorcerer: [
      { level: 3, id: "metamagic_surge", name: "Metamagic Surge", rest: "short", maxUses: 2, desc: "Empower or quicken a spell." },
      { level: 6, id: "arcane_shield", name: "Arcane Shield", rest: "short", maxUses: 1, desc: "Turn aside an incoming attack." },
      { level: 10, id: "twin_casting", name: "Twin Casting", rest: "long", maxUses: 1, desc: "Duplicate a single-target spell." }
    ],
    Warlock: [
      { level: 3, id: "hex_curse", name: "Hexblade Curse", rest: "short", maxUses: 1, desc: "Mark a foe for extra damage." },
      { level: 6, id: "misty_escape", name: "Misty Escape", rest: "short", maxUses: 1, desc: "Teleport out of danger when struck." },
      { level: 10, id: "patron_boon", name: "Patron Boon", rest: "long", maxUses: 1, desc: "Recover pact spell slots in a pinch." }
    ],
    Wizard: [
      { level: 3, id: "arcane_recovery", name: "Arcane Recovery", rest: "long", maxUses: 1, desc: "Regain spent spell slots on a short rest." },
      { level: 6, id: "warding_sigil", name: "Warding Sigil", rest: "short", maxUses: 2, desc: "Absorb incoming magical or physical damage." },
      { level: 10, id: "spell_mastery", name: "Spell Mastery", rest: "long", maxUses: 1, desc: "Cast a signature 1st-level spell at will." }
    ]
  };

  // Spell slot tables tiers 1..5 across levels 1..12
  const FULL_SLOTS = [
    [2,0,0,0,0], [3,0,0,0,0], [4,2,0,0,0], [4,3,0,0,0],
    [4,3,2,0,0], [4,3,3,0,0], [4,3,3,1,0], [4,3,3,2,0],
    [4,3,3,3,1], [4,3,3,3,2], [4,3,3,3,2], [4,3,3,3,2]
  ];
  const HALF_SLOTS = [
    [0,0,0,0,0], [2,0,0,0,0], [3,0,0,0,0], [3,0,0,0,0],
    [4,2,0,0,0], [4,2,0,0,0], [4,3,0,0,0], [4,3,0,0,0],
    [4,3,2,0,0], [4,3,2,0,0], [4,3,3,0,0], [4,3,3,0,0]
  ];
  const PACT_SLOTS = [
    [1,0,0,0,0], [2,0,0,0,0], [0,2,0,0,0], [0,2,0,0,0],
    [0,0,2,0,0], [0,0,2,0,0], [0,0,0,2,0], [0,0,0,2,0],
    [0,0,0,0,2], [0,0,0,0,2], [0,0,0,0,3], [0,0,0,0,3]
  ];

  const COMPANION_PERKS = {
    brannoc: [{ trust: 2, id: "shield_wall", name: "Shield Wall (+1 AC in combat)" }, { trust: 4, id: "stone_lore", name: "Dwarf Lore (+2 subterranean clues)" }],
    sefi:    [{ trust: 2, id: "sea_eyes", name: "Sea Eyes (-1 coastal travel risk)" }, { trust: 4, id: "cutlass_feint", name: "Feint (+2 opener dmg)" }],
    ilvara:  [{ trust: 2, id: "wild_forage", name: "Forager (+20% travel rations)" }, { trust: 4, id: "twin_arrow", name: "Twin Arrow (extra ranged hit)" }],
    torvek:  [{ trust: 2, id: "anvil_mend", name: "Anvil Mend (free camp repairs)" }, { trust: 4, id: "masterwork", name: "Masterwork (+1 crafted gear)" }],
    nyx:     [{ trust: 2, id: "shadow_veil", name: "Shadow Veil (-1 stealth risk)" }, { trust: 4, id: "night_blade", name: "Night Blade (+3 vs surprised)" }],
    orrin:   [{ trust: 2, id: "chart_route", name: "Chart Route (-15% travel time)" }, { trust: 4, id: "scholar_deduce", name: "Deduction (+1 clue bonus)" }],
    calla:   [{ trust: 2, id: "ember_watch", name: "Ember Watch (safer camps)" }, { trust: 4, id: "rally_shout", name: "Rally (+5 temp HP)" }],
    rook:    [{ trust: 2, id: "smugglers_tip", name: "Fence Access (+10% sell price)" }, { trust: 4, id: "escape_smoke", name: "Smoke Bomb (free retreat)" }]
  };

  function ensureProg(s) {
    if (!s || typeof s !== "object") return null;
    s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
    if (!s.core.progression || typeof s.core.progression !== "object") {
      s.core.progression = { feats: [], pendingLevelUps: [], abilityUses: {}, preparedSpells: [], craftXP: 0, craftsCompleted: 0 };
    }
    const p = s.core.progression;
    if (!Array.isArray(p.feats)) p.feats = [];
    if (!Array.isArray(p.pendingLevelUps)) p.pendingLevelUps = [];
    if (!p.abilityUses || typeof p.abilityUses !== "object") p.abilityUses = {};
    if (!Array.isArray(p.preparedSpells)) p.preparedSpells = [];
    if (!Number.isFinite(Number(p.craftXP))) p.craftXP = 0;
    if (!Number.isFinite(Number(p.craftsCompleted))) p.craftsCompleted = 0;
    return p;
  }

  function abilityMod(score) {
    return Math.floor(((Number(score) || 10) - 10) / 2);
  }

  function attachPhase6(HC) {
    if (!HC || !HC.bus) return HC;

    const progression = {
      MAX_LEVEL,
      XP_TABLE,
      ASI_LEVELS,
      prof(lv) {
        const l = Math.max(1, Number(lv) || 1);
        if (l >= 9) return 4;
        if (l >= 5) return 3;
        return 2;
      },
      nextXP(lv) {
        const l = Math.max(1, Math.min(MAX_LEVEL, Number(lv) || 1));
        return l >= MAX_LEVEL ? null : XP_TABLE[l];
      },
      awardXP(s, amount, source) {
        if (!s) return { gained: 0, leveledUp: false, level: 1 };
        const p = ensureProg(s);
        let gain = Math.max(0, Math.floor(Number(amount) || 0));
        if (source === "clue" && p.feats.includes("keen_mind")) {
          gain = Math.round(gain * 1.15);
        }
        s.xp = (Number(s.xp) || 0) + gain;
        const startLv = Math.max(1, Number(s.lv) || 1);
        s.lv = startLv;
        const levelsGained = [];

        while (s.lv < MAX_LEVEL && s.xp >= XP_TABLE[s.lv]) {
          s.lv++;
          levelsGained.push(s.lv);
          const hd = HIT_DICE[s.cls] || 8;
          const conMod = abilityMod(s.st && s.st[2]);
          const hpGain = Math.max(1, Math.floor(hd / 2) + 1 + conMod + (p.feats.includes("tough") ? 2 : 0));
          s.max = (Number(s.max) || 10) + hpGain;
          s.hp = s.max;
          if (ASI_LEVELS.includes(s.lv)) {
            p.pendingLevelUps.push({ level: s.lv, type: "asi_or_feat" });
          }
          // Unlock class abilities at milestone levels
          (CLASS_ABILITIES[s.cls] || []).forEach((ab) => {
            if (ab.level === s.lv && p.abilityUses[ab.id] === undefined) {
              p.abilityUses[ab.id] = ab.maxUses;
            }
          });
        }

        const result = { gained: gain, source: source || "general", leveledUp: levelsGained.length > 0, levelsGained, level: s.lv, xp: s.xp, nextXP: this.nextXP(s.lv) };
        if (result.leveledUp) HC.bus.emit("player:leveled_up", result);
        return result;
      }
    };

    const feats = {
      ALL: FEATS,
      has(s, featId) {
        return ensureProg(s).feats.includes(featId);
      },
      applyASI(s, mode, payload) {
        const p = ensureProg(s);
        if (!p.pendingLevelUps.length) return { ok: false, reason: "No pending level-up choice." };
        const pending = p.pendingLevelUps[0];

        if (mode === "plus2") {
          const idx = Number(payload && payload.stat);
          if (!Number.isInteger(idx) || idx < 0 || idx > 5) return { ok: false, reason: "Invalid ability index." };
          s.st[idx] = Math.min(20, (Number(s.st[idx]) || 10) + 2);
        } else if (mode === "split") {
          const a = Number(payload && payload.statA);
          const b = Number(payload && payload.statB);
          if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a > 5 || b < 0 || b > 5 || a === b) {
            return { ok: false, reason: "Pick two different abilities." };
          }
          s.st[a] = Math.min(20, (Number(s.st[a]) || 10) + 1);
          s.st[b] = Math.min(20, (Number(s.st[b]) || 10) + 1);
        } else if (mode === "feat") {
          const fid = payload && payload.featId;
          if (!FEATS[fid]) return { ok: false, reason: "Unknown feat." };
          if (p.feats.includes(fid)) return { ok: false, reason: "Feat already taken." };
          p.feats.push(fid);
          if (fid === "tough") {
            const bonus = (Number(s.lv) || 1) * 2;
            s.max = (Number(s.max) || 10) + bonus;
            s.hp = (Number(s.hp) || 10) + bonus;
          } else if (fid === "road_warden") {
            s.carryCapacity = (Number(s.carryCapacity) || 150) + 25;
          }
        } else {
          return { ok: false, reason: "Unknown level-up mode." };
        }

        p.pendingLevelUps.shift();
        if (HC.flags) HC.flags.set(s, `levelup:${pending.level}:${mode}`, { type: "progression", tags: ["levelup", mode] });
        HC.bus.emit("player:asi_applied", { level: pending.level, mode, payload });
        return { ok: true, applied: mode, level: pending.level };
      }
    };

    const abilities = {
      ALL: CLASS_ABILITIES,
      unlockedFor(s) {
        if (!s || !s.cls) return [];
        const p = ensureProg(s);
        const lv = Math.max(1, Number(s.lv) || 1);
        return (CLASS_ABILITIES[s.cls] || [])
          .filter((a) => lv >= a.level)
          .map((a) => Object.assign({}, a, { uses: p.abilityUses[a.id] !== undefined ? p.abilityUses[a.id] : a.maxUses }));
      },
      use(s, abilityId) {
        const p = ensureProg(s);
        const ab = this.unlockedFor(s).find((a) => a.id === abilityId);
        if (!ab) return { ok: false, reason: "Ability not unlocked." };
        if (ab.uses <= 0) return { ok: false, reason: "No uses remaining." };
        p.abilityUses[abilityId] = ab.uses - 1;
        HC.bus.emit("ability:used", { id: abilityId, name: ab.name, remaining: p.abilityUses[abilityId] });
        return { ok: true, remaining: p.abilityUses[abilityId], ability: ab };
      },
      recharge(s, restType) {
        const p = ensureProg(s);
        this.unlockedFor(s).forEach((ab) => {
          if (restType === "long" || ab.rest === "short") {
            p.abilityUses[ab.id] = ab.maxUses;
          }
        });
      }
    };

    const spells = {
      slotsFor(s) {
        if (!s || !s.cls) return [0,0,0,0,0];
        const idx = Math.max(0, Math.min(MAX_LEVEL - 1, (Number(s.lv) || 1) - 1));
        const p = ensureProg(s);
        let base = [0,0,0,0,0];
        if (["Bard", "Cleric", "Druid", "Sorcerer", "Wizard"].includes(s.cls)) base = FULL_SLOTS[idx].slice();
        else if (["Paladin", "Ranger"].includes(s.cls)) base = HALF_SLOTS[idx].slice();
        else if (s.cls === "Warlock") base = PACT_SLOTS[idx].slice();
        if (p.feats.includes("arcane_initiate")) base[0] += 1;
        return base;
      },
      prepare(s, spellList) {
        const p = ensureProg(s);
        p.preparedSpells = Array.isArray(spellList) ? Array.from(new Set(spellList)) : [];
        return p.preparedSpells.slice();
      }
    };

    const crafting = {
      tierFor(s) {
        const xp = ensureProg(s).craftXP;
        if (xp >= 120) return { tier: "Master", timeMult: 0.7, bonus: 2 };
        if (xp >= 40) return { tier: "Journeyman", timeMult: 0.85, bonus: 1 };
        return { tier: "Apprentice", timeMult: 1.0, bonus: 0 };
      },
      recordCraft(s, xpGain) {
        const p = ensureProg(s);
        const featBonus = p.feats.includes("master_crafter") ? 1 : 0;
        p.craftsCompleted++;
        p.craftXP += Math.max(1, Number(xpGain) || 10) + featBonus * 5;
        return this.tierFor(s);
      },
      craftTimeMinutes(s, baseMinutes) {
        const p = ensureProg(s);
        const tier = this.tierFor(s);
        const featMult = p.feats.includes("master_crafter") ? 0.75 : 1.0;
        const factionMult = (HC.factions && HC.factions.craftTimeMultiplier) ? HC.factions.craftTimeMultiplier(s) : 1.0;
        return Math.max(15, Math.round((Number(baseMinutes) || 120) * tier.timeMult * featMult * factionMult));
      }
    };

    const companionGrowth = {
      PERKS: COMPANION_PERKS,
      levelFor(s) {
        return Math.max(1, (Number(s && s.lv) || 1) - 1);
      },
      unlockedPerks(s, companionId) {
        const id = HC.npcs.resolveId(companionId);
        const trust = HC.npcs.getTrust(s, id);
        return (COMPANION_PERKS[id] || []).filter((p) => trust >= p.trust);
      }
    };

    HC.progression = progression;
    HC.feats = feats;
    HC.abilities = abilities;
    HC.spells = spells;
    HC.crafting = crafting;
    HC.companionGrowth = companionGrowth;

    // Browser Hero-tab Level-Up UI
    if (typeof document !== "undefined" && typeof window !== "undefined") {
      const renderLevelUpPanel = (s) => {
        const p = ensureProg(s);
        if (!p.pendingLevelUps.length) return "";
        const pending = p.pendingLevelUps[0];
        let h = `<section class="life-panel" style="border:2px solid #d9a441;padding:10px;border-radius:10px;margin:10px 0">`;
        h += `<h3>Level ${pending.level} Upgrade Available!</h3><p class="dim">Choose +2 to one ability or a feat:</p>`;
        ABILITY_NAMES.forEach((name, idx) => {
          h += `<button onclick="HC.feats.applyASI(S,'plus2',{stat:${idx}});if(typeof save=='function')save();if(typeof draw=='function')draw()">+2 ${name} (now ${s.st[idx]})</button>`;
        });
        Object.values(FEATS).filter((f) => !p.feats.includes(f.id)).forEach((f) => {
          h += `<button onclick="HC.feats.applyASI(S,'feat',{featId:'${f.id}'});if(typeof save=='function')save();if(typeof draw=='function')draw()">Feat: ${f.name} — ${f.desc}</button>`;
        });
        return h + `</section>`;
      };

      const wrapHero = () => {
        if (typeof window.draw !== "function" || window.__hcP6Wrapped) return;
        const prev = window.draw;
        window.__hcP6Wrapped = true;
        window.draw = function () {
          prev();
          const liveS = (typeof S !== "undefined" && S) ? S : window.S;
          if (!liveS || window.tab !== "Hero") return;
          const main = document.getElementById("m");
          if (main) {
            const p = ensureProg(liveS);
            const panel = renderLevelUpPanel(liveS);
            if (panel) main.innerHTML = panel + main.innerHTML;
            const ab = abilities.unlockedFor(liveS);
            if (ab.length) {
              main.innerHTML += `<section class="life-panel"><h3>Class Abilities (Lv ${liveS.lv})</h3>${ab.map((a) => `<p><b>${a.name}</b> (${a.uses}/${a.maxUses} · ${a.rest} rest) — ${a.desc}</p>`).join("")}</section>`;
            }
            const next = progression.nextXP(liveS.lv);
            const ct = crafting.tierFor(liveS);
            main.innerHTML += `<section class="life-panel"><h3>Progression Summary</h3><p>Level ${liveS.lv} / ${MAX_LEVEL} · Prof +${progression.prof(liveS.lv)} · ${next ? `Next level at ${next} XP` : "Max level reached"}</p><p>Crafting Mastery: <b>${ct.tier}</b> (${p.craftsCompleted} crafted) · Feats: ${p.feats.length ? p.feats.map((id) => FEATS[id] ? FEATS[id].name : id).join(", ") : "None yet"}</p></section>`;
          }
        };
      };

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", wrapHero);
      } else {
        wrapHero();
      }
    }

    return HC;
  }

  return attachPhase6;
});
