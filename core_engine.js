/* THE HOLLOW CROWN — PHASE 1 CORE ENGINE
 * Canonical state schema (v2), save migration & integrity checks,
 * lightweight event bus, unified item catalog & weight engine,
 * action-cost time engine, unified NPC persona registry, and
 * consequence flags ledger.
 *
 * Works in both browser (window.HC) and Node.js (module.exports)
 * so core logic can be unit-tested cleanly.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.HC = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (globalScope) {
  "use strict";

  const SCHEMA_VERSION = 2;

  /* ---------------- EVENT BUS ---------------- */
  function createBus() {
    const listeners = new Map();
    return {
      on(event, fn) {
        if (typeof fn !== "function") return () => {};
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event).add(fn);
        return () => this.off(event, fn);
      },
      once(event, fn) {
        if (typeof fn !== "function") return () => {};
        const off = this.on(event, (payload) => {
          off();
          fn(payload);
        });
        return off;
      },
      off(event, fn) {
        const set = listeners.get(event);
        if (!set) return;
        set.delete(fn);
        if (set.size === 0) listeners.delete(event);
      },
      emit(event, payload) {
        const set = listeners.get(event);
        if (!set) return 0;
        let called = 0;
        for (const fn of Array.from(set)) {
          try {
            fn(payload);
            called++;
          } catch (err) {
            if (typeof console !== "undefined" && console.error) {
              console.error("[HC.bus] listener error for", event, err);
            }
          }
        }
        return called;
      },
      listenerCount(event) {
        const set = listeners.get(event);
        return set ? set.size : 0;
      },
      clear() {
        listeners.clear();
      }
    };
  }

  /* ---------------- ACTION-COST TIME TABLE ---------------- */
  const ACTION_COSTS = Object.freeze({
    ui_refresh: 0,
    cancel: 0,
    combat_round: 1,
    short_chat: 5,
    search_room: 10,
    buy_supplies: 10,
    extended_chat: 15,
    eat_meal: 15,
    investigate_clue: 30,
    short_rest: 60,
    travel_hour: 60,
    craft_item: 120,
    long_rest: 480
  });

  /* ---------------- CANONICAL ITEM CATALOG ---------------- */
  // Single source of truth for item weights (lb), prices (gp), categories, and slots.
  // Resolves the legacy mismatch where world_systems.js used food=1, water=2
  // while economy.js used food=2, water=4.
  const ITEMS = {
    // Supplies / consumables
    food: { id: "food", name: "Food ration", weight: 1, value: 1.33, category: "supply", stackable: true, consumable: true },
    water: { id: "water", name: "Water unit", weight: 2, value: 0.67, category: "supply", stackable: true, consumable: true },
    potion: { id: "potion", name: "Healing potion", weight: 0.5, value: 25, category: "consumable", stackable: true, consumable: true },

    // Crafting materials
    iron: { id: "iron", name: "Iron ingots (craft)", weight: 2, value: 5, category: "material", stackable: true },
    wood: { id: "wood", name: "Timber", weight: 1, value: 2, category: "material", stackable: true },
    leather: { id: "leather", name: "Leather scrap", weight: 0.5, value: 3, category: "material", stackable: true },
    cloth: { id: "cloth", name: "Woven cloth", weight: 0.2, value: 2, category: "material", stackable: true },
    salt: { id: "salt", name: "Salt", weight: 0.5, value: 2, category: "material", stackable: true },

    // Trade goods & equipment (aligned with economy.js GOODS)
    sword: { id: "sword", name: "Forged longsword", weight: 3, value: 60, category: "equipment", slot: "weapon", stat: "dmg", bonus: 2, soldAt: ["Khaz Morun", "Emberford"] },
    bow: { id: "bow", name: "Silverwood bow", weight: 2, value: 75, category: "equipment", slot: "weapon", stat: "dmg", bonus: 2, soldAt: ["Sylvaneth"] },
    mail: { id: "mail", name: "Chain shirt", weight: 20, value: 90, category: "equipment", slot: "armour", stat: "ac", bonus: 1, soldAt: ["Khaz Morun"] },
    reinforced_leather: { id: "reinforced_leather", legacyInvKey: "leather", name: "Reinforced leathers", weight: 10, value: 40, category: "equipment", slot: "armour", stat: "ac", bonus: 1, soldAt: ["Emberford", "Port Gilden"] },
    shield: { id: "shield", name: "Oak shield", weight: 6, value: 30, category: "equipment", slot: "shield", stat: "ac", bonus: 1, soldAt: ["Emberford", "Greyhall"] },
    lens: { id: "lens", name: "Scholar’s lens", weight: 1, value: 55, category: "equipment", slot: "charm", stat: "chk", bonus: 1, soldAt: ["Aeralis", "Port Gilden"] },
    wand: { id: "wand", name: "Carved focus", weight: 1, value: 70, category: "equipment", slot: "charm", stat: "spell", bonus: 3, soldAt: ["Sylvaneth", "Aeralis"] },
    silk: { id: "silk", name: "Trade silk", weight: 1, value: 25, category: "trade", stackable: true, soldAt: ["Port Gilden"] },
    ore: { id: "ore", name: "Iron ingots", weight: 10, value: 15, category: "trade", stackable: true, soldAt: ["Khaz Morun", "Greyhall"] },
    herbs: { id: "herbs", name: "Healing herbs", weight: 1, value: 8, category: "consumable", stackable: true, soldAt: ["Sylvaneth", "Mirewood", "Saltmarrow"] },

    // Named relics / unique quest items (aligned with world_systems.js)
    "phoenix-feather": { id: "phoenix-feather", name: "Phoenix Feather", weight: 0.1, value: 80, category: "relic", quest: true },
    "tide-charm": { id: "tide-charm", name: "Tide Charm", weight: 0.5, value: 65, category: "relic", quest: true },
    "moonmilk-pendant": { id: "moonmilk-pendant", name: "Moonmilk Pendant", weight: 0.2, value: 55, category: "relic", quest: true },
    "mossbell-fragment": { id: "mossbell-fragment", name: "Mossbell Fragment", weight: 0.5, value: 45, category: "relic", quest: true },
    "conclave-hammer": { id: "conclave-hammer", name: "Conclave Hammer", weight: 8, value: 120, category: "equipment", slot: "weapon", quest: true },
    "tideglass-pendant": { id: "tideglass-pendant", name: "Tideglass Pendant", weight: 0.2, value: 70, category: "relic", quest: true }
  };

  const ITEM_NAME_INDEX = new Map();
  Object.values(ITEMS).forEach((item) => {
    ITEM_NAME_INDEX.set(item.id.toLowerCase(), item);
    ITEM_NAME_INDEX.set(item.name.toLowerCase(), item);
  });

  function normalizeSlug(str) {
    return String(str || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function getItem(idOrName, context) {
    if (!idOrName) return null;
    const raw = String(idOrName).trim();
    // Handle economy.js legacy key collision where S.inv.leather means Reinforced leathers
    if (context === "inv" && raw === "leather") return ITEMS.reinforced_leather;
    if (ITEMS[raw]) return ITEMS[raw];
    const lower = raw.toLowerCase();
    if (ITEM_NAME_INDEX.has(lower)) return ITEM_NAME_INDEX.get(lower);
    const slug = normalizeSlug(raw);
    return ITEMS[slug] || ITEM_NAME_INDEX.get(slug) || null;
  }

  function weightOfItem(idOrName, fallback, context) {
    const def = getItem(idOrName, context);
    return def ? def.weight : (Number.isFinite(fallback) ? fallback : 2);
  }

  /* ---------------- CANONICAL NPC REGISTRY ---------------- */
  const NPC_DEFS = [
    { id: "orrin", name: "Orrin the Mapmaker", home: "Port Gilden", aliases: ["orrin", "orrin the mapmaker"] },
    { id: "pim", name: "Pim the Apprentice", home: "Greyhall", aliases: ["pim", "pim the apprentice"] },
    { id: "rosa", name: "Rosa the innkeeper", home: "Emberford", aliases: ["rosa", "rosa the innkeeper"] },
    { id: "lio", name: "Lio the lantern-keeper", home: "Emberford", aliases: ["lio", "lio the lantern-keeper"] },
    { id: "mara", name: "Mara the Ferrier", home: "Emberford", aliases: ["mara", "mara the ferrier"] },
    { id: "edda", name: "Edda the Herb-Gatherer", home: "Mirewood", aliases: ["edda", "edda the herb-gatherer"] },
    { id: "dagna", name: "Dagna the Lampwright", home: "Greyhall", aliases: ["dagna", "dagna the lampwright"] },
    { id: "anwen", name: "Sister Anwen", home: "Moonwell", aliases: ["anwen", "sister anwen"] },
    { id: "jessa", name: "Jessa the Chandlery Keeper", home: "Port Gilden", aliases: ["jessa", "jessa the chandlery keeper"] },
    { id: "nera", name: "Nera the Tea Seller", home: "Aeralis", aliases: ["nera", "nera the tea seller"] },
    { id: "varka", name: "Varka the Smith", home: "Khaz Morun", aliases: ["varka", "varka the smith"] },
    { id: "lethiel", name: "Lethiel the Gardener", home: "Sylvaneth", aliases: ["lethiel", "lethiel the gardener"] },
    { id: "rell", name: "Rell the Net-Mender", home: "Saltmarrow", aliases: ["rell", "rell the net-mender"] },
    // Companions from party.js
    { id: "brannoc", name: "Brannoc", home: "Greyhall", role: "companion", aliases: ["brannoc"] },
    { id: "sefi", name: "Sefi", home: "Saltmarrow", role: "companion", aliases: ["sefi"] },
    { id: "ilvara", name: "Ilvara", home: "Sylvaneth", role: "companion", aliases: ["ilvara"] },
    { id: "torvek", name: "Torvek", home: "Khaz Morun", role: "companion", aliases: ["torvek"] },
    { id: "nyx", name: "Nyx", home: "Mirewood", role: "companion", aliases: ["nyx"] },
    { id: "calla", name: "Calla", home: "Emberford", role: "companion", aliases: ["calla"] },
    { id: "rook", name: "Rook", home: "Port Gilden", role: "companion", aliases: ["rook"] }
  ];

  const NPC_ALIAS_INDEX = new Map();
  const NPC_BY_ID = new Map();
  NPC_DEFS.forEach((n) => {
    NPC_BY_ID.set(n.id, n);
    NPC_ALIAS_INDEX.set(n.id, n.id);
    NPC_ALIAS_INDEX.set(n.name.toLowerCase(), n.id);
    (n.aliases || []).forEach((a) => NPC_ALIAS_INDEX.set(a.toLowerCase(), n.id));
  });

  function resolveNpcId(nameOrId) {
    if (!nameOrId) return "";
    const key = String(nameOrId).trim().toLowerCase();
    if (NPC_ALIAS_INDEX.has(key)) return NPC_ALIAS_INDEX.get(key);
    return normalizeSlug(key);
  }

  /* ---------------- CHECKSUM & INTEGRITY ---------------- */
  function computeChecksum(str) {
    const text = String(str || "");
    let hash = 2166136261; // FNV-1a 32-bit
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function verifySave(saveObj) {
    const issues = [];
    if (!saveObj || typeof saveObj !== "object") {
      return { valid: false, issues: ["Save object is missing or not an object."] };
    }
    if (!Array.isArray(saveObj.st) || saveObj.st.length < 6) {
      issues.push("Missing or invalid ability scores array (st).");
    }
    if (!Array.isArray(saveObj.journal)) {
      issues.push("Missing or invalid journal array.");
    }
    if (!Number.isFinite(Number(saveObj.day)) || Number(saveObj.day) < 1) {
      issues.push("Invalid day counter.");
    }
    if (saveObj.hp !== undefined && !Number.isFinite(Number(saveObj.hp))) {
      issues.push("Invalid hp value.");
    }
    if (saveObj.gold !== undefined && !Number.isFinite(Number(saveObj.gold))) {
      issues.push("Invalid gold value.");
    }
    return { valid: issues.length === 0, issues };
  }

  function repairSave(s) {
    if (!s || typeof s !== "object") return null;
    if (!Array.isArray(s.st) || s.st.length < 6) s.st = [10, 10, 10, 10, 10, 10];
    if (!Array.isArray(s.journal)) s.journal = [];
    s.day = Math.max(1, Math.floor(Number(s.day) || 1));
    s.gold = Number.isFinite(Number(s.gold)) ? Math.max(0, Number(s.gold)) : 0;
    s.hp = Number.isFinite(Number(s.hp)) ? Number(s.hp) : 10;
    s.max = Number.isFinite(Number(s.max)) ? Math.max(1, Number(s.max)) : Math.max(10, s.hp);
    s.potions = Number.isFinite(Number(s.potions)) ? Math.max(0, Math.floor(Number(s.potions))) : 0;
    s.food = Number.isFinite(Number(s.food)) ? Math.max(0, Math.floor(Number(s.food))) : 6;
    s.water = Number.isFinite(Number(s.water)) ? Math.max(0, Math.floor(Number(s.water))) : 6;
    if (!s.inv || typeof s.inv !== "object" || Array.isArray(s.inv)) s.inv = {};
    if (!s.chest || typeof s.chest !== "object" || Array.isArray(s.chest)) s.chest = {};
    if (!s.worn || typeof s.worn !== "object" || Array.isArray(s.worn)) s.worn = {};
    if (!s.materials || typeof s.materials !== "object" || Array.isArray(s.materials)) {
      s.materials = { iron: 0, wood: 0, leather: 0, cloth: 0, salt: 0 };
    }
    if (!Array.isArray(s.inventory)) s.inventory = [];
    if (!Array.isArray(s.items)) s.items = [];
    if (!Array.isArray(s.gearOwned)) s.gearOwned = [];
    if (!Array.isArray(s.spared)) s.spared = [];
    if (!Array.isArray(s.economyLog)) s.economyLog = [];
    if (!s.rel || typeof s.rel !== "object") s.rel = {};
    if (!s.relationships || typeof s.relationships !== "object") s.relationships = {};
    if (!s.npcState || typeof s.npcState !== "object") s.npcState = { trust: {}, memories: {}, stages: {} };
    if (!s.npcState.trust || typeof s.npcState.trust !== "object") s.npcState.trust = {};
    if (!s.npcState.memories || typeof s.npcState.memories !== "object") s.npcState.memories = {};
    if (!s.npcState.stages || typeof s.npcState.stages !== "object") s.npcState.stages = {};
    if (!s.time || typeof s.time !== "object") s.time = {};
    if (!Number.isFinite(Number(s.time.elapsed))) {
      s.time.elapsed = (s.day - 1) * 1440 + 480;
    }
    s.time.elapsed = Math.max(0, Math.floor(Number(s.time.elapsed)));
    s.time.minute = s.time.elapsed % 1440;
    s.day = 1 + Math.floor(s.time.elapsed / 1440);
    if (!s.world || typeof s.world !== "object" || Array.isArray(s.world)) s.world = {};
    if (!s.world.weather) s.world.weather = "Clear";
    if (!Array.isArray(s.world.events)) s.world.events = [];
    if (!s.world.activeEvents || typeof s.world.activeEvents !== "object") s.world.activeEvents = {};
    if (!Array.isArray(s.world.rumours)) s.world.rumours = [];
    if (!s.world.frictions || typeof s.world.frictions !== "object") s.world.frictions = {};
    if (!Array.isArray(s.world.pendingCallbacks)) s.world.pendingCallbacks = [];
    if (!s.world.morale || typeof s.world.morale !== "object") s.world.morale = {};
    if (!Number.isFinite(Number(s.world.lastDay))) s.world.lastDay = s.day;
    s.carryCapacity = Math.max(30, (Number(s.st[0]) || 10) * 15);
    return s;
  }

  /* ---------------- CORE ENGINE FACTORY ---------------- */
  const bus = createBus();

  function ensureCore(s) {
    if (!s || typeof s !== "object") return null;
    if (!s.engine || typeof s.engine !== "object") {
      s.engine = { version: 1, migrations: [] };
    }
    if (!s.core || typeof s.core !== "object") {
      s.core = { inventory: {}, npcs: {}, flags: {} };
    }
    if (!s.core.inventory || typeof s.core.inventory !== "object") s.core.inventory = {};
    if (!s.core.npcs || typeof s.core.npcs !== "object") s.core.npcs = {};
    if (!s.core.flags || typeof s.core.flags !== "object") s.core.flags = {};
    return s.core;
  }

  function ensureNpcRecord(s, nameOrId) {
    const core = ensureCore(s);
    const id = resolveNpcId(nameOrId);
    if (!id) return null;
    if (!core.npcs[id]) {
      const def = NPC_BY_ID.get(id);
      core.npcs[id] = {
        id,
        name: def ? def.name : String(nameOrId),
        home: def ? def.home : null,
        role: def && def.role ? def.role : "npc",
        trust: 0,
        memories: []
      };
    }
    return core.npcs[id];
  }

  const inventory = {
    capacity(s) {
      if (!s) return 150;
      return Math.max(30, (Number(s.st && s.st[0]) || 10) * 15);
    },
    weight(s) {
      if (!s) return 0;
      let total = 0;
      // Supplies & currency
      total += Math.max(0, Number(s.food) || 0) * ITEMS.food.weight;
      total += Math.max(0, Number(s.water) || 0) * ITEMS.water.weight;
      total += Math.max(0, Number(s.potions) || 0) * ITEMS.potion.weight;
      total += Math.max(0, Number(s.gold) || 0) * 0.02;

      // economy.js S.inv map (handle legacy key 'leather' -> reinforced_leather)
      const seenCanonicalIds = new Set();
      if (s.inv && typeof s.inv === "object") {
        Object.entries(s.inv).forEach(([k, qty]) => {
          const n = Math.max(0, Number(qty) || 0);
          if (!n) return;
          const def = getItem(k, "inv");
          total += (def ? def.weight : 2) * n;
          if (def) seenCanonicalIds.add(def.id);
        });
      }

      // world_systems.js S.inventory array
      if (Array.isArray(s.inventory)) {
        s.inventory.forEach((x) => {
          if (!x) return;
          const qty = Math.max(0, Number(x.qty) || 1);
          const def = getItem(x.id || x.name);
          const unitW = def ? def.weight : (Number.isFinite(Number(x.weight)) ? Number(x.weight) : 1);
          total += unitW * qty;
          if (def) seenCanonicalIds.add(def.id);
        });
      }

      // Legacy S.items string list
      const itemSet = new Set();
      if (Array.isArray(s.items)) {
        s.items.forEach((name) => {
          if (!name) return;
          itemSet.add(name);
          const def = getItem(name);
          if (def && seenCanonicalIds.has(def.id)) return;
          total += def ? def.weight : 2;
        });
      }

      // Legacy S.gearOwned list (deduped against S.items and already-counted canonical IDs)
      if (Array.isArray(s.gearOwned)) {
        s.gearOwned.forEach((name) => {
          if (!name || itemSet.has(name)) return;
          const def = getItem(name);
          if (def && seenCanonicalIds.has(def.id)) return;
          total += def ? def.weight : 5;
        });
      }

      // Crafting materials
      if (s.materials && typeof s.materials === "object") {
        ["iron", "wood", "leather", "cloth", "salt"].forEach((k) => {
          const n = Math.max(0, Number(s.materials[k]) || 0);
          if (n) total += n * ITEMS[k].weight;
        });
      }

      return Math.round(total * 10) / 10;
    },
    isEncumbered(s) {
      return this.weight(s) > this.capacity(s);
    },
    syncFromLegacy(s) {
      const core = ensureCore(s);
      if (!core) return {};
      const bag = {};
      const addCount = (id, qty) => {
        const n = Math.max(0, Number(qty) || 0);
        if (!id || !n) return;
        bag[id] = (bag[id] || 0) + n;
      };
      addCount("food", s.food);
      addCount("water", s.water);
      addCount("potion", s.potions);
      if (s.inv && typeof s.inv === "object") {
        Object.entries(s.inv).forEach(([k, qty]) => {
          const def = getItem(k, "inv");
          addCount(def ? def.id : normalizeSlug(k), qty);
        });
      }
      if (s.materials && typeof s.materials === "object") {
        ["iron", "wood", "leather", "cloth", "salt"].forEach((k) => addCount(k, s.materials[k]));
      }
      if (Array.isArray(s.inventory)) {
        s.inventory.forEach((x) => {
          if (!x) return;
          const def = getItem(x.id || x.name);
          const id = def ? def.id : normalizeSlug(x.id || x.name);
          addCount(id, x.qty || 1);
        });
      }
      if (Array.isArray(s.items)) {
        s.items.forEach((name) => {
          const def = getItem(name);
          const id = def ? def.id : normalizeSlug(name);
          if (!bag[id]) addCount(id, 1);
        });
      }
      if (Array.isArray(s.gearOwned)) {
        s.gearOwned.forEach((name) => {
          const def = getItem(name);
          const id = def ? def.id : normalizeSlug(name);
          if (!bag[id]) addCount(id, 1);
        });
      }
      core.inventory = bag;
      return bag;
    },
    add(s, idOrName, qty) {
      if (!s) return 0;
      const n = Math.max(0, Number(qty) || 1);
      const core = ensureCore(s);
      const def = getItem(idOrName);
      const id = def ? def.id : normalizeSlug(idOrName);
      if (id === "food") s.food = (Number(s.food) || 0) + n;
      else if (id === "water") s.water = (Number(s.water) || 0) + n;
      else if (id === "potion") s.potions = (Number(s.potions) || 0) + n;
      else if (["iron", "wood", "leather", "cloth", "salt"].includes(id)) {
        s.materials = s.materials || {};
        s.materials[id] = (Number(s.materials[id]) || 0) + n;
      } else if (def && def.legacyInvKey) {
        s.inv = s.inv || {};
        s.inv[def.legacyInvKey] = (Number(s.inv[def.legacyInvKey]) || 0) + n;
      } else if (def && (def.category === "equipment" || def.category === "trade" || def.category === "consumable")) {
        s.inv = s.inv || {};
        s.inv[id] = (Number(s.inv[id]) || 0) + n;
      } else {
        s.inventory = Array.isArray(s.inventory) ? s.inventory : [];
        const existing = s.inventory.find((x) => x.id === id);
        if (existing) existing.qty += n;
        else s.inventory.push({ id, name: def ? def.name : String(idOrName), qty: n, weight: def ? def.weight : 2 });
      }
      core.inventory[id] = (core.inventory[id] || 0) + n;
      bus.emit("item:changed", { id, delta: n, total: core.inventory[id], action: "add" });
      return core.inventory[id];
    },
    remove(s, idOrName, qty) {
      if (!s) return false;
      const n = Math.max(0, Number(qty) || 1);
      const core = ensureCore(s);
      const def = getItem(idOrName);
      const id = def ? def.id : normalizeSlug(idOrName);
      if (id === "food") {
        if ((Number(s.food) || 0) < n) return false;
        s.food -= n;
      } else if (id === "water") {
        if ((Number(s.water) || 0) < n) return false;
        s.water -= n;
      } else if (id === "potion") {
        if ((Number(s.potions) || 0) < n) return false;
        s.potions -= n;
      } else if (["iron", "wood", "leather", "cloth", "salt"].includes(id)) {
        if (!s.materials || (Number(s.materials[id]) || 0) < n) return false;
        s.materials[id] -= n;
      } else if (def && def.legacyInvKey && s.inv && (Number(s.inv[def.legacyInvKey]) || 0) >= n) {
        s.inv[def.legacyInvKey] -= n;
        if (s.inv[def.legacyInvKey] <= 0) delete s.inv[def.legacyInvKey];
      } else if (s.inv && (Number(s.inv[id]) || 0) >= n) {
        s.inv[id] -= n;
        if (s.inv[id] <= 0) delete s.inv[id];
      } else if (Array.isArray(s.inventory)) {
        const idx = s.inventory.findIndex((x) => x.id === id);
        if (idx === -1 || s.inventory[idx].qty < n) return false;
        s.inventory[idx].qty -= n;
        if (s.inventory[idx].qty <= 0) s.inventory.splice(idx, 1);
      } else {
        return false;
      }
      core.inventory[id] = Math.max(0, (core.inventory[id] || n) - n);
      if (core.inventory[id] === 0) delete core.inventory[id];
      bus.emit("item:changed", { id, delta: -n, total: core.inventory[id] || 0, action: "remove" });
      return true;
    },
    count(s, idOrName) {
      if (!s) return 0;
      const core = ensureCore(s);
      const def = getItem(idOrName);
      const id = def ? def.id : normalizeSlug(idOrName);
      if (id === "food") return Math.max(0, Number(s.food) || 0);
      if (id === "water") return Math.max(0, Number(s.water) || 0);
      if (id === "potion") return Math.max(0, Number(s.potions) || 0);
      return core.inventory[id] || 0;
    }
  };

  const npcs = {
    resolveId: resolveNpcId,
    get(s, nameOrId) {
      return ensureNpcRecord(s, nameOrId);
    },
    getTrust(s, nameOrId) {
      const rec = ensureNpcRecord(s, nameOrId);
      return rec ? rec.trust : 0;
    },
    setTrust(s, nameOrId, delta, reason) {
      const rec = ensureNpcRecord(s, nameOrId);
      if (!rec) return 0;
      rec.trust = Math.round((rec.trust + (Number(delta) || 0)) * 100) / 100;
      // Sync back to legacy stores so all existing UI layers reflect changes immediately
      s.rel = s.rel || {};
      s.rel[rec.name] = rec.trust;
      s.npcState = s.npcState || { trust: {}, memories: {}, stages: {} };
      s.npcState.trust = s.npcState.trust || {};
      s.npcState.trust[rec.id] = rec.trust;
      s.relationships = s.relationships || {};
      s.relationships[rec.id] = rec.trust;
      if (reason) this.addMemory(s, rec.id, reason);
      bus.emit("npc:interacted", { id: rec.id, name: rec.name, delta, trust: rec.trust, reason: reason || "" });
      return rec.trust;
    },
    addMemory(s, nameOrId, text, meta) {
      const rec = ensureNpcRecord(s, nameOrId);
      if (!rec || !text) return;
      const entry = {
        day: s.day || 1,
        time: time.clockLabel(s),
        text: String(text),
        meta: meta || null
      };
      // Avoid exact consecutive duplicate memory entries
      const last = rec.memories[rec.memories.length - 1];
      if (!last || last.text !== entry.text || last.day !== entry.day) {
        rec.memories.push(entry);
        rec.memories = rec.memories.slice(-30);
      }
      s.npcState = s.npcState || { trust: {}, memories: {}, stages: {} };
      s.npcState.memories = s.npcState.memories || {};
      s.npcState.memories[rec.id] = rec.memories.map((m) => `Day ${m.day}: ${m.text}`);
    },
    getMemories(s, nameOrId) {
      const rec = ensureNpcRecord(s, nameOrId);
      return rec ? rec.memories.slice() : [];
    },
    syncFromLegacy(s) {
      ensureCore(s);
      // Merge trust from S.rel, S.relationships, and S.npcState.trust without double-counting
      const bestTrust = new Map();
      const ingestTrust = (key, val) => {
        const id = resolveNpcId(key);
        const num = Number(val);
        if (!id || !Number.isFinite(num)) return;
        const prev = bestTrust.get(id);
        if (prev === undefined || Math.abs(num) > Math.abs(prev)) {
          bestTrust.set(id, num);
        }
      };
      if (s.rel && typeof s.rel === "object") {
        Object.entries(s.rel).forEach(([k, v]) => ingestTrust(k, v));
      }
      if (s.relationships && typeof s.relationships === "object") {
        Object.entries(s.relationships).forEach(([k, v]) => ingestTrust(k, v));
      }
      if (s.npcState && s.npcState.trust && typeof s.npcState.trust === "object") {
        Object.entries(s.npcState.trust).forEach(([k, v]) => ingestTrust(k, v));
      }
      bestTrust.forEach((trust, id) => {
        const rec = ensureNpcRecord(s, id);
        if (rec) rec.trust = trust;
      });
      // Merge memories from S.npcState.memories
      if (s.npcState && s.npcState.memories && typeof s.npcState.memories === "object") {
        Object.entries(s.npcState.memories).forEach(([k, list]) => {
          const rec = ensureNpcRecord(s, k);
          if (!rec || !Array.isArray(list)) return;
          list.forEach((m) => {
            const text = typeof m === "string" ? m : (m && m.text) || "";
            if (!text) return;
            if (!rec.memories.some((existing) => existing.text === text)) {
              rec.memories.push({ day: s.day || 1, time: time.clockLabel(s), text, meta: null });
            }
          });
          rec.memories = rec.memories.slice(-30);
        });
      }
      // Backfill S.core.npcs entries if S.rel has legacy names like Orrin / Orrin the Mapmaker
      Object.values(s.core.npcs).forEach((rec) => {
        s.npcState = s.npcState || { trust: {}, memories: {}, stages: {} };
        s.npcState.trust[rec.id] = rec.trust;
        s.relationships = s.relationships || {};
        s.relationships[rec.id] = rec.trust;
      });
      return s.core.npcs;
    }
  };

  /* ---------------- CONSEQUENCE FLAGS LEDGER ---------------- */
  const flags = {
    set(s, key, data) {
      if (!s || !key) return null;
      const core = ensureCore(s);
      const record = {
        key: String(key),
        value: data && data.value !== undefined ? data.value : true,
        day: s.day || 1,
        time: time.clockLabel(s),
        at: s.at || null,
        actor: (data && data.actor) ? resolveNpcId(data.actor) : null,
        type: (data && data.type) ? String(data.type) : "choice",
        tags: (data && Array.isArray(data.tags)) ? data.tags.slice() : []
      };
      core.flags[record.key] = record;
      bus.emit("flag:set", record);
      return record;
    },
    get(s, key) {
      if (!s || !s.core || !s.core.flags) return null;
      return s.core.flags[key] || null;
    },
    has(s, key) {
      return Boolean(this.get(s, key));
    },
    query(s, predicate) {
      if (!s || !s.core || !s.core.flags) return [];
      const all = Object.values(s.core.flags);
      return typeof predicate === "function" ? all.filter(predicate) : all;
    },
    list(s) {
      return this.query(s);
    }
  };

  /* ---------------- TIME ENGINE ---------------- */
  const time = {
    costs: ACTION_COSTS,
    costFor(actionOrMinutes) {
      if (typeof actionOrMinutes === "number" && Number.isFinite(actionOrMinutes)) {
        return Math.max(0, Math.floor(actionOrMinutes));
      }
      if (typeof actionOrMinutes === "string" && Object.prototype.hasOwnProperty.call(ACTION_COSTS, actionOrMinutes)) {
        return ACTION_COSTS[actionOrMinutes];
      }
      return 0;
    },
    clockLabel(s) {
      const minute = s && s.time && Number.isFinite(Number(s.time.minute)) ? Number(s.time.minute) : 480;
      const m = ((Math.floor(minute) % 1440) + 1440) % 1440;
      const h = Math.floor(m / 60);
      const mi = m % 60;
      return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0");
    },
    phase(s) {
      const minute = s && s.time && Number.isFinite(Number(s.time.minute)) ? Number(s.time.minute) : 480;
      const h = Math.floor((((minute % 1440) + 1440) % 1440) / 60);
      if (h < 5) return "Late night";
      if (h < 7) return "Dawn";
      if (h < 12) return "Morning";
      if (h < 17) return "Afternoon";
      if (h < 20) return "Dusk";
      if (h < 22) return "Evening";
      return "Night";
    },
    advance(s, actionOrMinutes, reason, hooks) {
      if (!s) return null;
      repairSave(s);
      const minutes = this.costFor(actionOrMinutes);
      const oldDay = s.day;
      s.time.elapsed += minutes;
      s.time.minute = s.time.elapsed % 1440;
      s.day = 1 + Math.floor(s.time.elapsed / 1440);
      const daysPassed = s.day - oldDay;
      let hungry = 0;
      let thirsty = 0;

      if (daysPassed > 0) {
        // Process EVERY elapsed day with no artificial cap.
        for (let i = 1; i <= daysPassed; i++) {
          const day = oldDay + i;
          if (s.food > 0) s.food--;
          else {
            s.hp = Math.max(1, (s.hp || 1) - 2);
            hungry++;
          }
          if (s.water > 0) s.water--;
          else {
            s.hp = Math.max(1, (s.hp || 1) - 3);
            thirsty++;
          }
          if (hooks && typeof hooks.onDay === "function") {
            hooks.onDay(day, s);
          }
        }
      }

      if (s.travel) s.travel.provisions = Math.min(s.food, s.water);
      if (s.world) s.world.lastDay = s.day;
      ensureCore(s);
      s.core.inventory.food = s.food;
      s.core.inventory.water = s.water;

      const summary = {
        minutes,
        daysPassed,
        oldDay,
        newDay: s.day,
        clock: this.clockLabel(s),
        phase: this.phase(s),
        hungry,
        thirsty,
        reason: reason || ""
      };
      if (minutes > 0 || daysPassed > 0) {
        bus.emit("time:advanced", summary);
      }
      return summary;
    }
  };

  /* ---------------- CANONICAL CURRENT-LOCATION CONTEXT ---------------- */
  // s.at remains the persistent world-region anchor used by maps, travel and NPC systems.
  // While a delve is active, this resolver makes the dungeon the sole current location
  // and retains the parent region only as contextual metadata.
  const location = {
    current(s, subarea) {
      if (!s || typeof s !== "object") {
        return { type: "unknown", area: "Unknown location", subarea: null, label: "Unknown location" };
      }
      const delve = s.core && s.core.delve;
      if (delve && delve.active) {
        // The dungeon replaces the surface region as the current area. Keep the
        // entrance region only as parent metadata for maps/travel and world systems.
        const area = String(delve.biomeLabel || "Dungeon");
        const parentRegion = String(delve.place || s.at || "Unknown region");
        const fullDetail = String(subarea || area + " — Underground");
        const prefix = area + " — ";
        const detail = fullDetail.startsWith(prefix) ? fullDetail.slice(prefix.length) : fullDetail;
        return { type: "dungeon", area, parentRegion, subarea: detail, label: area + " — " + detail };
      }
      const area = String(s.at || "Unknown location");
      const detail = subarea ? String(subarea) : null;
      return { type: "surface", area, subarea: detail, label: detail ? area + " — " + detail : area };
    }
  };

  /* ---------------- MIGRATION & BACKUPS ---------------- */
  const save = {
    SCHEMA_VERSION,
    computeChecksum,
    verify: verifySave,
    repair: repairSave,
    migrate(saveObj, options) {
      if (!saveObj || typeof saveObj !== "object") return null;
      const opts = options || {};
      const fromVersion = (saveObj.engine && Number(saveObj.engine.version)) || 1;
      const alreadyCurrent = fromVersion >= SCHEMA_VERSION && saveObj.core && saveObj.core.inventory && saveObj.core.npcs && saveObj.core.flags;

      // Repair structural issues before syncing
      repairSave(saveObj);
      ensureCore(saveObj);

      // Always keep canonical inventory and NPCs reconciled idempotently
      inventory.syncFromLegacy(saveObj);
      npcs.syncFromLegacy(saveObj);

      // Seed consequence flags from legacy spared list if missing
      if (Array.isArray(saveObj.spared)) {
        saveObj.spared.forEach((name) => {
          const key = "spared:" + normalizeSlug(name);
          if (!saveObj.core.flags[key]) {
            flags.set(saveObj, key, { type: "spared", actor: name, tags: ["mercy"] });
          }
        });
      }

      if (!alreadyCurrent) {
        if (opts.storage && opts.key) {
          this.backup(opts.storage, opts.key, saveObj, `pre-v${SCHEMA_VERSION}`);
        }
        saveObj.engine.version = SCHEMA_VERSION;
        saveObj.engine.lastMigrationFrom = fromVersion;
        saveObj.engine.migrations = Array.isArray(saveObj.engine.migrations) ? saveObj.engine.migrations : [];
        saveObj.engine.migrations.push({
          from: fromVersion,
          to: SCHEMA_VERSION,
          at: new Date().toISOString()
        });
        saveObj.engine.migrations = saveObj.engine.migrations.slice(-10);
        bus.emit("state:migrated", { from: fromVersion, to: SCHEMA_VERSION, day: saveObj.day });
      }
      saveObj.engine.checksum = computeChecksum(JSON.stringify({
        day: saveObj.day,
        gold: saveObj.gold,
        hp: saveObj.hp,
        journalLen: saveObj.journal.length,
        version: saveObj.engine.version
      }));
      return saveObj;
    },
    backup(storage, key, saveObj, label) {
      if (!storage || typeof storage.setItem !== "function" || !saveObj) return false;
      try {
        const raw = JSON.stringify(saveObj);
        const backupKey = `${key}_backup_${label || "auto"}`;
        storage.setItem(backupKey, JSON.stringify({
          savedAt: new Date().toISOString(),
          checksum: computeChecksum(raw),
          data: saveObj
        }));
        return true;
      } catch (e) {
        return false;
      }
    }
  };

  /* ---------------- BROWSER BOOTSTRAP ---------------- */
  const liveS = (typeof window !== "undefined" && typeof window.S !== "undefined") ? window.S : globalScope.S;
  if (typeof window !== "undefined" && liveS) {
    save.migrate(liveS, {
      storage: typeof localStorage !== "undefined" ? localStorage : null,
      key: typeof globalScope.KEY === "string" ? globalScope.KEY : "hollow-crown"
    });
  }

  return {
    SCHEMA_VERSION,
    bus,
    ACTION_COSTS,
    ITEMS,
    NPC_DEFS,
    items: {
      get: getItem,
      weightOf: weightOfItem,
      list: () => Object.values(ITEMS)
    },
    inventory,
    npcs,
    flags,
    time,
    location,
    save
  };
});
