/* THE HOLLOW CROWN — PHASE 3 GAMEPLAY DEPTH
 * Attaches to HC (core_engine.js + phase2_world.js):
 *   HC.travel     — Multi-route, pace-based travel planner & executor
 *   HC.quests     — Branching quest state machine with deadlines & failure states
 *   HC.companions — Companion faction opinions, loyalty thresholds, gear & reactions
 *   HC.combat     — Tactical turn economy, conditions, enemy AI archetypes & mercy flags
 *
 * Works in both browser (augments window.HC) and Node.js (exports attachPhase3).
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

  const PACE_MODES = Object.freeze({
    fast:     { id: "fast", label: "Fast March", timeMult: 0.75, riskDelta: 2, forageBonus: -0.15 },
    cautious: { id: "cautious", label: "Cautious", timeMult: 1.2, riskDelta: -1, forageBonus: 0.2 },
    stealthy: { id: "stealthy", label: "Stealthy", timeMult: 1.4, riskDelta: -2, forageBonus: 0.05 }
  });

  // Companion faction leanings (+1 favours, -1 opposes)
  const COMPANION_PROFILES = {
    brannoc: { name: "Brannoc", home: "Greyhall", leans: { conclave: 1, wardens: 0.5 }, values: ["craft", "duty"] },
    sefi:    { name: "Sefi", home: "Saltmarrow", leans: { tidebound: 1, freefolk: 0.5, wardens: -0.5 }, values: ["freedom", "mercy"] },
    ilvara:  { name: "Ilvara", home: "Sylvaneth", leans: { wardens: 0.5, freefolk: 0.5, conclave: -0.5 }, values: ["nature", "mercy"] },
    torvek:  { name: "Torvek", home: "Khaz Morun", leans: { conclave: 1 }, values: ["honour", "craft"] },
    nyx:     { name: "Nyx", home: "Mirewood", leans: { freefolk: 1, conclave: -0.5, wardens: -0.5 }, values: ["stealth", "survival"] },
    orrin:   { name: "Orrin", home: "Port Gilden", leans: { tidebound: 0.5, conclave: 0.5 }, values: ["knowledge", "truth"] },
    calla:   { name: "Calla", home: "Emberford", leans: { wardens: 1, freefolk: 0.5 }, values: ["mercy", "protection"] },
    rook:    { name: "Rook", home: "Port Gilden", leans: { tidebound: 1, freefolk: 0.5 }, values: ["profit", "stealth"] }
  };

  const AI_ARCHETYPES = {
    goblin:  { type: "coward", fleeRatio: 0.25, note: "Flees when badly wounded." },
    bandit:  { type: "raider", termsRatio: 0.4, note: "May accept a toll or yield when cornered." },
    ogre:    { type: "brute", telegraphEvery: 3, note: "Telegraphs crushing blows every 3rd round." },
    golem:   { type: "brute", telegraphEvery: 3, note: "Telegraphs crushing blows every 3rd round." },
    king:    { type: "tactician", phaseTwoRatio: 0.5, note: "Shifts tactics in phase two." }
  };

  const CONDITION_EFFECTS = {
    poisoned:   { atkDelta: -2, dot: 2 },
    prone:      { dmgTakenBonus: 4 },
    frightened: { atkDelta: -2, acDelta: 0 },
    blinded:    { atkDelta: -3, acDelta: -2 },
    guarded:    { acDelta: 4 }
  };

  function slug(s) {
    return String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function attachPhase3(HC) {
    if (!HC || !HC.bus) return HC;

    function ensureP3(s) {
      s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
      if (!s.core.quests || typeof s.core.quests !== "object") s.core.quests = {};
      if (!s.core.companions || typeof s.core.companions !== "object") s.core.companions = {};
      return s.core;
    }

    /* ---------------- MULTI-ROUTE TRAVEL ---------------- */
    const travel = {
      PACE_MODES,
      plan(s, dest, paceId) {
        if (s && s.core && s.core.delve && s.core.delve.active) return null;
        const from = s && s.at ? s.at : "Emberford";
        const graph = HC.world && HC.world.GRAPH ? HC.world.GRAPH : {};
        const edges = graph[from] || [];
        const edge = edges.find((e) => e.to === dest);
        if (!edge) return null;

        const pace = PACE_MODES[paceId] || PACE_MODES.cautious;
        const weatherMod = HC.world ? HC.world.travelModifier(s) : { weather: "Clear", travelMult: 1, riskDelta: 0, label: "Clear" };
        const encumbered = HC.inventory ? HC.inventory.isEncumbered(s) : false;
        const destEvent = HC.world ? HC.world.eventAt(s, dest) : null;
        const originEvent = HC.world ? HC.world.eventAt(s, from) : null;

        let hours = edge.days * 10 * pace.timeMult * weatherMod.travelMult;
        if (encumbered) hours += 4;
        hours = Math.max(2, Math.round(hours));

        let risk = 2 + pace.riskDelta + weatherMod.riskDelta;
        if (destEvent && destEvent.kind === "bandits") risk += 2;
        if (originEvent && originEvent.kind === "bandits") risk += 1;
        risk = Math.max(0, Math.min(10, risk));

        const forageChance = Math.max(0.05, Math.min(0.85, 0.25 + pace.forageBonus + (weatherMod.weather === "Rain" ? 0.1 : 0)));

        return {
          from,
          to: dest,
          road: edge.road,
          baseDays: edge.days,
          pace: pace.id,
          paceLabel: pace.label,
          weather: weatherMod.weather,
          encumbered,
          hours,
          minutes: hours * 60,
          risk,
          riskLevel: risk >= 6 ? "high" : (risk >= 3 ? "moderate" : "low"),
          hazard: (destEvent && destEvent.kind === "bandits") ? "bandits" : ((originEvent && originEvent.kind === "bandits") ? "bandits" : null),
          forageChance: Math.round(forageChance * 100) / 100
        };
      },
      execute(s, dest, paceId, hooks) {
        if (s && s.core && s.core.delve && s.core.delve.active) return null;
        const plan = this.plan(s, dest, paceId);
        if (!plan) return null;
        const timeHooks = Object.assign({}, hooks || {}, { onDay(day, state) {
          if (HC.world && typeof HC.world.tickDay === "function") HC.world.tickDay(day, state);
          if (hooks && typeof hooks.onDay === "function") hooks.onDay(day, state);
        } });
        const timeSummary = HC.time.advance(s, plan.minutes, `Travel to ${dest} (${plan.paceLabel}).`, timeHooks);
        const oldAt = s.at;
        s.at = dest;
        if (s.travel) {
          s.travel.lastRoute = `${oldAt} → ${dest}`;
          s.travel.lastPace = plan.pace;
        }
        HC.bus.emit("player:moved", { from: oldAt, to: dest, road: plan.road, pace: plan.pace, hours: plan.hours, risk: plan.risk });
        return { plan, timeSummary };
      }
    };

    /* ---------------- BRANCHING QUEST ENGINE ---------------- */
    const quests = {
      start(s, def) {
        if (!s || !def || !def.id) return null;
        const core = ensureP3(s);
        if (core.quests[def.id]) return core.quests[def.id];
        const q = {
          id: def.id,
          title: def.title || def.id,
          place: def.place || s.at || null,
          status: "active",
          stage: 0,
          stages: Array.isArray(def.stages) && def.stages.length ? def.stages.slice() : ["Investigate", "Resolve"],
          approaches: Array.isArray(def.approaches) ? def.approaches.slice() : ["combat", "skill", "negotiation"],
          startedDay: s.day || 1,
          deadlineDay: Number.isFinite(Number(def.deadlineDays)) ? (s.day || 1) + Number(def.deadlineDays) : null,
          resolutionApproach: null,
          history: [{ day: s.day || 1, text: `Started: ${def.title || def.id}` }]
        };
        core.quests[q.id] = q;
        HC.bus.emit("quest:updated", { id: q.id, status: q.status, stage: q.stage });
        return q;
      },
      advance(s, id, approachId, noteText) {
        const core = ensureP3(s);
        const q = core.quests[id];
        if (!q || q.status !== "active") return null;
        q.stage++;
        q.history.push({ day: s.day || 1, text: noteText || `Advanced via ${approachId || "action"}` });
        if (q.stage >= q.stages.length) {
          q.status = "completed";
          q.resolutionApproach = approachId || "action";
          q.completedDay = s.day || 1;
          HC.flags.set(s, `quest:${q.id}:completed`, {
            type: "quest_completed",
            value: q.resolutionApproach,
            tags: ["quest", q.resolutionApproach, slug(q.place || "world")]
          });
        }
        HC.bus.emit("quest:updated", { id: q.id, status: q.status, stage: q.stage, approach: approachId || null });
        return q;
      },
      failExpired(s) {
        const core = ensureP3(s);
        const day = s.day || 1;
        const failed = [];
        Object.values(core.quests).forEach((q) => {
          if (q.status === "active" && q.deadlineDay !== null && day > q.deadlineDay) {
            q.status = "failed";
            q.failedDay = day;
            q.history.push({ day, text: "Deadline passed — the opportunity was lost." });
            HC.flags.set(s, `quest:${q.id}:failed`, {
              type: "quest_failed",
              tags: ["quest", "expired", slug(q.place || "world")]
            });
            if (q.place && HC.world) {
              HC.world.spawnEvent(s, q.place, "shortage", day, 3);
            }
            failed.push(q);
            HC.bus.emit("quest:updated", { id: q.id, status: "failed", stage: q.stage });
          }
        });
        return failed;
      },
      get(s, id) {
        const core = ensureP3(s);
        return core.quests[id] || null;
      },
      list(s, status) {
        const core = ensureP3(s);
        const all = Object.values(core.quests);
        return status ? all.filter((q) => q.status === status) : all;
      }
    };

    /* ---------------- COMPANION REACTIVITY ---------------- */
    const companions = {
      PROFILES: COMPANION_PROFILES,
      ensure(s, idOrName) {
        const core = ensureP3(s);
        const id = HC.npcs.resolveId(idOrName);
        if (!core.companions[id]) {
          core.companions[id] = { id, loyalty: 0, status: "active", gear: {} };
        }
        return core.companions[id];
      },
      standing(loyalty) {
        if (loyalty >= 4) return "devoted";
        if (loyalty >= 2) return "trusted";
        if (loyalty <= -4) return "departed";
        if (loyalty <= -2) return "strained";
        return "neutral";
      },
      reactToDecision(s, opts) {
        const core = ensureP3(s);
        const tags = (opts && Array.isArray(opts.tags)) ? opts.tags : [];
        const faction = opts && opts.faction ? String(opts.faction).toLowerCase() : null;
        const deltaScale = (opts && Number.isFinite(Number(opts.delta))) ? Number(opts.delta) : 1;
        const reason = (opts && opts.reason) ? String(opts.reason) : "A decision you made.";
        const activeIds = Object.keys(core.companions).filter((id) => core.companions[id].status === "active");
        const reactions = [];

        activeIds.forEach((id) => {
          const prof = COMPANION_PROFILES[id];
          if (!prof) return;
          let delta = 0;
          if (faction && prof.leans[faction]) delta += prof.leans[faction] * deltaScale;
          tags.forEach((t) => {
            if (prof.values.includes(t)) delta += 0.5 * deltaScale;
          });
          if (delta === 0) return;
          const comp = core.companions[id];
          comp.loyalty = Math.round((comp.loyalty + delta) * 100) / 100;
          const state = this.standing(comp.loyalty);
          HC.npcs.setTrust(s, id, delta, reason);
          if (state === "departed") {
            comp.status = "departed";
            HC.flags.set(s, `companion:${id}:departed`, { actor: id, type: "companion_departed", tags: ["companion"] });
          }
          reactions.push({ id, name: prof.name, delta, loyalty: comp.loyalty, standing: state });
        });

        if (reactions.length) {
          HC.bus.emit("companions:reacted", { reason, reactions });
        }
        return reactions;
      },
      equip(s, idOrName, itemId) {
        const comp = this.ensure(s, idOrName);
        const def = HC.items.get(itemId);
        if (!def || !def.slot) return false;
        if (!HC.inventory.remove(s, def.id, 1)) return false;
        const prev = comp.gear[def.slot];
        if (prev) HC.inventory.add(s, prev, 1);
        comp.gear[def.slot] = def.id;
        HC.bus.emit("companion:equipped", { id: comp.id, slot: def.slot, itemId: def.id });
        return true;
      }
    };

    /* ---------------- TACTICAL COMBAT ENGINE ---------------- */
    const combat = {
      AI_ARCHETYPES,
      CONDITION_EFFECTS,
      createEncounter(key, name, hp, maxHp) {
        const ai = AI_ARCHETYPES[key] || { type: "standard" };
        return {
          key,
          name: name || key,
          hp,
          maxHp: maxHp || hp,
          round: 0,
          ai: ai.type,
          turn: { action: true, bonusAction: true, reaction: true },
          conditions: {},
          outcome: null
        };
      },
      startRound(enc) {
        if (!enc) return null;
        enc.round++;
        enc.turn = { action: true, bonusAction: true, reaction: true };
        let dotDamage = 0;
        Object.keys(enc.conditions).forEach((cond) => {
          const eff = CONDITION_EFFECTS[cond];
          if (eff && eff.dot) dotDamage += eff.dot;
          enc.conditions[cond]--;
          if (enc.conditions[cond] <= 0) delete enc.conditions[cond];
        });
        if (dotDamage > 0) enc.hp = Math.max(0, enc.hp - dotDamage);
        return { round: enc.round, dotDamage, conditions: Object.keys(enc.conditions) };
      },
      applyCondition(enc, cond, rounds) {
        if (!enc || !CONDITION_EFFECTS[cond]) return false;
        enc.conditions[cond] = Math.max(enc.conditions[cond] || 0, Number(rounds) || 1);
        return true;
      },
      evaluateAI(enc) {
        if (!enc) return { action: "none" };
        const ratio = enc.maxHp > 0 ? enc.hp / enc.maxHp : 0;
        const ai = AI_ARCHETYPES[enc.key] || { type: "standard" };
        if (ai.type === "coward" && ratio <= ai.fleeRatio) {
          return { action: "flee", text: `${enc.name} panics and flees.` };
        }
        if (ai.type === "raider" && ratio <= ai.termsRatio) {
          return { action: "offer_terms", text: `${enc.name} lowers their blade, offering to talk terms.` };
        }
        if (ai.type === "brute" && enc.round > 0 && enc.round % ai.telegraphEvery === 0) {
          return { action: "heavy_blow", text: `${enc.name} delivers a crushing blow.` };
        }
        if (ai.type === "tactician" && ratio <= ai.phaseTwoRatio) {
          return { action: "phase_two", text: `${enc.name} shifts into a ruthless second phase.` };
        }
        return { action: "attack", text: `${enc.name} strikes.` };
      },
      resolveMercy(s, enc, kind) {
        if (!s || !enc) return null;
        const type = kind === "escape" ? "escaped" : "spared";
        enc.outcome = type;
        const key = `${type}:${slug(enc.name)}`;
        if (type === "spared") {
          s.spared = Array.isArray(s.spared) ? s.spared : [];
          if (!s.spared.includes(enc.name)) s.spared.push(enc.name);
        }
        const flag = HC.flags.set(s, key, { type, actor: enc.name, tags: [type === "spared" ? "mercy" : "retreat", "combat"] });
        HC.bus.emit("combat:ended", { key: enc.key, name: enc.name, outcome: type });
        return flag;
      }
    };

    HC.travel = travel;
    HC.quests = quests;
    HC.companions = companions;
    HC.combat = combat;

    // Auto-expire overdue quests on every daily world tick
    HC.bus.on("world:day_ticked", () => {
      const liveS = (typeof S !== "undefined" && S) ? S : ((typeof globalThis !== "undefined" && globalThis.S) ? globalThis.S : null);
      if (liveS) {
        quests.failExpired(liveS);
      }
    });

    return HC;
  }

  return attachPhase3;
});
