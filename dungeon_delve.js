/* THE HOLLOW CROWN — MULTITOOL DUNGEON DELVE ENGINE (v2)
 * Procedural branching DAG dungeons with:
 *   - Phase 1: Real combat handoff (S.fight), stalking patrol AI, darkness penalty
 *   - Phase 2: Stat-backed skill checks, tool combos (snare/chalk/secret), town restock
 *   - Phase 3: 4 puzzle archetypes, secret corridors, biome relics, HC.scars integration
 *   - Phase 4: Biome SVG vignette headers scaled by light, audio tension hook,
 *              and sealed-vault blueprint registration API (zero-spoiler safe)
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

  const BIOMES = {
    barrow: {
      label: "Sunken Barrow",
      atmosphere: "Damp limestone, bone-dust, and iron-bound coffers.",
      foes: ["Barrow Wight", "Crypt Stalker", "Skeletal Sentry", "Ossuary Hound"],
      boss: "The Crownless Warden",
      relic: "Signet of the Cold Mound",
      palette: { bg: "#151412", stone: "#2c2924", accent: "#a89878", glow: "#d99e4e" }
    },
    ruin: {
      label: "Crumbled Watchtower",
      atmosphere: "Shattered masonry, soot-stained lintels, and whistling drafts.",
      foes: ["Ruin Raider", "Ash-Cloaked Scout", "Ironjaw Brigand", "Soot Golem"],
      boss: "Captain of the Broken Standard",
      relic: "Charter of the Ash Watch",
      palette: { bg: "#181312", stone: "#362825", accent: "#c77d52", glow: "#f0a04b" }
    },
    cavern: {
      label: "Deep Limestone Cavern",
      atmosphere: "Echoing drips, razor shale, and luminous cave moss.",
      foes: ["Shale Lurker", "Spore Crawler", "Tunnel Stalker", "Pale Wyrmling"],
      boss: "The Blind Matriarch",
      relic: "Phosphor Fang Pendant",
      palette: { bg: "#0e1516", stone: "#1f3033", accent: "#62b5b0", glow: "#8ce0c5" }
    },
    sanctum: {
      label: "Flooded Sanctum",
      atmosphere: "Waist-deep black water, brass censers, and cracked mosaics.",
      foes: ["Drowned Acolyte", "Censer Zealot", "Tide-Bound Guard", "Salt Shade"],
      boss: "Prelate of the Sunken Bell",
      relic: "Censer of Still Tides",
      palette: { bg: "#0d131a", stone: "#1e2a38", accent: "#6d98c4", glow: "#c9b36b" }
    }
  };

  const PUZZLE_ARCHETYPES = [
    { id: "pressure_plates", title: "Sunken Flagstones", clue: "Three worn stones bear crescent scuffs.", dc: 12 },
    { id: "rune_dial",       title: "Brass Glyph Dial",  clue: "Concentric rings must align to the hollow crown.", dc: 12 },
    { id: "floodgate_levers",title: "Counterweight Valves", clue: "Two iron levers groan against rising dark water.", dc: 11 },
    { id: "mirror_beam",     title: "Sooted Mirrors",    clue: "Tarnished glass angles faint shaft-light toward a seal.", dc: 13 }
  ];

  const ROOM_TEMPLATES = {
    entrance: { icon: "⌂", label: "Threshold",        desc: "Cold air drifts from the exit behind you. You can extract your haul safely from here." },
    skirmish: { icon: "⚔", label: "Watchpost",        desc: "Fresh bootprints and old blood cross the floor. Something guards the way ahead." },
    trap:     { icon: "△", label: "Rigged Passage",   desc: "Hairline tension wires vanish into dust beside corroded floor plates." },
    puzzle:   { icon: "◈", label: "Seal Chamber",     desc: "Weathered mechanisms guard an inner cache. Chalk or keen wit makes it safer." },
    shrine:   { icon: "✦", label: "Forgotten Shrine", desc: "A cracked altar still hums faintly beneath layers of wax and soot." },
    camp:     { icon: "☾", label: "Dry Alcove",       desc: "A sheltered pocket behind fallen stone. Quiet enough to tend wounds or slip back out." },
    vault:    { icon: "▣", label: "Sealed Vault",     desc: "An iron-banded door resists the draft. Heavy wealth rests beyond." },
    boss:     { icon: "♛", label: "Inner Sanctum",    desc: "The air turns thick and silent. The master of this place awaits." }
  };

  const TOOL_COSTS = {
    torch: 4,
    lockpick: 6,
    crowbar: 10,
    chalk: 2,
    rope: 5
  };

  const RELIC_STATS = {
    "Signet of the Cold Mound": { blessing: "+1 AC in dark rooms", curse: "-1 reaction warmth in towns" },
    "Charter of the Ash Watch": { blessing: "+2 Crowbar checks", curse: "+4 noise when forcing doors" },
    "Phosphor Fang Pendant":    { blessing: "Soft moss glow (-3 light drain)", curse: "-1 stealth vs cavern foes" },
    "Censer of Still Tides":    { blessing: "Shrines restore +4 bonus HP", curse: "Waterlogged packs weigh +2 lb" }
  };

  const DEFAULT_TOOLS = {
    torch: 3,
    lockpick: 3,
    crowbar: 2,
    chalk: 4,
    rope: 2
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || "hollow-crown");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureCore(s) {
    s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
    return s.core;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function statMod(s, idx) {
    const val = (s && Array.isArray(s.st) && Number.isFinite(s.st[idx])) ? s.st[idx] : 12;
    return Math.floor((val - 10) / 2);
  }

  function rollD20(rng) {
    return 1 + Math.floor((rng ? rng() : Math.random()) * 20);
  }

  function attachDelve(HC) {
    if (!HC || !HC.bus) return HC;

    const blueprints = new Map();

    function registerBlueprint(bp) {
      if (!bp || !bp.id) return false;
      blueprints.set(bp.id, bp);
      return true;
    }

    function generateGraph(seed, biomeKey, tiers) {
      const rng = mulberry32(hashStr(seed));
      const numTiers = clamp(Number(tiers) || 4, 3, 6);
      const biome = BIOMES[biomeKey] || BIOMES.barrow;
      const nodes = [];
      const edges = [];
      const byTier = [];
      const midPool = ["skirmish", "trap", "puzzle", "shrine", "vault", "camp"];

      for (let t = 0; t <= numTiers; t++) {
        const tierNodes = [];
        const count = (t === 0 || t === numTiers) ? 1 : (rng() < 0.45 ? 3 : 2);
        for (let i = 0; i < count; i++) {
          let kind = "skirmish";
          if (t === 0) kind = "entrance";
          else if (t === numTiers) kind = "boss";
          else if (t === numTiers - 1 && i === 0) kind = "camp";
          else kind = pick(rng, midPool);

          const id = `r_${t}_${i}`;
          const tpl = ROOM_TEMPLATES[kind];
          const locked = kind === "vault" || (kind === "puzzle" && rng() < 0.4);
          const trapActive = kind === "trap" || (kind === "vault" && rng() < 0.35);
          const foeName = kind === "boss" ? biome.boss : (kind === "skirmish" ? pick(rng, biome.foes) : null);
          const puzzle = kind === "puzzle" ? pick(rng, PUZZLE_ARCHETYPES) : null;

          nodes.push({
            id,
            tier: t,
            lane: i,
            lanesInTier: count,
            kind,
            label: puzzle ? `${tpl.label}: ${puzzle.title}` : tpl.label,
            icon: tpl.icon,
            desc: puzzle ? `${tpl.desc} ${puzzle.clue}` : tpl.desc,
            puzzleId: puzzle ? puzzle.id : null,
            puzzleDc: puzzle ? puzzle.dc : 0,
            foeName,
            visited: t === 0,
            cleared: t === 0,
            marked: false,
            snared: false,
            locked,
            trapActive,
            secretFound: false,
            lootGold: kind === "boss" ? 95 + Math.floor(rng() * 55)
              : kind === "vault" ? 55 + Math.floor(rng() * 40)
              : kind === "skirmish" ? 18 + Math.floor(rng() * 20)
              : kind === "puzzle" ? 25 + Math.floor(rng() * 20)
              : 0,
            xpReward: kind === "boss" ? 220 : kind === "skirmish" ? 65 : kind === "puzzle" ? 55 : kind === "trap" ? 35 : 0
          });
          tierNodes.push(id);
        }
        byTier.push(tierNodes);
      }

      for (let t = 0; t < numTiers; t++) {
        const cur = byTier[t];
        const nxt = byTier[t + 1];
        const incoming = new Set();

        cur.forEach((cid, ci) => {
          const targetIdx = Math.min(nxt.length - 1, Math.floor((ci / cur.length) * nxt.length));
          const tid = nxt[targetIdx];
          edges.push([cid, tid]);
          incoming.add(tid);
          if (nxt.length > 1 && rng() < 0.65) {
            const altIdx = (targetIdx + 1) % nxt.length;
            const aid = nxt[altIdx];
            if (!edges.some((e) => e[0] === cid && e[1] === aid)) {
              edges.push([cid, aid]);
              incoming.add(aid);
            }
          }
        });

        nxt.forEach((nid, ni) => {
          if (!incoming.has(nid)) {
            const fallback = cur[Math.min(cur.length - 1, ni)];
            edges.push([fallback, nid]);
          }
        });
      }

      return { nodes, edges };
    }

    function getNode(delve, id) {
      if (!delve || !Array.isArray(delve.nodes)) return null;
      return delve.nodes.find((n) => n.id === id) || null;
    }

    function adjacentIds(delve, nodeId) {
      if (!delve || !Array.isArray(delve.edges)) return [];
      const out = new Set();
      delve.edges.forEach(([a, b]) => {
        if (a === nodeId) out.add(b);
        if (b === nodeId) out.add(a);
      });
      return Array.from(out);
    }

    function syncAudioTension(delve) {
      if (!delve || !HC.audio || typeof HC.audio.setMood !== "function") return;
      if (delve.noise >= 60 || (delve.patrol && delve.patrol.active && delve.patrol.nodeId === delve.currentId)) {
        HC.audio.setMood("danger");
      } else if (delve.light <= 20) {
        HC.audio.setMood("tense");
      } else {
        HC.audio.setMood("dungeon");
      }
    }

    function isEntranceDiscovered(s, place) {
      if (!s) return false;
      const key = String(place || s.at || "");
      return Array.isArray(s.discoveredDelves) && s.discoveredDelves.includes(key);
    }

    function discoverEntrance(s, place) {
      if (!s) return { ok: false, error: "No active character." };
      const key = String(place || s.at || "");
      if (!key) return { ok: false, error: "No location is selected." };
      s.discoveredDelves = Array.isArray(s.discoveredDelves) ? s.discoveredDelves : [];
      const alreadyKnown = s.discoveredDelves.includes(key);
      if (!alreadyKnown) s.discoveredDelves.push(key);
      return { ok: true, place: key, alreadyKnown };
    }

    function start(s, opts) {
      const core = ensureCore(s);
      // An active delve is the player's sole current location; never silently replace it.
      if (core.delve && core.delve.active) return core.delve;
      const o = opts || {};
      const bp = o.blueprintId ? blueprints.get(o.blueprintId) : null;
      const place = (bp && bp.place) || o.place || s.at || "Emberford";
      const biomeKey = (bp && bp.biome && BIOMES[bp.biome]) ? bp.biome
        : (o.biome && BIOMES[o.biome] ? o.biome : ["barrow", "ruin", "cavern", "sanctum"][hashStr(place + (s.day || 1)) % 4]);
      const seed = (bp && bp.seed) || o.seed || `${place}:${s.day || 1}:${Date.now()}`;
      const generated = (bp && Array.isArray(bp.nodes) && Array.isArray(bp.edges))
        ? { nodes: JSON.parse(JSON.stringify(bp.nodes)), edges: JSON.parse(JSON.stringify(bp.edges)) }
        : generateGraph(seed, biomeKey, o.tiers || 4);

      const bossNode = generated.nodes.find((n) => n.kind === "boss") || generated.nodes[generated.nodes.length - 1];

      const delve = {
        active: true,
        id: `delve_${hashStr(seed)}`,
        seed: String(seed),
        place,
        biome: biomeKey,
        biomeLabel: (bp && bp.title) || BIOMES[biomeKey].label,
        atmosphere: (bp && bp.atmosphere) || BIOMES[biomeKey].atmosphere,
        currentId: generated.nodes[0].id,
        light: 100,
        noise: 0,
        inDarkness: false,
        haulGold: 0,
        haulXp: 0,
        haulClues: 0,
        haulRelics: [],
        tools: Object.assign({}, DEFAULT_TOOLS, core.delveTools || {}, o.tools || {}),
        patrol: {
          active: false,
          name: BIOMES[biomeKey].foes[0] + " Patrol",
          nodeId: bossNode ? bossNode.id : null,
          hp: 18
        },
        nodes: generated.nodes,
        edges: generated.edges,
        secretEdges: [],
        log: [`Descended into the ${(bp && bp.title) || BIOMES[biomeKey].label} near ${place}.`]
      };

      core.delve = delve;
      syncAudioTension(delve);
      HC.bus.emit("delve:started", { id: delve.id, biome: biomeKey, place, rooms: delve.nodes.length });
      return delve;
    }

    function currentLocationLabel(s) {
      const delve = s && s.core && s.core.delve;
      if (!delve || !delve.active) return String((s && s.at) || "Unknown location");
      const room = getNode(delve, delve.currentId);
      return (delve.biomeLabel || "Dungeon") + " — " + (room ? room.label : "Underground");
    }

    function pushLog(delve, msg) {
      delve.log.push(msg);
      if (delve.log.length > 10) delve.log = delve.log.slice(-10);
    }

    function stepPatrol(delve) {
      if (!delve) return null;
      if (delve.noise >= 60 && !delve.patrol.active) {
        delve.patrol.active = true;
        pushLog(delve, `Echoes draw a ${delve.patrol.name} into the corridors!`);
      }
      if (!delve.patrol.active || !delve.patrol.nodeId) return null;
      if (delve.patrol.nodeId === delve.currentId) return "patrol_ambush";

      // BFS shortest step toward player
      const start = delve.patrol.nodeId;
      const goal = delve.currentId;
      const q = [[start]];
      const seen = new Set([start]);
      let nextStep = null;

      while (q.length) {
        const path = q.shift();
        const cur = path[path.length - 1];
        if (cur === goal) {
          nextStep = path.length > 1 ? path[1] : cur;
          break;
        }
        adjacentIds(delve, cur).forEach((nid) => {
          if (!seen.has(nid)) {
            seen.add(nid);
            q.push(path.concat(nid));
          }
        });
      }

      if (nextStep) {
        const nextNode = getNode(delve, nextStep);
        if (nextNode && nextNode.snared) {
          nextNode.snared = false;
          delve.patrol.hp = Math.max(0, delve.patrol.hp - 8);
          delve.noise = clamp(delve.noise - 10, 0, 100);
          pushLog(delve, `Your rope snare catches the ${delve.patrol.name} (-8 patrol HP, delayed)!`);
          return "patrol_snared";
        }
        delve.patrol.nodeId = nextStep;
        if (nextStep === delve.currentId) {
          pushLog(delve, `The ${delve.patrol.name} bursts into your chamber!`);
          return "patrol_ambush";
        }
      }
      return null;
    }

    function moveTo(s, targetId) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const adj = adjacentIds(delve, delve.currentId);
      if (!adj.includes(targetId)) return { ok: false, error: "That chamber is not reachable from here." };
      const target = getNode(delve, targetId);
      if (!target) return { ok: false, error: "Chamber not found." };

      const baseLightCost = target.marked ? 6 : 12;
      const lightMod = (HC.stats && typeof HC.stats.lightDrainMod === 'function') ? HC.stats.lightDrainMod(s) : 0;
      const lightCost = Math.max(2, baseLightCost + lightMod);
      delve.light = clamp(delve.light - lightCost, 0, 100);
      delve.inDarkness = delve.light <= 15;
      delve.currentId = targetId;
      target.visited = true;

      let event = null;
      if (delve.inDarkness && !target.cleared && Math.random() < 0.45) {
        delve.noise = clamp(delve.noise + 15, 0, 100);
        event = "darkness_ambush";
        pushLog(delve, `Pitch darkness closes in inside ${target.label}. You stumble (+15 noise).`);
      } else {
        pushLog(delve, `Entered ${target.label}${target.marked ? " (chalk-marked path)" : ""}.`);
      }

      if (target.trapActive && !target.cleared) {
        event = "trap_warning";
        pushLog(delve, "Warning: rigging is still live here. Use Lockpick or Rope before looting.");
      }

      const patrolEvt = stepPatrol(delve);
      if (patrolEvt) event = patrolEvt;

      syncAudioTension(delve);
      HC.bus.emit("delve:entered", { id: delve.id, roomId: target.id, kind: target.kind, light: delve.light, noise: delve.noise, event });
      return { ok: true, room: target, event, light: delve.light, noise: delve.noise, inDarkness: delve.inDarkness };
    }

    function useTool(s, tool, opts) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const room = getNode(delve, delve.currentId);
      if (!room) return { ok: false, error: "Invalid room." };
      if (!Object.prototype.hasOwnProperty.call(delve.tools, tool)) {
        return { ok: false, error: "Unknown tool." };
      }
      if (delve.tools[tool] <= 0) {
        return { ok: false, error: `Out of ${tool}.` };
      }

      const o = opts || {};
      const roll = Number.isFinite(o.roll) ? o.roll : rollD20();
      const darkPen = delve.inDarkness ? -2 : 0;

      delve.tools[tool]--;
      let outcome = "";
      let success = true;

      if (tool === "torch") {
        delve.light = clamp(delve.light + 45, 0, 100);
        delve.inDarkness = delve.light <= 15;
        if (!room.secretFound) {
          room.secretFound = true;
          room.lootGold += 18;
          // Hidden secret corridor shortcut discovery when further than tier 0
          const bossNode = delve.nodes.find((n) => n.kind === "boss");
          if (bossNode && room.tier === Math.max(1, bossNode.tier - 1) && !delve.edges.some((e) => (e[0] === room.id && e[1] === bossNode.id))) {
            delve.edges.push([room.id, bossNode.id]);
            delve.secretEdges.push([room.id, bossNode.id]);
            outcome = "Fresh flame (+45 light) exposes a hidden passage toward the Inner Sanctum and a coin cache (+18 gp)!";
          } else {
            outcome = "Fresh flame (+45 light) reveals a tucked coin pouch (+18 gp potential).";
          }
        } else {
          outcome = "Fresh flame pushes back the gloom (+45 light).";
        }
      } else if (tool === "lockpick") {
        const total = roll + statMod(s, 1) + darkPen; // DEX
        const dc = room.kind === "vault" ? 13 : 11;
        if (room.trapActive) {
          if (total >= dc) {
            room.trapActive = false;
            outcome = `DEX check ${total} vs ${dc}: quietly disarmed the tension wire.`;
          } else {
            delve.noise = clamp(delve.noise + 8, 0, 100);
            success = false;
            outcome = `DEX check ${total} vs ${dc}: the pick slips (+8 noise), trap still live.`;
          }
        } else if (room.locked) {
          if (total >= dc) {
            room.locked = false;
            outcome = `DEX check ${total} vs ${dc}: tumbler clicks open silently.`;
          } else if (total >= dc - 3) {
            room.locked = false;
            delve.noise = clamp(delve.noise + 7, 0, 100);
            outcome = `Partial success (${total} vs ${dc}): lock opens with a sharp scrape (+7 noise).`;
          } else {
            success = false;
            delve.noise = clamp(delve.noise + 6, 0, 100);
            outcome = `DEX check ${total} vs ${dc}: pick jams briefly (+6 noise), still locked.`;
          }
        } else {
          outcome = "Nothing here needs picking.";
        }
      } else if (tool === "crowbar") {
        const total = roll + statMod(s, 0); // STR
        if (room.locked) {
          room.locked = false;
          delve.noise = clamp(delve.noise + 18, 0, 100);
          outcome = `STR check ${total}: iron snaps free! The lock yields (+18 noise).`;
        } else if (room.trapActive) {
          room.trapActive = false;
          delve.noise = clamp(delve.noise + 22, 0, 100);
          outcome = `STR check ${total}: smashed the trigger plate safely (+22 noise).`;
        } else {
          delve.noise = clamp(delve.noise + 12, 0, 100);
          outcome = "Pried loose stonework, only rubble (+12 noise).";
        }
      } else if (tool === "chalk") {
        room.marked = true;
        delve.noise = clamp(delve.noise - 5, 0, 100);
        if (room.kind === "puzzle" && room.puzzleDc > 0) {
          room.puzzleDc = Math.max(8, room.puzzleDc - 3);
          outcome = "Chalk-mapped the glyphs! Backtrack light halved & puzzle DC -3.";
        } else {
          outcome = "Marked safe sightlines with chalk. Backtracking here costs half light.";
        }
      } else if (tool === "rope") {
        if (room.trapActive) {
          room.trapActive = false;
          room.snared = true;
          outcome = "Rigged a line over the plates and set a patrol snare!";
        } else {
          room.snared = true;
          delve.noise = clamp(delve.noise - 8, 0, 100);
          outcome = "Anchored a quiet rappel line & patrol snare (-8 noise).";
        }
      }

      if (delve.noise >= 60) stepPatrol(delve);
      pushLog(delve, outcome);
      syncAudioTension(delve);
      HC.bus.emit("delve:tool_used", { id: delve.id, tool, success, outcome, remaining: delve.tools[tool], light: delve.light, noise: delve.noise });
      return { ok: true, tool, success, outcome, remaining: delve.tools[tool], light: delve.light, noise: delve.noise };
    }

    function startCombatEncounter(s, room, options) {
      if (!s || !room || !room.foeName) return null;
      const isBoss = room.kind === "boss";
      s.fight = {
        key: isBoss ? "boss" : "delve_foe",
        n: room.foeName,
        hp: isBoss ? 42 : 18,
        max: isBoss ? 42 : 18,
        ac: isBoss ? 14 : 12,
        atk: isBoss ? 6 : 4,
        win: `delve:${room.id}`,
        darknessPenalty: Boolean(s.core && s.core.delve && s.core.delve.inDarkness)
      };
      // Dungeon encounters enter the same initiative/action-economy lifecycle
      // as every other encounter; the dungeon only supplies encounter context.
      if (HC.combatRules && typeof HC.combatRules.beginEncounter === "function") {
        HC.combatRules.beginEncounter(s,Object.assign({},options||{},{
          enemyKey:s.fight.key,
          enemyDex:isBoss?1:2,
          enemyStats:[room.foeName,s.fight.hp,s.fight.ac,s.fight.atk,1,6,0,isBoss?220:65]
        }));
      }
      return s.fight;
    }

    function resolveRoom(s, opts) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const room = getNode(delve, delve.currentId);
      if (!room) return { ok: false, error: "Invalid room." };
      if (room.cleared) return { ok: false, error: "Chamber already cleared." };
      if (room.locked) return { ok: false, error: "Locked — use Lockpick or Crowbar first." };

      const o = opts || {};
      const roll = Number.isFinite(o.roll) ? o.roll : rollD20();
      let hpDelta = 0;
      let msg = "";

      if (o.launchFight && (room.kind === "skirmish" || room.kind === "boss")) {
        const fight = startCombatEncounter(s, room);
        pushLog(delve, `Engaged ${room.foeName}!`);
        return { ok: true, combatStarted: true, fight, room };
      }

      if (room.trapActive) {
        hpDelta = -6;
        room.trapActive = false;
        delve.noise = clamp(delve.noise + 16, 0, 100);
        msg = "You trigger the live rigging (-6 HP, +16 noise) while forcing through.";
      } else if (room.kind === "puzzle") {
        const total = roll + statMod(s, 3) + (delve.inDarkness ? -2 : 0); // INT
        const dc = room.puzzleDc || 12;
        if (total >= dc || o.force) {
          delve.haulGold += room.lootGold;
          delve.haulXp += room.xpReward;
          delve.haulClues += 1;
          msg = `Solved ${room.label} (INT ${total} vs ${dc})! Hauled +${room.lootGold} gp, +${room.xpReward} XP, and a clue.`;
        } else {
          delve.noise = clamp(delve.noise + 8, 0, 100);
          pushLog(delve, `Mechanism resists (INT ${total} vs ${dc}, +8 noise). Try Chalk or another attempt.`);
          return { ok: false, retryable: true, error: `Check ${total} vs DC ${dc} failed.`, noise: delve.noise };
        }
      } else if (room.kind === "shrine") {
        const total = roll + statMod(s, 4); // WIS
        const bless = total >= 11 ? 12 : 8;
        hpDelta = bless;
        delve.light = clamp(delve.light + (total >= 11 ? 25 : 15), 0, 100);
        delve.noise = clamp(delve.noise - 10, 0, 100);
        msg = `The shrine answers (WIS ${total}): +${bless} HP, light restored, -10 noise.`;
      } else if (room.kind === "camp") {
        hpDelta = 10;
        delve.noise = clamp(delve.noise - 20, 0, 100);
        msg = "You bandage up and catch your breath in the dry alcove (+10 HP, -20 noise).";
      } else if (room.kind === "boss") {
        const relic = (BIOMES[delve.biome] && BIOMES[delve.biome].relic) || "Ancient Relic";
        delve.haulGold += room.lootGold;
        delve.haulXp += room.xpReward;
        delve.haulClues += 1;
        if (!delve.haulRelics.includes(relic)) delve.haulRelics.push(relic);
        delve.noise = clamp(delve.noise + 20, 0, 100);
        msg = `Victory over ${room.foeName}! Claimed ${room.lootGold} gp, ${room.xpReward} XP, a clue, and ${relic}.`;
      } else {
        delve.haulGold += room.lootGold;
        delve.haulXp += room.xpReward;
        if (room.kind === "skirmish") delve.noise = clamp(delve.noise + 12, 0, 100);
        msg = `Cleared ${room.label}. Hauled +${room.lootGold} gp${room.xpReward ? ` and +${room.xpReward} XP` : ""}.`;
      }

      if (hpDelta !== 0 && Number.isFinite(Number(s.hp))) {
        const maxHp = Number(s.max) || Number(s.hp);
        s.hp = clamp(Number(s.hp) + hpDelta, 1, maxHp);
      }

      room.cleared = true;
      pushLog(delve, msg);
      syncAudioTension(delve);
      if (room.kind === "boss") {
        if (HC.scars && typeof HC.scars.adjust === "function") HC.scars.adjust(s, delve.place, 1);
        ensureCore(s).clearedDelves = ensureCore(s).clearedDelves || {};
        ensureCore(s).clearedDelves[delve.place] = s.day || 1;
        if (Array.isArray(s.discoveries)) s.discoveries.push(`${delve.biome} clue recovered at ${delve.place}`);
        HC.bus.emit("delve:cleared", { id: delve.id, biome: delve.biome, gold: delve.haulGold, xp: delve.haulXp, relics: delve.haulRelics.slice() });
      }
      return { ok: true, room, msg, hpDelta, haulGold: delve.haulGold, haulXp: delve.haulXp };
    }

    function canExtract(delve) {
      if (!delve || !delve.active) return false;
      const room = getNode(delve, delve.currentId);
      return Boolean(room && (room.kind === "entrance" || room.kind === "camp" || (room.kind === "boss" && room.cleared)));
    }

    function extract(s) {
      const core = ensureCore(s);
      const delve = core.delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      if (!canExtract(delve)) {
        return { ok: false, error: "Return to the Threshold, a Dry Alcove, or clear the Inner Sanctum to extract safely." };
      }

      const gold = delve.haulGold;
      const xpGain = delve.haulXp;
      const clues = delve.haulClues;
      const relics = delve.haulRelics.slice();

      s.gold = (Number(s.gold) || 0) + gold;
      if (typeof s.xp === "number") s.xp += xpGain;
      if (Array.isArray(s.items)) {
        relics.forEach((r) => { if (!s.items.includes(r)) s.items.push(r); });
      }
      core.delveTools = Object.assign({}, delve.tools);
      core.bankedRelics = Array.from(new Set([...(core.bankedRelics || []), ...relics]));
      core.delveRelics = core.delveRelics || {};
      relics.forEach((r) => { if (RELIC_STATS[r]) core.delveRelics[r] = RELIC_STATS[r]; });

      if (Array.isArray(s.journal)) {
        s.journal.push(`Day ${s.day || 1}: Extracted from ${delve.biomeLabel} near ${delve.place} (+${gold} gp, +${xpGain} XP${clues ? `, ${clues} clue(s)` : ""}${relics.length ? `, relic: ${relics.join(", ")}` : ""}).`);
      }

      delve.active = false;
      HC.bus.emit("delve:extracted", { id: delve.id, gold, xp: xpGain, clues, relics });
      return { ok: true, gold, xp: xpGain, clues, relics };
    }

    function restockTools(s, tool, qty) {
      const core = ensureCore(s);
      const amount = Math.max(1, Number(qty) || 1);
      if (!Object.prototype.hasOwnProperty.call(TOOL_COSTS, tool)) {
        return { ok: false, error: "Unknown delve tool." };
      }
      const totalCost = TOOL_COSTS[tool] * amount;
      if ((Number(s.gold) || 0) < totalCost) {
        return { ok: false, error: "Not enough gold." };
      }
      s.gold -= totalCost;
      core.delveTools = Object.assign({}, DEFAULT_TOOLS, core.delveTools || {});
      core.delveTools[tool] = (core.delveTools[tool] || 0) + amount;
      if (core.delve && core.delve.active) {
        core.delve.tools[tool] = (core.delve.tools[tool] || 0) + amount;
      }
      return { ok: true, tool, qty: amount, cost: totalCost, total: core.delveTools[tool] };
    }

    function renderRoomVignette(delve, room) {
      const pal = (BIOMES[delve.biome] || BIOMES.barrow).palette;
      const glowOpacity = (0.12 + (delve.light / 100) * 0.45).toFixed(2);
      const water = delve.biome === "sanctum"
        ? `<rect x="0" y="38" width="340" height="14" fill="#18324a" opacity="0.72"/><line x1="20" y1="42" x2="120" y2="42" stroke="#6d98c4" stroke-width="1" opacity="0.45"/>`
        : "";
      return `<svg viewBox="0 0 340 52" width="100%" role="img" aria-label="${esc(delve.biomeLabel)} vignette" style="border-radius:6px;margin-bottom:4px;display:block">
        <defs><radialGradient id="hcDelveGlow" cx="50%" cy="62%" r="45%"><stop offset="0%" stop-color="${pal.glow}" stop-opacity="${glowOpacity}"><animate attributeName="stop-opacity" values="${glowOpacity};${Math.max(0.08, glowOpacity - 0.1).toFixed(2)};${glowOpacity}" dur="3.4s" repeatCount="indefinite"/></stop><stop offset="100%" stop-color="${pal.bg}" stop-opacity="0"/></radialGradient></defs>
        <rect width="340" height="52" fill="${pal.bg}"/>
        <path d="M0,52 L0,20 Q85,2 170,18 Q255,2 340,20 L340,52 Z" fill="${pal.stone}" opacity="0.85"/>
        <rect x="0" y="0" width="340" height="52" fill="url(#hcDelveGlow)"/>
        ${water}
        <text x="12" y="32" font-size="13" fill="${pal.accent}">${esc(room ? room.icon : "⌂")}</text>
        <text x="32" y="31" font-size="11" fill="#ece2cc" opacity="0.9">${esc(delve.biomeLabel)} · ${esc(room ? room.label : "")}</text>
      </svg>`;
    }

    function renderSvg(delve) {
      const maxTier = Math.max(...delve.nodes.map((n) => n.tier), 1);
      const W = 420, H = 220;
      const xFor = (n) => 34 + Math.round((n.tier / maxTier) * (W - 68));
      const yFor = (n) => n.lanesInTier === 1 ? Math.round(H / 2) : 34 + Math.round((n.lane / (n.lanesInTier - 1)) * (H - 68));
      const adj = new Set(adjacentIds(delve, delve.currentId));
      const isVisible = (n) => n.visited || n.id === delve.currentId || adj.has(n.id);
      const octagon = (x, y, r) => [[x-r*.45,y-r],[x+r*.45,y-r],[x+r,y-r*.45],[x+r,y+r*.45],[x+r*.45,y+r],[x-r*.45,y+r],[x-r,y+r*.45],[x-r,y-r*.45]].map((p)=>p.join(',')).join(' ');
      let svg = `<svg data-hc-delve-map="1" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Exploration map showing the current chamber and known connected chambers" style="display:block;background:#101713;border:1px solid #66543a;border-radius:10px;margin:8px 0;overflow:visible">` +
        `<defs><linearGradient id="hcDelveStone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#354139"/><stop offset=".55" stop-color="#1d2922"/><stop offset="1" stop-color="#111813"/></linearGradient><radialGradient id="hcDelveCurrent"><stop offset="0" stop-color="#f1c66f" stop-opacity=".34"/><stop offset="1" stop-color="#f1c66f" stop-opacity="0"/></radialGradient><pattern id="hcDelveGrid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#d4c69b" stroke-opacity=".045" stroke-width="1"/></pattern></defs>` +
        `<rect width="${W}" height="${H}" rx="9" fill="url(#hcDelveStone)"/><rect width="${W}" height="${H}" rx="9" fill="url(#hcDelveGrid)"/><path d="M12 18H408M12 202H408" stroke="#c8a35d" stroke-opacity=".18" stroke-dasharray="2 7"/>`;
      delve.edges.forEach(([aId, bId]) => {
        const a = getNode(delve, aId), b = getNode(delve, bId);
        if (!a || !b || (!isVisible(a) && !isVisible(b))) return;
        const lit = a.visited && b.visited;
        const secret = (delve.secretEdges || []).some((e) => e[0] === aId && e[1] === bId);
        const stroke = secret ? '#79c6a7' : (lit ? '#d2a95f' : '#7b806d');
        svg += `<path d="M${xFor(a)} ${yFor(a)} L${xFor(b)} ${yFor(b)}" fill="none" stroke="#080d0a" stroke-width="7" stroke-linecap="round" opacity=".65"/>`;
        svg += `<path d="M${xFor(a)} ${yFor(a)} L${xFor(b)} ${yFor(b)}" fill="none" stroke="${stroke}" stroke-width="${lit ? 3 : 2}" stroke-linecap="round" stroke-dasharray="${lit ? 'none' : '5 5'}" opacity="${lit ? '.95' : '.62'}"/>`;
      });
      delve.nodes.forEach((n) => {
        if (!isVisible(n)) return;
        const x=xFor(n), y=yFor(n), cur=n.id===delve.currentId, reach=adj.has(n.id);
        const hasPatrol=Boolean(delve.patrol&&delve.patrol.active&&delve.patrol.nodeId===n.id);
        const fill=cur?'#c59a50':(n.cleared?'#344b3b':'#202a24');
        const stroke=hasPatrol?'#e16c62':(cur?'#ffe0a0':(reach?'#d6b36d':'#65715e'));
        const glyph=hasPatrol?'!':(n.visited?n.icon:'?');
        if(cur)svg+=`<circle cx="${x}" cy="${y}" r="27" fill="url(#hcDelveCurrent)"/>`;
        svg+=`<polygon points="${octagon(x,y,cur?17:14)}" fill="#080d0a" opacity=".7" transform="translate(0 3)"/>`;
        svg+=`<polygon points="${octagon(x,y,cur?17:14)}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
        svg+=`<polygon points="${octagon(x,y,cur?12:9)}" fill="none" stroke="${cur?'#fff0c6':'#9b9a7e'}" stroke-opacity=".48" stroke-width="1"/>`;
        svg+=`<text x="${x}" y="${y+4}" text-anchor="middle" font-size="${cur?12:11}" font-weight="700" fill="${cur?'#17170f':'#eee7d4'}">${esc(glyph)}</text>`;
        if(reach&&!cur){svg+=`<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#e2bd70" stroke-opacity=".55" stroke-dasharray="2 4"/>`;}
        if(reach){svg+=`<g style="cursor:pointer" onclick="if(window.HC&&HC.delve){HC.delve.moveTo(S,'${n.id}');if(typeof save==='function')save();if(typeof draw==='function')draw();}"><circle cx="${x}" cy="${y}" r="21" fill="transparent"/></g>`;}
      });
      svg += `<g fill="#b7b7a0" font-size="9" font-family="monospace"><text x="14" y="14">KNOWN PASSAGES</text><text x="406" y="211" text-anchor="end">${delve.nodes.filter((n)=>n.visited).length} / ${delve.nodes.length} explored</text></g></svg>`;
      return svg;
    }
    function renderPanelHtml(s) {
      const delve = s && s.core && s.core.delve;
      if (!delve || !delve.active) {
        if (s && s.fight) return "";
        if (!isEntranceDiscovered(s, s && s.at)) return "";
        return `<div data-hc-delve-cta="1" style="margin:8px 0"><button type="button" onclick="if(window.HC&&HC.delve){HC.delve.start(S,{place:S.at});if(typeof save==='function')save();if(typeof draw==='function')draw();}">Enter discovered dungeon</button></div>`;
      }

      const room = getNode(delve, delve.currentId);
      const alertLabel = delve.noise >= 60 ? "Stalked" : (delve.noise >= 30 ? "Echoing" : "Quiet");
      const lightLabel = delve.light <= 15 ? "Pitch Dark" : (delve.light <= 45 ? "Dim" : "Lit");

      const toolBtns = Object.entries(delve.tools).map(([t, count]) => {
        const cap = t.charAt(0).toUpperCase() + t.slice(1);
        const dis = count <= 0 ? " disabled" : "";
        return `<button type="button"${dis} onclick="if(window.HC&&HC.delve){HC.delve.useTool(S,'${t}');if(typeof save==='function')save();if(typeof draw==='function')draw();}">${cap} (${count})</button>`;
      }).join(" ");

      const actBtns = [];
      if (room && !room.cleared) {
        const label = room.locked ? "Locked (use tool)" : (room.kind === "boss" ? `Fight ${room.foeName}` : (room.kind === "shrine" ? "Commune" : (room.kind === "camp" ? "Rest & Tend" : (room.kind === "puzzle" ? "Attempt Mechanism" : "Clear Chamber"))));
        actBtns.push(`<button type="button"${room.locked ? " disabled" : ""} onclick="if(window.HC&&HC.delve){HC.delve.resolveRoom(S, (typeof tactic==='function') ? {launchFight:true} : {});if(typeof save==='function')save();if(typeof draw==='function')draw();}">${esc(label)}</button>`);
      }
      if (canExtract(delve)) {
        actBtns.push(`<button type="button" onclick="if(window.HC&&HC.delve){HC.delve.extract(S);if(typeof save==='function')save();if(typeof draw==='function')draw();}">Extract Haul (+${delve.haulGold} gp)</button>`);
      }

      const perk = getCompanionPerk(s);
      let extraBtns = "";
      if (room && room.kind === "puzzle" && !room.cleared) {
        extraBtns += `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0">` +
          ((room.puzzleId === "rune_dial" ? ["Crown", "Eye", "Wave"] : room.puzzleId === "floodgate_levers" ? ["Valve A", "Valve B", "Valve C"] : room.puzzleId === "mirror_beam" ? ["East", "North", "West"] : ["Left", "Center", "Right"]).map((st) => `<button type="button" onclick="if(window.HC&&HC.delve){HC.delve.attemptPuzzleStep(S,'${st}');if(typeof save==='function')save();if(typeof draw==='function')draw();}">${st}</button>`).join("")) +
          `<button type="button" onclick="if(window.HC&&HC.delve){HC.delve.attemptPuzzleStep(S,'hint');if(typeof draw==='function')draw();}">Inspect Clue</button></div>`;
      }
      if (delve.patrol && delve.patrol.active) {
        extraBtns += `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0">` +
          `<button type="button" onclick="if(window.HC&&HC.delve){HC.delve.hideFromPatrol(S);if(typeof save==='function')save();if(typeof draw==='function')draw();}">Hide (-20 Light)</button>` +
          `<button type="button" onclick="if(window.HC&&HC.delve){HC.delve.collapseCorridor(S);if(typeof save==='function')save();if(typeof draw==='function')draw();}">Block Passage</button></div>`;
      }

      const recent = delve.log.slice(-3).map((l) => `<p class="dim" style="margin:2px 0;font-size:.86rem">${esc(l)}</p>`).join("");

      return `<section data-hc-delve="1" style="margin:10px 0;padding:10px;border:1px solid var(--hot,#c8a35d);border-radius:8px;background:rgba(20,18,16,0.55)">
        ${renderRoomVignette(delve, room)}
        <div class="dim" style="display:flex;flex-wrap:wrap;gap:12px;font-size:.84rem;margin-bottom:4px">
          <span>Light: <b>${delve.light}%</b> (${lightLabel})</span>
          <span>Noise: <b>${delve.noise}%</b> (${alertLabel})</span>
          <span>Haul: <b>${delve.haulGold} gp</b> · ${delve.haulXp} XP</span>
          ${delve.patrol && delve.patrol.active ? `<span style="color:#e06c65"><b>Patrol Active</b></span>` : ""}
        </div>
        ${renderSvg(delve)}
        <p style="margin:4px 0">${esc(room ? room.desc : "")}</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">${actBtns.join(" ")}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">${toolBtns}</div>
        ${extraBtns}
        <div class="dim" style="font-size:.78rem">Party perk: ${esc(perk.label)}</div>
        ${recent}
      </section>`;
    }

    function getCompanionPerk(s) {
      const label = String((s && s.pal) || "").toLowerCase();
      if (/rogue|thief|lyra|shadow/.test(label)) {
        return { id: "nimble_hands", label: "Lockpick DC -2", lockDcMod: -2, lightMod: 0, patrolWarn: false };
      }
      if (/mage|wizard|bard|sorc|arc/.test(label)) {
        return { id: "arcane_lantern", label: "Light drain -3/step", lockDcMod: 0, lightMod: -3, patrolWarn: false };
      }
      if (/ranger|scout|hunt/.test(label)) {
        return { id: "keen_ears", label: "Detects patrol early", lockDcMod: 0, lightMod: 0, patrolWarn: true };
      }
      return { id: "camp_watch", label: "Camp rests quiet", lockDcMod: 0, lightMod: 0, patrolWarn: false };
    }

    function completeCombatVictory(s, winKey) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const roomId = String(winKey || "").replace(/^delve:/, "");
      if (roomId === "patrol") {
        delve.patrol.active = false;
        delve.haulGold += 24;
        delve.haulXp += 70;
        delve.noise = clamp(delve.noise - 20, 0, 100);
        pushLog(delve, `Defeated the ${delve.patrol.name} (+24 gp, +70 XP, -20 noise).`);
        syncAudioTension(delve);
        return { ok: true, patrolDefeated: true };
      }
      const prev = delve.currentId;
      delve.currentId = roomId || delve.currentId;
      const room = getNode(delve, delve.currentId);
      if (room) room.locked = false;
      const res = resolveRoom(s, { force: true });
      if (!room) delve.currentId = prev;
      return res;
    }

    function handleFlee(s) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const lost = Math.floor(delve.haulGold * 0.25);
      delve.haulGold = Math.max(0, delve.haulGold - lost);
      delve.noise = clamp(delve.noise + 15, 0, 100);
      delve.currentId = delve.nodes[0].id;
      s.fight = null;
      pushLog(delve, `You fled back to the Threshold, dropping ${lost} gp (+15 noise).`);
      syncAudioTension(delve);
      HC.bus.emit("delve:fled", { id: delve.id, lostGold: lost });
      return { ok: true, lostGold: lost };
    }

    function hideFromPatrol(s) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      delve.light = clamp(delve.light - 20, 0, 100);
      delve.inDarkness = delve.light <= 15;
      delve.noise = clamp(delve.noise - 22, 0, 100);
      if (delve.noise < 45) delve.patrol.active = false;
      pushLog(delve, "Extinguished flame and held breath (-20 light, -22 noise).");
      syncAudioTension(delve);
      return { ok: true, light: delve.light, noise: delve.noise, patrolActive: delve.patrol.active };
    }

    function collapseCorridor(s) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const tool = delve.tools.crowbar > 0 ? "crowbar" : (delve.tools.rope > 0 ? "rope" : null);
      if (!tool) return { ok: false, error: "Need Crowbar or Rope to block the passage." };
      delve.tools[tool]--;
      delve.patrol.active = false;
      delve.noise = clamp(delve.noise + 10, 0, 100);
      pushLog(delve, `Dropped rubble with ${tool} to halt the patrol behind you (+10 noise).`);
      syncAudioTension(delve);
      return { ok: true, toolUsed: tool };
    }

    function attemptPuzzleStep(s, choice) {
      const delve = ensureCore(s).delve;
      if (!delve || !delve.active) return { ok: false, error: "No active delve." };
      const room = getNode(delve, delve.currentId);
      if (!room || room.kind !== "puzzle" || room.cleared) return { ok: false, error: "No active puzzle here." };

      const labelsByArch = {
        pressure_plates: ["Left", "Center", "Right"],
        rune_dial: ["Crown", "Eye", "Wave"],
        floodgate_levers: ["Valve A", "Valve B", "Valve C"],
        mirror_beam: ["East", "North", "West"]
      };
      const targetSeq = labelsByArch[room.puzzleId] || labelsByArch.pressure_plates;
      const idx = (hashStr(delve.seed + room.id) % 3);
      const solution = [targetSeq[idx], targetSeq[(idx + 1) % 3], targetSeq[(idx + 2) % 3]];
      room.puzzleSteps = Array.isArray(room.puzzleSteps) ? room.puzzleSteps : [];

      if (choice === "hint") {
        const nextHint = solution[room.puzzleSteps.length] || solution[0];
        pushLog(delve, `A scuff mark points to "${nextHint}".`);
        return { ok: true, hint: nextHint, solved: false };
      }

      const expected = solution[room.puzzleSteps.length];
      if (choice === expected) {
        room.puzzleSteps.push(choice);
        if (room.puzzleSteps.length >= solution.length) {
          return resolveRoom(s, { force: true });
        }
        pushLog(delve, `Click! "${choice}" locks into place (${room.puzzleSteps.length}/${solution.length}).`);
        return { ok: true, progress: room.puzzleSteps.length, total: solution.length, solved: false };
      }
      room.puzzleSteps = [];
      delve.noise = clamp(delve.noise + 6, 0, 100);
      pushLog(delve, `Grinding stone! Wrong step resets the mechanism (+6 noise).`);
      return { ok: false, reset: true, noise: delve.noise };
    }

    function checkBossPhase(s) {
      if (!s || !s.fight || s.fight.key !== "boss" || !s.core || !s.core.delve || !s.core.delve.active) return null;
      const F = s.fight;
      if (F.delvePhase2 || F.hp > Math.floor((F.max || 1) / 2)) return null;
      const delve = s.core.delve;
      F.delvePhase2 = true;
      const fx = {
        barrow:  { light: -25, noise: 6,  heal: 4, msg: "The Warden snuffs your flame in a blast of tomb-cold (-25 light)!" },
        ruin:    { light: -5,  noise: 14, heal: 6, msg: "Falling masonry shakes the watchtower (+14 noise, boss rallies +6 HP)!" },
        cavern:  { light: -10, noise: 10, heal: 5, msg: "Bioluminescent spores burst through the cavern (+10 noise, +5 boss HP)!" },
        sanctum: { light: -15, noise: 8,  heal: 7, msg: "Black tide surges across the sanctum (-15 light, +7 boss HP)!" }
      }[delve.biome] || { light: -10, noise: 10, heal: 5, msg: "The boss enters a desperate second phase!" };
      delve.light = clamp(delve.light + fx.light, 0, 100);
      delve.inDarkness = delve.light <= 15;
      delve.noise = clamp(delve.noise + fx.noise, 0, 100);
      F.hp = Math.min(F.max || F.hp + fx.heal, F.hp + fx.heal);
      pushLog(delve, fx.msg);
      syncAudioTension(delve);
      return fx;
    }

    HC.delve = {
      BIOMES,
      PUZZLE_ARCHETYPES,
      ROOM_TEMPLATES,
      TOOL_COSTS,
      RELIC_STATS,
      getCompanionPerk,
      completeCombatVictory,
      handleFlee,
      hideFromPatrol,
      collapseCorridor,
      attemptPuzzleStep,
      checkBossPhase,
      registerBlueprint,
      isEntranceDiscovered,
      discoverEntrance,
      start,
      moveTo,
      useTool,
      startCombatEncounter,
      resolveRoom,
      canExtract,
      extract,
      restockTools,
      getNode,
      adjacentIds,
      renderRoomVignette,
      renderSvg,
      currentLocationLabel,
      renderPanelHtml
    };

    return HC;
  }

  return attachDelve;
});
