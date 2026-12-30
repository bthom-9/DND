/* THE HOLLOW CROWN — PHASE 5 FULL LEGACY UNIFICATION
 * Bridges the 10 legacy additive modules into HC.* without rewriting
 * their working story prose:
 *   HC.ui       — Clean tab registry (foundation to replace draw() chains)
 *   HC.unify    — Bidirectional sync for NPCs, chronicles, quests, inventory & party
 *   HC.dmBridge — Context & action-cost resolver for typed offline DM commands
 *   HC.factions — Concrete gameplay perks derived from faction standing
 *
 * Works in both browser (augments window.HC) and Node.js.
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

  const FACTION_PERKS = {
    wardens: [
      { min: 2, id: "warden_warnings", label: "Road Warnings (-1 travel risk)" },
      { min: 5, id: "warden_escort", label: "Safe Passage (free road shelter & -15% patrol bribe)" }
    ],
    conclave: [
      { min: 2, id: "conclave_bench", label: "Guild Bench (-15% crafting time)" },
      { min: 5, id: "conclave_master", label: "Master Schematics (unlocks Conclave masterwork recipes)" }
    ],
    tidebound: [
      { min: 2, id: "tide_berth", label: "Harbour Berth (-15% coastal ferry/trade costs)" },
      { min: 5, id: "tide_manifest", label: "Smuggler's Manifest (bonus harbour rumour reliability)" }
    ],
    freefolk: [
      { min: 2, id: "free_camp", label: "Kindred Hearth (free foraging bonus in wilds)" },
      { min: 5, id: "free_safehouse", label: "Hidden Safehouses (long rest reduces ambush chance)" }
    ]
  };

  function slug(s) {
    return String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function attachPhase5(HC) {
    if (!HC || !HC.bus) return HC;

    /* ---------------- TAB REGISTRY ---------------- */
    const tabs = new Map();
    const ui = {
      registerTab(name, renderFn) {
        if (!name || typeof renderFn !== "function") return;
        tabs.set(String(name), renderFn);
      },
      hasTab(name) {
        return tabs.has(String(name));
      },
      listTabs() {
        return Array.from(tabs.keys());
      },
      renderTab(name, s) {
        const fn = tabs.get(String(name));
        return fn ? fn(s) : null;
      }
    };

    /* ---------------- FACTION PERKS ---------------- */
    const factions = {
      PERKS: FACTION_PERKS,
      score(s, factionId) {
        if (!s || !s.factions || typeof s.factions !== "object") return 0;
        const val = s.factions[factionId];
        return Number.isFinite(Number(val)) ? Number(val) : 0;
      },
      perksFor(s, factionId) {
        const sc = this.score(s, factionId);
        return (FACTION_PERKS[factionId] || []).filter((p) => sc >= p.min);
      },
      allActivePerks(s) {
        const out = [];
        Object.keys(FACTION_PERKS).forEach((fid) => {
          this.perksFor(s, fid).forEach((p) => out.push(Object.assign({ faction: fid }, p)));
        });
        return out;
      },
      travelRiskBonus(s) {
        return this.perksFor(s, "wardens").some((p) => p.id === "warden_warnings") ? -1 : 0;
      },
      craftTimeMultiplier(s) {
        return this.perksFor(s, "conclave").some((p) => p.id === "conclave_bench") ? 0.85 : 1.0;
      }
    };

    /* ---------------- LEGACY UNIFICATION BRIDGE ---------------- */
    const unify = {
      syncNPCs(s) {
        if (!s || !HC.npcs) return 0;
        let synced = 0;

        // 1. S.talk (talk.js) -> HC.npcs
        if (s.talk && typeof s.talk === "object") {
          Object.entries(s.talk).forEach(([name, data]) => {
            if (!data || typeof data !== "object") return;
            const trust = Number(data.trust) || 0;
            const rec = HC.npcs.get(s, name);
            if (rec && Math.abs(trust) > Math.abs(rec.trust)) {
              HC.npcs.setTrust(s, rec.id, trust - rec.trust);
              synced++;
            }
            if (Number(data.stage) > 0 && HC.flags) {
              const fk = `talk:${slug(rec.id)}:stage-${data.stage}`;
              if (!HC.flags.has(s, fk)) {
                HC.flags.set(s, fk, { actor: rec.id, type: "dialogue_progress", tags: ["talk", rec.id] });
              }
            }
          });
        }

        // 2. S.party (party.js) -> HC.npcs + HC.companions + HC.flags
        if (Array.isArray(s.party)) {
          s.party.forEach((p) => {
            if (!p || !p.name) return;
            const rec = HC.npcs.get(s, p.name);
            const ok = Number(p.ok);
            if (Number.isFinite(ok) && rec && Math.abs(ok) > Math.abs(rec.trust)) {
              HC.npcs.setTrust(s, rec.id, ok - rec.trust);
              synced++;
            }
            if (HC.companions) {
              const comp = HC.companions.ensure(s, p.name);
              if (Number.isFinite(ok) && Math.abs(ok) > Math.abs(comp.loyalty)) comp.loyalty = ok;
            }
            if (HC.flags && !HC.flags.has(s, `companion:joined:${rec.id}`)) {
              HC.flags.set(s, `companion:joined:${rec.id}`, { actor: rec.id, type: "companion_joined", tags: ["companion"] });
            }
          });
        }

        return synced;
      },

      syncChronicles(s) {
        if (!s || !HC.flags) return 0;
        let synced = 0;

        // world_chronicles.js: S.chronicles & S.chronicleChoices
        if (s.chronicleChoices && typeof s.chronicleChoices === "object") {
          Object.entries(s.chronicleChoices).forEach(([key, val]) => {
            const fk = `chronicle:${slug(key)}`;
            if (!HC.flags.has(s, fk)) {
              HC.flags.set(s, fk, { type: "chronicle_choice", value: val, tags: ["chronicle"] });
              if (HC.rumours && s.at) {
                HC.rumours.add(s, {
                  origin: s.at,
                  text: `Whispers spread about a chronicle decision (${key}).`,
                  sourceType: "chronicle",
                  linkedTag: fk
                });
              }
              synced++;
            }
          });
        }

        if (s.chronicles && typeof s.chronicles === "object" && HC.quests) {
          Object.entries(s.chronicles).forEach(([cid, st]) => {
            const stage = typeof st === "number" ? st : (st && Number(st.stage)) || 0;
            const qid = `chronicle_${slug(cid)}`;
            if (!HC.quests.get(s, qid) && stage >= 0) {
              HC.quests.start(s, {
                id: qid,
                title: `Chronicle: ${cid}`,
                place: s.at || null,
                stages: ["Chapter 1", "Chapter 2", "Chapter 3", "Resolution"]
              });
            }
            const q = HC.quests.get(s, qid);
            if (q && q.status === "active" && stage > q.stage) {
              while (q.stage < stage && q.status === "active") {
                HC.quests.advance(s, qid, "chronicle", `Reached chapter ${q.stage + 2}.`);
              }
              synced++;
            }
          });
        }

        return synced;
      },

      syncQuests(s) {
        if (!s || !HC.quests) return 0;
        let synced = 0;
        // Mirror world_expansion.js S.quests object/array into HC.quests
        if (Array.isArray(s.quests)) {
          s.quests.forEach((legacyQ) => {
            if (!legacyQ) return;
            const id = slug(legacyQ.id || legacyQ.title || "legacy-q");
            if (!HC.quests.get(s, id)) {
              HC.quests.start(s, {
                id,
                title: legacyQ.title || id,
                place: legacyQ.place || s.at || null,
                stages: ["Investigate", "Resolve"]
              });
              if (legacyQ.done) {
                HC.quests.advance(s, id, "legacy", "Completed.");
                HC.quests.advance(s, id, "legacy", "Completed.");
              }
              synced++;
            }
          });
        }
        return synced;
      },

      syncAll(s) {
        if (!s) return { npcs: 0, chronicles: 0, quests: 0 };
        if (HC.inventory) HC.inventory.syncFromLegacy(s);
        const npcs = this.syncNPCs(s);
        const chronicles = this.syncChronicles(s);
        const quests = this.syncQuests(s);
        return { npcs, chronicles, quests };
      }
    };

    /* ---------------- OFFLINE DM BRIDGE ---------------- */
    const VERB_COSTS = {
      search: "search_room",
      look: "search_room",
      inspect: "investigate_clue",
      investigate: "investigate_clue",
      examine: "investigate_clue",
      ask: "short_chat",
      talk: "short_chat",
      converse: "extended_chat",
      buy: "buy_supplies",
      shop: "buy_supplies",
      eat: "eat_meal",
      drink: "eat_meal",
      craft: "craft_item",
      camp: "long_rest",
      sleep: "long_rest",
      rest: "short_rest"
    };

    const dmBridge = {
      actionCostFor(inputText) {
        const words = String(inputText || "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
        for (const w of words) {
          if (VERB_COSTS[w]) {
            const key = VERB_COSTS[w];
            return { key, minutes: HC.ACTION_COSTS[key] || 0 };
          }
        }
        return { key: "ui_refresh", minutes: 0 };
      },
      contextFor(s, inputText) {
        const q = String(inputText || "").toLowerCase();
        const at = (s && s.at) || "Emberford";
        const activeEvent = HC.world ? HC.world.eventAt(s, at) : null;
        const rumours = HC.rumours ? HC.rumours.at(s, at).slice(0, 3).map((r) => HC.rumours.format(r, at)) : [];
        const flags = HC.flags ? HC.flags.query(s, (f) => !q || f.key.includes(q.split(" ")[0]) || f.tags.some((t) => q.includes(t))).slice(0, 5) : [];
        const due = HC.consequences ? HC.consequences.checkDue(s, at) : [];
        const cost = this.actionCostFor(inputText);
        return { at, activeEvent, rumours, flags, dueCallbacks: due, cost };
      }
    };

    HC.ui = ui;
    HC.factions = factions;
    HC.unify = unify;
    HC.dmBridge = dmBridge;

    // Keep legacy state synchronized automatically on major engine events
    const autoSync = () => {
      const liveS = (typeof S !== "undefined" && S) ? S : ((typeof globalThis !== "undefined" && globalThis.S) ? globalThis.S : null);
      if (liveS) unify.syncAll(liveS);
    };
    HC.bus.on("player:moved", autoSync);
    HC.bus.on("quest:updated", autoSync);
    HC.bus.on("state:migrated", autoSync);

    return HC;
  }

  return attachPhase5;
});
