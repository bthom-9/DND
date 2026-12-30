/* THE HOLLOW CROWN — DATA-DRIVEN CONTENT ENGINE & SEALED VAULT LOADER
 * Allows new regions, roads, NPCs, companions, quests, dialogue nodes,
 * and hidden twists to be added as declarative JSON packs (optionally
 * base64-sealed in content/pack_vault.js so casual editing won't spoil content).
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

  function decodeBase64UTF8(b64) {
    if (!b64) return "";
    if (typeof Buffer !== "undefined") {
      return Buffer.from(b64, "base64").toString("utf8");
    }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  function attachContent(HC) {
    if (!HC || !HC.bus) return HC;

    const registry = {
      regions: new Map(),
      npcs: new Map(),
      companions: new Map(),
      quests: new Map(),
      dialogue: new Map(),
      twists: new Map(),
      roads: []
    };

    function registerPack(pack) {
      if (!pack || typeof pack !== "object") return { ok: false, counts: {} };
      const counts = { regions: 0, roads: 0, npcs: 0, companions: 0, quests: 0, dialogue: 0, twists: 0 };

      // 1. Regions
      (pack.regions || []).forEach((reg) => {
        if (!reg || !reg.name) return;
        registry.regions.set(reg.name, reg);
        if (HC.world) {
          if (!HC.world.REGIONS.includes(reg.name)) HC.world.REGIONS.push(reg.name);
          if (!HC.world.GRAPH[reg.name]) HC.world.GRAPH[reg.name] = [];
        }
        counts.regions++;
      });

      // 2. Roads (symmetric edges)
      (pack.roads || []).forEach((rd) => {
        if (!rd || !rd.from || !rd.to) return;
        registry.roads.push(rd);
        if (HC.world && HC.world.GRAPH) {
          HC.world.GRAPH[rd.from] = HC.world.GRAPH[rd.from] || [];
          HC.world.GRAPH[rd.to] = HC.world.GRAPH[rd.to] || [];
          if (!HC.world.GRAPH[rd.from].some((e) => e.to === rd.to)) {
            HC.world.GRAPH[rd.from].push({ to: rd.to, road: rd.road || "hidden track", days: rd.days || 2 });
          }
          if (!HC.world.GRAPH[rd.to].some((e) => e.to === rd.from)) {
            HC.world.GRAPH[rd.to].push({ to: rd.from, road: rd.road || "hidden track", days: rd.days || 2 });
          }
        }
        counts.roads++;
      });

      // 3. NPCs
      (pack.npcs || []).forEach((npc) => {
        if (!npc || !npc.id) return;
        registry.npcs.set(npc.id, npc);
        if (HC.NPC_DEFS && !HC.NPC_DEFS.some((n) => n.id === npc.id)) {
          HC.NPC_DEFS.push({
            id: npc.id,
            name: npc.name,
            home: npc.home || null,
            role: npc.role || "npc",
            aliases: npc.aliases || [npc.id, String(npc.name || "").toLowerCase()]
          });
        }
        counts.npcs++;
      });

      // 4. Companions
      (pack.companions || []).forEach((comp) => {
        if (!comp || !comp.id) return;
        registry.companions.set(comp.id, comp);
        if (HC.companions && HC.companions.PROFILES && !HC.companions.PROFILES[comp.id]) {
          HC.companions.PROFILES[comp.id] = {
            name: comp.name,
            home: comp.home || null,
            leans: comp.leans || {},
            values: comp.values || []
          };
        }
        counts.companions++;
      });

      // 5. Quests
      (pack.quests || []).forEach((q) => {
        if (!q || !q.id) return;
        registry.quests.set(q.id, q);
        counts.quests++;
      });

      // 6. Conditional Dialogue Nodes
      (pack.dialogue || []).forEach((d) => {
        if (!d || !d.id) return;
        registry.dialogue.set(d.id, d);
        counts.dialogue++;
      });

      // 7. Surprise Twists
      (pack.twists || []).forEach((tw) => {
        if (!tw || !tw.id) return;
        registry.twists.set(tw.id, tw);
        counts.twists++;
      });

      // 8. Optional hidden dungeon blueprints (forwarded to HC.delve, zero spoilers)
      counts.delveBlueprints = 0;
      (pack.delveBlueprints || []).forEach((bp) => {
        if (!bp || !bp.id) return;
        if (HC.delve && typeof HC.delve.registerBlueprint === "function") {
          HC.delve.registerBlueprint(bp);
        }
        counts.delveBlueprints++;
      });

      HC.bus.emit("content:pack_loaded", { id: pack.packId || "unnamed", counts });
      return { ok: true, counts };
    }

    function loadSealedVault(encoded) {
      try {
        const json = decodeBase64UTF8(encoded);
        const parsed = JSON.parse(json);
        return registerPack(parsed);
      } catch (err) {
        return { ok: false, error: "Vault decode failed." };
      }
    }

    function stats() {
      return {
        regions: registry.regions.size,
        roads: registry.roads.length,
        npcs: registry.npcs.size,
        companions: registry.companions.size,
        quests: registry.quests.size,
        dialogue: registry.dialogue.size,
        twists: registry.twists.size
      };
    }

    HC.content = {
      registry,
      registerPack,
      loadSealedVault,
      stats,
      getRegion: (name) => registry.regions.get(name) || null,
      getNpc: (id) => registry.npcs.get(id) || null,
      getCompanion: (id) => registry.companions.get(id) || null,
      getQuest: (id) => registry.quests.get(id) || null,
      getDialogue: (id) => registry.dialogue.get(id) || null,
      getTwist: (id) => registry.twists.get(id) || null,
      checkTwists(s) {
        const triggered = [];
        registry.twists.forEach((tw) => {
          if (!s || !HC.flags) return;
          if (HC.flags.has(s, `twist:${tw.id}`)) return;
          if (tw.requireFlag && !HC.flags.has(s, tw.requireFlag)) return;
          if (tw.minDay && (s.day || 1) < tw.minDay) return;
          if (tw.place && s.at !== tw.place) return;
          HC.flags.set(s, `twist:${tw.id}`, { type: "twist", tags: ["twist"] });
          triggered.push({ id: tw.id, title: tw.title, text: tw.text });
        });
        return triggered;
      }
    };

    return HC;
  }

  return attachContent;
});
