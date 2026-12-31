/* THE HOLLOW CROWN — PHASE 2 LIVING WORLD SIMULATION
 * Attaches to HC (core_engine.js):
 *   HC.world        — Stateful weather, causal event chains (bandits -> shortage -> friction)
 *   HC.rumours      — Traveling information network with hop decay & distortion
 *   HC.schedules    — Time-of-day & weather-reactive NPC routines
 *   HC.friction     — NPC-to-NPC conflict scenes with persistent consequences
 *   HC.consequences — Delayed return callbacks driven by HC.flags
 *
 * Works in both browser (augments window.HC) and Node.js (exports attachPhase2).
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

  const REGIONS = [
    "Emberford", "Mirewood", "Greyhall", "Saltmarrow",
    "Ashen Spire", "Aeralis", "Khaz Morun", "Sylvaneth",
    "Port Gilden", "Vell Undertide", "Glasshollow", "Moonwell"
  ];

  // Exact 15 road connections matching living_world.js
  const ROAD_PAIRS = [
    ["Emberford", "Mirewood", "woodland track", 1],
    ["Emberford", "Greyhall", "old quarry road", 1],
    ["Emberford", "Saltmarrow", "coastal road", 2],
    ["Emberford", "Port Gilden", "merchant road", 1],
    ["Greyhall", "Khaz Morun", "mountain pass", 2],
    ["Saltmarrow", "Sylvaneth", "greenwater trail", 2],
    ["Port Gilden", "Aeralis", "sky-chain ferry", 2],
    ["Sylvaneth", "Ashen Spire", "blackroot path", 2],
    ["Mirewood", "Vell Undertide", "flooded stair", 2],
    ["Khaz Morun", "Glasshollow", "crystal cut", 2],
    ["Emberford", "Moonwell", "pilgrim's way", 2],
    ["Greyhall", "Aeralis", "high cableway", 3],
    ["Saltmarrow", "Vell Undertide", "low-tide causeway", 2],
    ["Sylvaneth", "Moonwell", "silver path", 2],
    ["Port Gilden", "Glasshollow", "smuggler's road", 3]
  ];

  const GRAPH = {};
  REGIONS.forEach((r) => { GRAPH[r] = []; });
  ROAD_PAIRS.forEach(([a, b, road, days]) => {
    GRAPH[a].push({ to: b, road, days });
    GRAPH[b].push({ to: a, road, days });
  });

  const WEATHER_STATES = {
    Clear:    { label: "Clear skies", travelMult: 1.0, riskDelta: 0, outdoorsOk: true, next: ["Clear", "Calm", "Fog", "Rain"] },
    Calm:     { label: "Calm breeze", travelMult: 0.95, riskDelta: -1, outdoorsOk: true, next: ["Clear", "Calm", "Heatwave", "Rain"] },
    Fog:      { label: "Low mist", travelMult: 1.15, riskDelta: 1, outdoorsOk: true, next: ["Clear", "Fog", "Rain"] },
    Rain:     { label: "Steady rain", travelMult: 1.25, riskDelta: 1, outdoorsOk: false, next: ["Rain", "Storm", "Fog", "Clear"] },
    Storm:    { label: "Heavy storm", travelMult: 1.5, riskDelta: 2, outdoorsOk: false, next: ["Rain", "Fog", "Clear"] },
    Heatwave: { label: "Dry heat", travelMult: 1.15, riskDelta: 1, outdoorsOk: true, next: ["Clear", "Heatwave", "Storm"] }
  };

  // Time-of-day routines keyed by canonical NPC ID
  const SCHEDULES = {
    rosa:    { home: "Emberford", Morning: "Opening the tavern hearth", Afternoon: "Serving travellers at the inn", Dusk: "Cooking evening stew", Evening: "Pouring ale amid town talk", Night: "Banking the hearth fire", openPhases: ["Morning", "Afternoon", "Dusk", "Evening"] },
    lio:     { home: "Emberford", Morning: "Trimming lamp wicks", Afternoon: "Resting above the gatehouse", Dusk: "Lighting the ford lanterns", Evening: "Patrolling the lit road", Night: "Keeping the midnight watch", openPhases: ["Dusk", "Evening", "Night"] },
    mara:    { home: "Emberford", Morning: "Checking ferry ropes", Afternoon: "Poling cargo across the ford", Dusk: "Mooring the flatboat", Evening: "Warming up at the inn", Night: "Sleeping by the landing", openPhases: ["Morning", "Afternoon", "Dusk"] },
    edda:    { home: "Mirewood", Morning: "Gathering moss-caps in the bog", Afternoon: "Drying herbs under the eaves", Dusk: "Boiling poultices", Evening: "Trading remedies at the crossroads", Night: "Bolted inside her hut", openPhases: ["Morning", "Afternoon", "Evening"] },
    dagna:   { home: "Greyhall", Morning: "Casting brass fittings", Afternoon: "Selling lamps at her stall", Dusk: "Checking guild ledgers", Evening: "Talking shop near the quarry", Night: "Workshop shuttered", openPhases: ["Morning", "Afternoon", "Dusk"] },
    orrin:   { home: "Port Gilden", Morning: "Copying coastal charts", Afternoon: "Arguing tides at the quay", Dusk: "Ink-staining new soundings", Evening: "Sipping salt-wine at the dock tavern", Night: "Asleep over rolled maps", openPhases: ["Morning", "Afternoon", "Dusk"] },
    pim:     { home: "Greyhall", Morning: "Hauling coal sacks", Afternoon: "Running errands for the forge", Dusk: "Sweeping the foundry yard", Evening: "Listening to veterans' stories", Night: "Curled in the loft", openPhases: ["Morning", "Afternoon", "Dusk"] },
    anwen:   { home: "Moonwell", Morning: "Tending the silver basin", Afternoon: "Receiving pilgrims", Dusk: "Singing evening vigils", Evening: "Copying old hymns", Night: "Keeping silent watch", openPhases: ["Morning", "Afternoon", "Dusk"] },
    jessa:   { home: "Port Gilden", Morning: "Weighing tallow and twine", Afternoon: "Running the chandlery counter", Dusk: "Packing ship crates", Evening: "Closing accounts by candlelight", Night: "Shop locked tight", openPhases: ["Morning", "Afternoon", "Dusk"] },
    nera:    { home: "Aeralis", Morning: "Steeping sky-leaf infusions", Afternoon: "Hosting merchants above the bridge", Dusk: "Sweeping the terrace", Evening: "Telling high-road rumours", Night: "Tea house closed", openPhases: ["Morning", "Afternoon", "Dusk", "Evening"] },
    varka:   { home: "Khaz Morun", Morning: "Stoking the deep furnace", Afternoon: "Forging ironwork", Dusk: "Tempering blades", Evening: "Cooling off with ale", Night: "Forge banked until dawn", openPhases: ["Morning", "Afternoon", "Dusk"] },
    lethiel: { home: "Sylvaneth", Morning: "Pruning silverwood boughs", Afternoon: "Tending medicinal beds", Dusk: "Listening to forest birds", Evening: "Preparing seed packets", Night: "Resting in the canopy hall", openPhases: ["Morning", "Afternoon", "Dusk"] },
    rell:    { home: "Saltmarrow", Morning: "Mending salt-rot nets", Afternoon: "Checking harbour traps", Dusk: "Sorting the day's catch", Evening: "Swapping tide gossip at the pier", Night: "Off the docks", openPhases: ["Morning", "Afternoon", "Dusk"] }
  };

  // Pre-seeded NPC-to-NPC friction scenes that evolve independently in the world
  const SEED_FRICTIONS = [
    {
      id: "emberford_ore_dispute",
      place: "Emberford",
      triggerEvent: "shortage",
      actors: ["mara", "rosa"],
      title: "The Delayed Ore Ferry",
      summary: "Mara blames raiders for holding up iron shipments while Rosa accuses her of skimming ferry fees during the shortage.",
      options: [
        { id: "back_mara", label: "Back Mara's warning about raiders", trust: { mara: 1.5, rosa: -0.5 }, flag: "friction:ore_dispute:mara", rumour: "A traveller vouched for Mara at Emberford — raiders really are cutting the ford road." },
        { id: "back_rosa", label: "Press Mara to lower ferry fees", trust: { rosa: 1.5, mara: -0.5 }, flag: "friction:ore_dispute:rosa", rumour: "Someone forced Emberford's ferryman to cut rates while tempers ran high." },
        { id: "mediate", label: "Split the loss and calm both sides", trust: { mara: 1, rosa: 1 }, flag: "friction:ore_dispute:mediated", rumour: "An outsider brokered peace between the ferry and the inn at Emberford." }
      ]
    },
    {
      id: "port_gilden_chart_dispute",
      place: "Port Gilden",
      triggerEvent: "bandits",
      actors: ["orrin", "jessa"],
      title: "The Missing Harbour Chart",
      summary: "Jessa refuses to stock ships until Orrin releases the latest reef chart, which Orrin suspects smugglers want copied.",
      options: [
        { id: "trust_orrin", label: "Protect Orrin's chart from smugglers", trust: { orrin: 2, jessa: -0.5 }, flag: "friction:chart_dispute:orrin", rumour: "Port Gilden's mapmaker locked his charts away after rumours of smuggler spies." },
        { id: "trust_jessa", label: "Share the chart to launch supply ships", trust: { jessa: 1.5, orrin: -1 }, flag: "friction:chart_dispute:jessa", rumour: "Supply boats left Port Gilden early once Jessa got hold of Orrin's reef notes." }
      ]
    },
    {
      id: "greyhall_lamp_shortage",
      place: "Greyhall",
      triggerEvent: "shortage",
      actors: ["dagna", "pim"],
      title: "Oil for the Deep Shifts",
      summary: "Dagna accuses Pim of wasting scarce lamp oil on unmarked quarry tunnels after nightfall.",
      options: [
        { id: "shield_pim", label: "Cover for Pim and ask what he found", trust: { pim: 2, dagna: -0.5 }, flag: "friction:lamp_shortage:pim", rumour: "Greyhall's apprentice has been sneaking lamps down into sealed quarry tunnels." },
        { id: "side_dagna", label: "Ration the oil strictly for guild shifts", trust: { dagna: 1.5, pim: -0.5 }, flag: "friction:lamp_shortage:dagna", rumour: "Greyhall clamped down hard on lamp oil during the shortage." }
      ]
    }
  ];

  function slug(s) {
    return String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function pick(arr, rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    return arr[Math.floor(fn() * arr.length) % arr.length];
  }

  function attachPhase2(HC) {
    if (!HC || !HC.bus) return HC;

    function ensureWorldState(s) {
      if (!s || typeof s !== "object") return null;
      s.world = s.world && typeof s.world === "object" ? s.world : {};
      if (!s.world.weather || !WEATHER_STATES[s.world.weather]) s.world.weather = "Clear";
      if (!Array.isArray(s.world.events)) s.world.events = [];
      if (!s.world.activeEvents || typeof s.world.activeEvents !== "object") s.world.activeEvents = {};
      if (!Array.isArray(s.world.rumours)) s.world.rumours = [];
      if (!s.world.frictions || typeof s.world.frictions !== "object") s.world.frictions = {};
      if (!Array.isArray(s.world.pendingCallbacks)) s.world.pendingCallbacks = [];
      if (!s.world.morale || typeof s.world.morale !== "object") s.world.morale = {};
      if (!Number.isFinite(Number(s.world.lastDay))) s.world.lastDay = s.day || 1;
      return s.world;
    }

    function distortText(truth, hops) {
      if (hops <= 0) return truth;
      if (hops === 1) return "Travellers report that " + truth.charAt(0).toLowerCase() + truth.slice(1);
      return "Word around the fire claims — perhaps exaggerated — that " + truth.charAt(0).toLowerCase() + truth.slice(1);
    }

    /* ---------------- RUMOUR NETWORK ---------------- */
    const rumours = {
      add(s, opts) {
        const w = ensureWorldState(s);
        if (!w || !opts || !opts.text) return null;
        const origin = opts.origin || s.at || "Emberford";
        const id = opts.id || `rm_${s.day || 1}_${slug(opts.text).slice(0, 24)}_${w.rumours.length}`;
        const truthText = String(opts.text).trim();
        const entry = {
          id,
          origin,
          truthText,
          distortedText: opts.distortedText || distortText(truthText, 2),
          reliability: Number.isFinite(Number(opts.reliability)) ? Math.max(10, Math.min(100, Number(opts.reliability))) : 95,
          hops: 0,
          ageDays: 0,
          day: s.day || 1,
          reachedTowns: [origin],
          sourceType: opts.sourceType || "local",
          linkedTag: opts.linkedTag || null
        };
        w.rumours.unshift(entry);
        w.rumours = w.rumours.slice(0, 40);
        HC.bus.emit("rumour:created", entry);
        return entry;
      },
      spread(s, day, rng) {
        const w = ensureWorldState(s);
        if (!w) return [];
        const moved = [];
        w.rumours.forEach((r) => {
          r.ageDays = Math.max(0, (day || s.day || 1) - (r.day || 1));
          const frontier = [];
          r.reachedTowns.forEach((town) => {
            const edges = GRAPH[town] || [];
            edges.forEach((edge) => {
              if (!r.reachedTowns.includes(edge.to) && !frontier.includes(edge.to)) {
                frontier.push(edge.to);
              }
            });
          });
          if (!frontier.length) return;
          // Festival hubs accelerate information flow by allowing a second jump chance
          const originEvent = w.activeEvents[r.origin];
          const jumps = originEvent && originEvent.kind === "festival" ? 2 : 1;
          for (let j = 0; j < jumps; j++) {
            const nextChoices = frontier.filter((t) => !r.reachedTowns.includes(t));
            if (!nextChoices.length) break;
            const dest = pick(nextChoices, rng);
            r.reachedTowns.push(dest);
            r.hops++;
            const decay = originEvent && originEvent.kind === "festival" ? 12 : 18;
            r.reliability = Math.max(10, r.reliability - decay);
            moved.push({ id: r.id, to: dest, hops: r.hops, reliability: r.reliability });
          }
        });
        if (moved.length) HC.bus.emit("rumour:spread", { day, moved });
        return moved;
      },
      at(s, place) {
        const w = ensureWorldState(s);
        if (!w) return [];
        const loc = place || s.at || "Emberford";
        return w.rumours.filter((r) => r.reachedTowns.includes(loc));
      },
      format(r, place) {
        if (!r) return "";
        const local = place && r.origin === place;
        const text = local || r.hops === 0 ? r.truthText : (r.hops >= 2 ? r.distortedText : distortText(r.truthText, 1));
        const tier = r.reliability >= 75 ? "reliable" : (r.reliability >= 45 ? "secondhand" : "doubtful");
        return { text, tier, reliability: r.reliability, hops: r.hops, origin: r.origin, ageDays: r.ageDays };
      }
    };

    /* ---------------- NPC SCHEDULES ---------------- */
    const schedules = {
      getStatus(s, nameOrId) {
        const id = HC.npcs.resolveId(nameOrId);
        const sched = SCHEDULES[id];
        if (!sched) return null;
        const phase = HC.time.phase(s);
        const schedulePhase = phase === "Late night" ? "Night" : phase;
        const w = ensureWorldState(s);
        const weather = w ? w.weather : "Clear";
        const event = w && w.activeEvents[sched.home];
        let activity = sched[schedulePhase] || "Around town";
        let open = sched.openPhases.includes(schedulePhase);
        if (weather === "Storm" && open && !["rosa", "nera", "varka", "jessa"].includes(id)) {
          activity = "Sheltering indoors from the storm";
          open = false;
        }
        if (event && event.kind === "festival" && (phase === "Afternoon" || phase === "Evening")) {
          activity = "Attending the local festival square";
        } else if (event && event.kind === "shortage" && open) {
          activity += " (tense over dwindling supplies)";
        }
        return { id, home: sched.home, phase, weather, activity, open };
      },
      isShopOpen(s, nameOrId) {
        const st = this.getStatus(s, nameOrId);
        return st ? st.open : true;
      },
      atLocation(s, place) {
        const loc = place || s.at;
        return Object.keys(SCHEDULES)
          .filter((id) => SCHEDULES[id].home === loc)
          .map((id) => this.getStatus(s, id))
          .filter(Boolean);
      }
    };

    /* ---------------- NPC-TO-NPC FRICTION ---------------- */
    const friction = {
      ensure(s) {
        return ensureWorldState(s).frictions;
      },
      triggerForEvent(s, place, eventKind) {
        const w = ensureWorldState(s);
        const match = SEED_FRICTIONS.find((f) => f.place === place && f.triggerEvent === eventKind && !w.frictions[f.id]);
        if (!match) return null;
        w.frictions[match.id] = {
          id: match.id,
          place: match.place,
          title: match.title,
          summary: match.summary,
          actors: match.actors.slice(),
          status: "active",
          startedDay: s.day || 1,
          resolution: null
        };
        rumours.add(s, {
          origin: place,
          text: `${match.title} has flared up in ${place}.`,
          sourceType: "gossip",
          linkedTag: match.id
        });
        HC.bus.emit("friction:started", w.frictions[match.id]);
        return w.frictions[match.id];
      },
      activeAt(s, place) {
        const w = ensureWorldState(s);
        return Object.values(w.frictions)
          .filter((f) => f.status === "active" && (!place || f.place === place))
          .map((f) => {
            const def = SEED_FRICTIONS.find((d) => d.id === f.id);
            return Object.assign({}, f, { options: def ? def.options : [] });
          });
      },
      resolve(s, frictionId, optionId) {
        const w = ensureWorldState(s);
        const state = w.frictions[frictionId];
        const def = SEED_FRICTIONS.find((d) => d.id === frictionId);
        if (!state || !def || state.status !== "active") return null;
        const opt = def.options.find((o) => o.id === optionId);
        if (!opt) return null;

        state.status = "resolved";
        state.resolution = opt.id;
        state.resolvedDay = s.day || 1;

        Object.entries(opt.trust || {}).forEach(([npcId, delta]) => {
          HC.npcs.setTrust(s, npcId, delta, `Outcome of ${def.title}: ${opt.label}`);
        });
        if (opt.flag) {
          HC.flags.set(s, opt.flag, { actor: def.actors[0], type: "friction_choice", tags: ["friction", slug(def.place)] });
        }
        if (opt.rumour) {
          rumours.add(s, { origin: def.place, text: opt.rumour, sourceType: "eyewitness", linkedTag: def.id });
        }
        HC.bus.emit("friction:resolved", { id: frictionId, option: opt.id, place: def.place });
        return state;
      }
    };

    /* ---------------- DELAYED CONSEQUENCE CALLBACKS ---------------- */
    const consequences = {
      schedule(s, spec) {
        const w = ensureWorldState(s);
        if (!w || !spec || !spec.id) return null;
        if (w.pendingCallbacks.some((c) => c.id === spec.id)) return null;
        const entry = {
          id: spec.id,
          dueDay: (s.day || 1) + Math.max(1, Number(spec.delayDays) || 3),
          place: spec.place || null,
          sourceFlag: spec.sourceFlag || null,
          title: spec.title || "A past choice catches up",
          text: spec.text || "",
          triggered: false
        };
        w.pendingCallbacks.push(entry);
        return entry;
      },
      checkDue(s, place) {
        const w = ensureWorldState(s);
        if (!w) return [];
        // Auto-queue delayed callback if player spared someone and no callback exists yet
        const sparedFlags = HC.flags.query(s, (f) => f.type === "spared");
        sparedFlags.forEach((f) => {
          const cbId = "cb:" + f.key;
          if (!w.pendingCallbacks.some((c) => c.id === cbId)) {
            this.schedule(s, {
              id: cbId,
              sourceFlag: f.key,
              delayDays: 3,
              title: "Mercy Remembered",
              text: `Word reaches you about someone you spared earlier (${f.key.replace(/^spared:/, "")}). They offer a warning about raiders ahead.`
            });
          }
        });
        const day = s.day || 1;
        return w.pendingCallbacks.filter((c) => !c.triggered && day >= c.dueDay && (!c.place || !place || c.place === place));
      },
      trigger(s, callbackId) {
        const w = ensureWorldState(s);
        const cb = w.pendingCallbacks.find((c) => c.id === callbackId);
        if (!cb || cb.triggered) return null;
        cb.triggered = true;
        cb.triggeredDay = s.day || 1;
        HC.flags.set(s, "callback:" + cb.id, { type: "callback_triggered", tags: ["consequence"] });
        HC.bus.emit("consequence:triggered", cb);
        return cb;
      }
    };

    /* ---------------- CAUSAL WORLD SIMULATION ---------------- */
    const world = {
      REGIONS,
      GRAPH,
      WEATHER_STATES,
      ensure: ensureWorldState,
      eventAt(s, place) {
        const w = ensureWorldState(s);
        return (w && w.activeEvents[place || s.at]) || null;
      },
      priceMultiplier(s, place) {
        const ev = this.eventAt(s, place);
        if (!ev) return 1.0;
        if (ev.kind === "festival") return 0.85;
        if (ev.kind === "shortage") return 1.5;
        if (ev.kind === "bandits") return 1.25;
        return 1.0;
      },
      travelModifier(s) {
        const w = ensureWorldState(s);
        const meta = WEATHER_STATES[w.weather] || WEATHER_STATES.Clear;
        return { weather: w.weather, travelMult: meta.travelMult, riskDelta: meta.riskDelta, label: meta.label };
      },
      spawnEvent(s, place, kind, day, durationDays) {
        const w = ensureWorldState(s);
        const target = place || pick(REGIONS, null);
        const startDay = day || s.day || 1;
        const textMap = {
          bandits: `Raiders are harassing caravans near ${target}.`,
          shortage: `Supply wagons missed ${target}; food is scarce and prices climbed.`,
          festival: `A seasonal festival fills the squares of ${target}.`
        };
        const ev = {
          place: target,
          kind,
          text: textMap[kind] || `Unusual activity reported in ${target}.`,
          startedDay: startDay,
          endsDay: startDay + (durationDays || 3),
          escalated: false
        };
        w.activeEvents[target] = ev;
        w.events.unshift({ day: startDay, name: kind, place: target, text: ev.text });
        w.events = w.events.slice(0, 20);
        rumours.add(s, { origin: target, text: ev.text, sourceType: "event", linkedTag: `${kind}:${slug(target)}` });
        if (kind === "shortage" || kind === "bandits") {
          friction.triggerForEvent(s, target, kind);
        }
        HC.bus.emit("world:event_started", ev);
        return ev;
      },
      resolveEvent(s, place, noteText) {
        const w = ensureWorldState(s);
        const ev = w.activeEvents[place];
        if (!ev) return false;
        delete w.activeEvents[place];
        w.morale[place] = (w.morale[place] || 0) + 1;
        HC.flags.set(s, `resolved:${ev.kind}:${slug(place)}`, {
          type: "resolved_crisis",
          tags: [ev.kind, slug(place)]
        });
        rumours.add(s, {
          origin: place,
          text: noteText || `The ${ev.kind} crisis in ${place} has been resolved.`,
          sourceType: "news",
          linkedTag: `resolved:${ev.kind}:${slug(place)}`
        });
        HC.bus.emit("world:event_resolved", { place, kind: ev.kind });
        return true;
      },
      tickDay(day, s, opts) {
        const w = ensureWorldState(s);
        const rng = (opts && typeof opts.rng === "function") ? opts.rng : Math.random;

        // 1. Stateful Markov weather transition
        const cur = WEATHER_STATES[w.weather] || WEATHER_STATES.Clear;
        w.weather = pick(cur.next, rng);
        w.event = WEATHER_STATES[w.weather].label;

        // 2. Causal event escalation & expiration
        Object.entries(Object.assign({}, w.activeEvents)).forEach(([place, ev]) => {
          const age = day - ev.startedDay;
          // Unresolved bandits escalate into a shortage after 2+ days
          if (ev.kind === "bandits" && age >= 2 && !ev.escalated) {
            ev.escalated = true;
            this.spawnEvent(s, place, "shortage", day, 4);
            w.morale[place] = (w.morale[place] || 0) - 1;
            return;
          }
          if (day >= ev.endsDay) {
            delete w.activeEvents[place];
          }
        });

        // 3. Occasional organic new world event (25% daily chance)
        if (rng() < 0.25) {
          const candidates = REGIONS.filter((r) => !w.activeEvents[r]);
          if (candidates.length) {
            const p = pick(candidates, rng);
            const k = pick(["bandits", "festival", "shortage"], rng);
            this.spawnEvent(s, p, k, day, 3);
          }
        }

        // 4. Advance rumour network one hop across the real road graph
        rumours.spread(s, day, rng);

        // 5. Evaluate delayed consequence callbacks
        const due = consequences.checkDue(s, s.at);

        w.lastDay = day;
        HC.bus.emit("world:day_ticked", { day, weather: w.weather, activeCount: Object.keys(w.activeEvents).length, dueCallbacks: due.length });
        return { day, weather: w.weather, activeEvents: Object.keys(w.activeEvents).length, dueCallbacks: due };
      }
    };

    HC.world = world;
    HC.rumours = rumours;
    HC.schedules = schedules;
    HC.friction = friction;
    HC.consequences = consequences;

    // Automatically resolve bandit crises when combat ends with e:<place>
    HC.bus.on("combat:ended", (ev) => {
      const liveS = (typeof S !== "undefined" && S) ? S : ((typeof globalThis !== "undefined" && globalThis.S) ? globalThis.S : null);
      if (ev && ev.win && String(ev.win).startsWith("e:") && liveS) {
        const place = String(ev.win).slice(2);
        world.resolveEvent(liveS, place, `Raiders outside ${place} were driven off.`);
      }
    });

    return HC;
  }

  return attachPhase2;
});
