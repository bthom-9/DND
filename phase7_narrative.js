/* THE HOLLOW CROWN — PHASE 7 NARRATIVE, CLUE BOARD, CONTRACTS, TERRITORY & EPILOGUE
 * Attaches to HC (requires core_engine + phase2_world + phase3_gameplay + names):
 *   HC.clueBoard — Multi-region deduction web linking rumours, flags & chronicles
 *   HC.contracts — Procedural world-state contract board with persistent HC.names NPCs
 *   HC.territory — 12-region faction control shifts across wardens/conclave/tidebound/freefolk
 *   HC.vignettes — Campfire & travel scenes reactive to flags, weather & companions
 *   HC.epilogue  — Personalized campaign ending summary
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

  const FACTIONS = ["wardens", "conclave", "tidebound", "freefolk"];

  const CLUE_THREADS = [
    {
      id: "ash_ledger",
      title: "The Ash Ledger",
      regions: ["Greyhall", "Saltmarrow", "Port Gilden"],
      keywords: ["ash", "ledger", "quarry", "lamp", "names"],
      threshold: 2,
      xpReward: 350,
      deductionText: "Cross-referencing quarry oil shortages with coastal shipping manifests reveals a deliberate cover-up of the old royal debt."
    },
    {
      id: "bell_season",
      title: "The Out-of-Season Bell",
      regions: ["Moonwell", "Emberford", "Sylvaneth"],
      keywords: ["bell", "moonwell", "festival", "tide", "vigil"],
      threshold: 2,
      xpReward: 350,
      deductionText: "The bell tolls only when the Hollow Crown shifts closer to waking — linking Moonwell's vigils directly to Emberford's lanterns."
    },
    {
      id: "quay_road",
      title: "The Road Beneath the Quay",
      regions: ["Port Gilden", "Glasshollow", "Vell Undertide"],
      keywords: ["chart", "quay", "smuggler", "pier", "glass"],
      threshold: 2,
      xpReward: 400,
      deductionText: "Orrin's missing reef soundings match a submerged trade tunnel running beneath Port Gilden toward Glasshollow."
    }
  ];

  const DEFAULT_CONTROLLERS = {
    Emberford: "wardens",
    Greyhall: "conclave",
    "Khaz Morun": "conclave",
    "Port Gilden": "tidebound",
    Saltmarrow: "tidebound",
    "Vell Undertide": "tidebound",
    Mirewood: "freefolk",
    Sylvaneth: "freefolk",
    Moonwell: "freefolk",
    Aeralis: "conclave",
    Glasshollow: "freefolk",
    "Ashen Spire": "wardens"
  };

  function slug(s) {
    return String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function attachPhase7(HC) {
    if (!HC || !HC.bus) return HC;

    function ensureP7(s) {
      s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
      if (!s.core.territory || typeof s.core.territory !== "object") {
        s.core.territory = {};
        Object.entries(DEFAULT_CONTROLLERS).forEach(([place, fid]) => {
          s.core.territory[place] = { wardens: 0, conclave: 0, tidebound: 0, freefolk: 0 };
          s.core.territory[place][fid] = 3;
        });
      }
      if (!Array.isArray(s.core.contracts)) s.core.contracts = [];
      if (!s.core.solvedThreads || typeof s.core.solvedThreads !== "object") s.core.solvedThreads = {};
      return s.core;
    }

    /* ---------------- CLUE BOARD ---------------- */
    const clueBoard = {
      THREADS: CLUE_THREADS,
      evaluate(s) {
        const core = ensureP7(s);
        const corpus = [];
        if (HC.flags) HC.flags.list(s).forEach((f) => corpus.push(`${f.key} ${(f.tags || []).join(" ")}`.toLowerCase()));
        if (s.world && Array.isArray(s.world.rumours)) s.world.rumours.forEach((r) => corpus.push(String(r.truthText || "").toLowerCase()));
        if (Array.isArray(s.journal)) s.journal.forEach((j) => corpus.push(String(j).toLowerCase()));
        if (Array.isArray(s.discoveries)) s.discoveries.forEach((d) => corpus.push(String(d).toLowerCase()));

        return CLUE_THREADS.map((t) => {
          const matched = new Set();
          corpus.forEach((text) => {
            t.keywords.forEach((kw) => {
              if (text.includes(kw)) matched.add(kw);
            });
          });
          const solved = Boolean(core.solvedThreads[t.id]);
          const solvable = !solved && matched.size >= t.threshold;
          return {
            id: t.id,
            title: t.title,
            regions: t.regions,
            matchedClues: Array.from(matched),
            progress: matched.size,
            threshold: t.threshold,
            solvable,
            solved,
            xpReward: t.xpReward,
            deductionText: t.deductionText
          };
        });
      },
      deduce(s, threadId) {
        const core = ensureP7(s);
        const status = this.evaluate(s).find((t) => t.id === threadId);
        if (!status || status.solved || !status.solvable) {
          return { ok: false, reason: "Thread is not ready to deduce." };
        }
        core.solvedThreads[threadId] = { day: s.day || 1, clues: status.matchedClues };
        if (HC.flags) {
          HC.flags.set(s, `deduced:${threadId}`, { type: "deduction", tags: ["clue", "deduction", threadId] });
        }
        if (HC.progression) {
          HC.progression.awardXP(s, status.xpReward, "clue");
        }
        if (HC.rumours) {
          HC.rumours.add(s, {
            origin: s.at || status.regions[0],
            text: `Word spreads that a scholar solved ${status.title}.`,
            sourceType: "deduction",
            linkedTag: `deduced:${threadId}`
          });
        }
        HC.bus.emit("clue:solved", { id: threadId, title: status.title });
        return { ok: true, thread: status };
      }
    };

    /* ---------------- PROCEDURAL CONTRACT BOARD ---------------- */
    const contracts = {
      generateFor(s, place) {
        const loc = place || (s && s.at) || "Emberford";
        const day = (s && s.day) || 1;
        const ev = HC.world ? HC.world.eventAt(s, loc) : null;
        const weather = s && s.world ? s.world.weather : "Clear";

        let kind = "salvage";
        let role = "merchant";
        let title = `Recover Lost Cargo near ${loc}`;
        let gold = 40;
        let xp = 180;
        let deadlineDays = 4;

        if (ev && ev.kind === "bandits") {
          kind = "escort"; role = "guard";
          title = `Break the Raider Blockade outside ${loc}`;
          gold = 75; xp = 260; deadlineDays = 3;
        } else if (ev && ev.kind === "shortage") {
          kind = "supply"; role = "merchant";
          title = `Secure Emergency Rations for ${loc}`;
          gold = 65; xp = 220; deadlineDays = 3;
        } else if (ev && ev.kind === "festival") {
          kind = "intrigue"; role = "innkeeper";
          title = `Catch the Festival Cut-Purse in ${loc}`;
          gold = 55; xp = 200; deadlineDays = 2;
        } else if (weather === "Storm") {
          kind = "rescue"; role = "sailor";
          title = `Aid Stranded Travellers near ${loc}`;
          gold = 60; xp = 230; deadlineDays = 2;
        }

        const seed = `contract:${loc}:${day}:${kind}`;
        const giver = HC.names ? HC.names.npc(role, null, { seed }) : { display: "Local Factor", first: "Local Factor", role };
        const id = `ctr_${slug(loc)}_${day}_${kind}`;

        return {
          id,
          kind,
          title,
          place: loc,
          giver: giver.display,
          giverRole: giver.role,
          goldReward: gold,
          xpReward: xp,
          deadlineDays,
          status: "available"
        };
      },
      accept(s, contract) {
        const core = ensureP7(s);
        if (!contract || !contract.id) return null;
        if (core.contracts.some((c) => c.id === contract.id)) return core.contracts.find((c) => c.id === contract.id);
        const rec = Object.assign({}, contract, { status: "active", acceptedDay: s.day || 1 });
        core.contracts.push(rec);
        if (HC.npcs) HC.npcs.get(s, rec.giver);
        if (HC.quests) {
          HC.quests.start(s, {
            id: rec.id,
            title: rec.title,
            place: rec.place,
            stages: ["Investigate", "Deliver"],
            approaches: ["combat", "skill", "negotiation"],
            deadlineDays: rec.deadlineDays
          });
        }
        HC.bus.emit("contract:accepted", rec);
        return rec;
      },
      complete(s, contractId, approach) {
        const core = ensureP7(s);
        const rec = core.contracts.find((c) => c.id === contractId);
        if (!rec || rec.status !== "active") return { ok: false, reason: "Contract not active." };
        rec.status = "completed";
        rec.completedDay = s.day || 1;
        s.gold = (Number(s.gold) || 0) + rec.goldReward;
        if (HC.progression) HC.progression.awardXP(s, rec.xpReward, "contract");
        if (HC.quests) {
          const q = HC.quests.get(s, rec.id);
          while (q && q.status === "active") HC.quests.advance(s, rec.id, approach || "skill", "Contract fulfilled.");
        }
        if (HC.npcs) HC.npcs.setTrust(s, rec.giver, 1.5, `Completed: ${rec.title}`);
        HC.bus.emit("contract:completed", rec);
        return { ok: true, contract: rec };
      }
    };

    /* ---------------- FACTION TERRITORY ---------------- */
    const territory = {
      FACTIONS,
      ensure: ensureP7,
      controller(s, place) {
        const core = ensureP7(s);
        const scores = core.territory[place];
        if (!scores) return DEFAULT_CONTROLLERS[place] || "wardens";
        let best = FACTIONS[0];
        let bestVal = -Infinity;
        FACTIONS.forEach((f) => {
          const v = Number(scores[f]) || 0;
          if (v > bestVal) { bestVal = v; best = f; }
        });
        return best;
      },
      shift(s, place, factionId, delta, reason) {
        const core = ensureP7(s);
        if (!FACTIONS.includes(factionId)) return null;
        if (!core.territory[place]) core.territory[place] = { wardens: 0, conclave: 0, tidebound: 0, freefolk: 0 };
        const prevCtrl = this.controller(s, place);
        core.territory[place][factionId] = Math.max(0, (core.territory[place][factionId] || 0) + (Number(delta) || 0));
        const nextCtrl = this.controller(s, place);
        const flipped = prevCtrl !== nextCtrl;
        if (flipped && HC.flags) {
          HC.flags.set(s, `territory:${slug(place)}:${nextCtrl}`, {
            type: "territory_flip",
            value: nextCtrl,
            tags: ["territory", slug(place), nextCtrl]
          });
        }
        HC.bus.emit("territory:shifted", { place, faction: factionId, delta, controller: nextCtrl, flipped, reason: reason || "" });
        return { place, controller: nextCtrl, flipped, scores: Object.assign({}, core.territory[place]) };
      }
    };

    /* ---------------- CAMPFIRE VIGNETTES ---------------- */
    const vignettes = {
      generate(s, dest) {
        const weather = s && s.world ? s.world.weather : "Clear";
        const spared = HC.flags ? HC.flags.query(s, (f) => f.type === "spared") : [];
        const comps = (s && s.core && s.core.companions) ? Object.keys(s.core.companions).filter((k) => s.core.companions[k].status === "active") : [];
        if (spared.length && weather !== "Storm") {
          return { type: "memory", title: "Embers of Mercy", text: `By the campfire on the road to ${dest || "your next stop"}, you recall sparing ${spared[0].key.replace(/^spared:/, "")}.` };
        }
        if (comps.length >= 2) {
          return { type: "banter", title: "Quiet Watch", text: `${comps[0]} and ${comps[1]} trade stories over the fire while keeping watch beneath ${weather.toLowerCase()} skies.` };
        }
        if (weather === "Storm" || weather === "Rain") {
          return { type: "weather", title: "Wet Cloaks", text: `Rain hisses at the edge of the camp; shelter keeps the frost at bay.` };
        }
        return { type: "calm", title: "Clear Road", text: `Stars crowd above the trail. The night passes uneventfully.` };
      }
    };

    /* ---------------- PERSONALIZED EPILOGUE ---------------- */
    const epilogue = {
      build(s) {
        const core = ensureP7(s);
        const regions = (HC.world && HC.world.REGIONS ? HC.world.REGIONS : Object.keys(DEFAULT_CONTROLLERS)).map((r) => ({
          place: r,
          controller: territory.controller(s, r)
        }));
        const comps = Object.entries(core.companions || {}).map(([id, c]) => ({
          id,
          loyalty: c.loyalty,
          standing: HC.companions ? HC.companions.standing(c.loyalty) : "neutral"
        }));
        const solvedThreads = Object.keys(core.solvedThreads || {});
        const sparedCount = HC.flags ? HC.flags.query(s, (f) => f.type === "spared").length : 0;
        return {
          hero: s.name || "Wanderer",
          level: s.lv || 1,
          feats: (s.core.progression && s.core.progression.feats) ? s.core.progression.feats.slice() : [],
          craftTier: HC.crafting ? HC.crafting.tierFor(s).tier : "Apprentice",
          day: s.day || 1,
          solvedThreads,
          sparedCount,
          companions: comps,
          regions
        };
      }
    };

    HC.clueBoard = clueBoard;
    HC.contracts = contracts;
    HC.territory = territory;
    HC.vignettes = vignettes;
    HC.epilogue = epilogue;

    return HC;
  }

  return attachPhase7;
});
