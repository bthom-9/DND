/* THE HOLLOW CROWN — LIVING WORLD SIMULATION (SEASONS, SUPPLY CHAINS, WAKING CLOCK & SCARS)
 * Attaches to HC:
 *   HC.seasons     — 4-season calendar affecting weather bias, daylight & mountain passes
 *   HC.supplyChain — Export/import trade links propagating shortages downstream
 *   HC.wakingClock — Global realm threat meter (0..100) escalating world tension over time
 *   HC.scars       — Persistent prosperity/ruin state per region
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

  const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
  const DAYS_PER_SEASON = 28;

  const EXPORTS = {
    "Khaz Morun": ["ore", "iron"],
    Greyhall: ["ore", "stone"],
    Sylvaneth: ["herbs", "wood"],
    Mirewood: ["herbs", "salt"],
    "Port Gilden": ["silk", "food"],
    Saltmarrow: ["salt", "food"]
  };

  function attachWorldSim(HC) {
    if (!HC || !HC.bus) return HC;

    function ensureSim(s) {
      s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
      if (!s.core.sim || typeof s.core.sim !== "object") {
        s.core.sim = { wakingClock: 5, scars: {}, supplyStress: {} };
      }
      if (!Number.isFinite(Number(s.core.sim.wakingClock))) s.core.sim.wakingClock = 5;
      if (!s.core.sim.scars || typeof s.core.sim.scars !== "object") s.core.sim.scars = {};
      if (!s.core.sim.supplyStress || typeof s.core.sim.supplyStress !== "object") s.core.sim.supplyStress = {};
      return s.core.sim;
    }

    const seasons = {
      SEASONS,
      DAYS_PER_SEASON,
      current(s) {
        const day = Math.max(1, Number(s && s.day) || 1);
        const idx = Math.floor((day - 1) / DAYS_PER_SEASON) % 4;
        const dayOfSeason = ((day - 1) % DAYS_PER_SEASON) + 1;
        const name = SEASONS[idx];
        return {
          name,
          dayOfSeason,
          year: 1 + Math.floor((day - 1) / (DAYS_PER_SEASON * 4)),
          mountainPassHard: name === "Winter",
          stormBias: name === "Autumn" || name === "Winter" ? 0.15 : 0
        };
      }
    };

    const supplyChain = {
      EXPORTS,
      propagate(s) {
        const sim = ensureSim(s);
        const impacted = [];
        if (!HC.world || !s.world || !s.world.activeEvents) return impacted;

        Object.entries(s.world.activeEvents).forEach(([origin, ev]) => {
          if (ev.kind !== "bandits" && ev.kind !== "shortage") return;
          const exports = EXPORTS[origin] || [];
          if (!exports.length) return;
          const neighbors = (HC.world.GRAPH[origin] || []).map((e) => e.to);
          neighbors.forEach((town) => {
            sim.supplyStress[town] = Math.min(5, (sim.supplyStress[town] || 0) + 1);
            impacted.push({ from: origin, to: town, goods: exports, stress: sim.supplyStress[town] });
          });
        });
        return impacted;
      },
      pricePenalty(s, place) {
        const sim = ensureSim(s);
        const stress = Number(sim.supplyStress[place]) || 0;
        return 1 + Math.min(0.4, stress * 0.08);
      }
    };

    const wakingClock = {
      value(s) {
        return Math.max(0, Math.min(100, Number(ensureSim(s).wakingClock) || 0));
      },
      advance(s, delta, reason) {
        const sim = ensureSim(s);
        sim.wakingClock = Math.max(0, Math.min(100, sim.wakingClock + (Number(delta) || 0)));
        const stage = sim.wakingClock >= 75 ? "Awakening" : (sim.wakingClock >= 45 ? "Omens" : (sim.wakingClock >= 20 ? "Stirring" : "Dormant"));
        HC.bus.emit("waking:changed", { value: sim.wakingClock, stage, reason: reason || "" });
        return { value: sim.wakingClock, stage };
      },
      stage(s) {
        const v = this.value(s);
        return v >= 75 ? "Awakening" : (v >= 45 ? "Omens" : (v >= 20 ? "Stirring" : "Dormant"));
      }
    };

    const scars = {
      adjust(s, place, delta) {
        const sim = ensureSim(s);
        sim.scars[place] = Math.max(-5, Math.min(5, (sim.scars[place] || 0) + (Number(delta) || 0)));
        return sim.scars[place];
      },
      status(s, place) {
        const val = ensureSim(s).scars[place] || 0;
        if (val >= 2) return "Flourishing";
        if (val <= -2) return "Scarred";
        return "Stable";
      }
    };

    HC.seasons = seasons;
    HC.supplyChain = supplyChain;
    HC.wakingClock = wakingClock;
    HC.scars = scars;

    HC.bus.on("world:day_ticked", () => {
      const liveS = (typeof S !== "undefined" && S) ? S : ((typeof globalThis !== "undefined" && globalThis.S) ? globalThis.S : null);
      if (!liveS) return;
      supplyChain.propagate(liveS);
      wakingClock.advance(liveS, 0.5, "Passage of time");
    });

    return HC;
  }

  return attachWorldSim;
});
