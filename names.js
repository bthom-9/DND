/* THE HOLLOW CROWN — ENHANCED FANTASY NAME GENERATOR
 * Race-aware syllable & surname generator for character creation and NPCs.
 * Supports pronounceable phonotactics, regional/role epithets, anti-repetition,
 * and deterministic seeding. Overrides window.fantasyName() in the browser.
 */
(function (root, factory) {
  const attach = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = attach;
  }
  if (typeof window !== "undefined") {
    const api = attach(window.HC);
    window.fantasyName = (race, opts) => api.hero(race, opts);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CULTURES = {
    Human: {
      pre: ["Al", "Bran", "Cal", "Cor", "Dar", "Ed", "Gar", "Hal", "Jor", "Kael", "Mar", "Nor", "Os", "Row", "Sel", "Tor", "Val", "Wil"],
      mid: ["a", "e", "i", "o", "en", "ar", "in", "or", "el", "an"],
      suf: ["ric", "wen", "an", "eth", "is", "on", "da", "lin", "va", "us", "en", "ia", "th", "rd"],
      surA: ["Ash", "Black", "Briar", "Crow", "Dun", "Fair", "Gray", "Hart", "Hollow", "Mill", "Oak", "Red", "Salt", "Stone", "Thorn", "West"],
      surB: ["brook", "ford", "field", "hall", "keep", "mere", "ridge", "shaw", "vale", "ward", "well", "wick", "wood"]
    },
    Elf: {
      pre: ["Ae", "Ara", "Cae", "Ela", "Fae", "Gal", "Ily", "Lia", "Lor", "Mae", "Nae", "Syl", "Tha", "Vae", "Zyl"],
      mid: ["la", "li", "na", "re", "ri", "th", "va", "ve", "in", "el"],
      suf: ["riel", "thil", "wen", "ion", "is", "ara", "eth", "iel", "wyn", "or", "al", "ea"],
      surA: ["Dawn", "Even", "Gale", "Leaf", "Moon", "Night", "Silver", "Star", "Sun", "Whisper", "Willow"],
      surB: ["bough", "brook", "gleam", "petal", "shade", "song", "spire", "step", "vale", "weaver", "wind"]
    },
    Dwarf: {
      pre: ["Bal", "Bor", "Dain", "Dor", "Dur", "Far", "Gim", "Har", "Kaz", "Kil", "Mor", "Nor", "Thar", "Thor", "Var", "Zul"],
      mid: ["a", "o", "u", "ar", "or", "un", "dr", "gr"],
      suf: ["in", "ik", "im", "ok", "or", "un", "ga", "da", "li", "mir", "grim", "dun"],
      surA: ["Anvil", "Bronze", "Coal", "Copper", "Deep", "Flint", "Gold", "Granite", "Iron", "Ore", "Rune", "Stone"],
      surB: ["beard", "brow", "delver", "fist", "forge", "hammer", "hand", "helm", "mantle", "shield", "vein"]
    },
    Halfling: {
      pre: ["Bil", "Bram", "Cor", "Fin", "Gar", "Hob", "Lin", "Mer", "Mil", "Ned", "Pip", "Ros", "Sam", "Tob", "Wil"],
      mid: ["a", "e", "i", "o", "er", "in", "lo", "ry"],
      suf: ["bo", "by", "co", "da", "do", "ly", "na", "ny", "ra", "ry", "ta", "to"],
      surA: ["Apple", "Bramble", "Clover", "Good", "Green", "Hill", "Honey", "Kettle", "Meadow", "Plum", "Sweet", "Tea"],
      surB: ["barrel", "bottom", "burrow", "foot", "hedge", "leaf", "meadow", "pot", "reed", "thorn", "water"]
    },
    Dragonborn: {
      pre: ["Arj", "Bal", "Bhar", "Don", "Ghe", "Hes", "Kri", "Med", "Nad", "Pan", "Pat", "Rha", "Sha", "Tar", "Tor"],
      mid: ["a", "e", "i", "o", "ar", "as", "ir", "or"],
      suf: ["han", "ash", "aar", "ar", "eth", "ion", "ix", "on", "or", "rax", "rin", "var"],
      surA: ["Cinder", "Crest", "Drak", "Ember", "Flame", "Frost", "Kerr", "Norix", "Pyre", "Scale", "Turn"],
      surB: ["borne", "claw", "fang", "hearth", "hylon", "ius", "maw", "scorch", "shard", "wing"]
    },
    Gnome: {
      pre: ["Al", "Bim", "Bod", "Dim", "El", "Fon", "Ger", "Jeb", "Nam", "Or", "Pip", "Pog", "Ro", "Sin", "Zook"],
      mid: ["a", "e", "i", "o", "bl", "di", "le", "ni", "ti"],
      suf: ["ble", "din", "do", "gle", "kin", "ly", "na", "ni", "ny", "ok", "on", "wick"],
      surA: ["Bright", "Clock", "Cog", "Copper", "Fizz", "Glim", "Nimble", "Pebble", "Spark", "Tinker", "Wren"],
      surB: ["bell", "button", "cap", "cog", "gear", "knot", "lock", "needle", "spark", "spring", "wick"]
    },
    "Half-Elf": {
      pre: ["Ae", "Al", "Cal", "El", "Kae", "Lia", "Lor", "Mar", "Nae", "Or", "Row", "Sel", "Syl", "Tael", "Val"],
      mid: ["a", "e", "i", "o", "ar", "el", "in", "la", "ri"],
      suf: ["en", "eth", "iel", "in", "is", "lin", "or", "ra", "riel", "wen", "yn"],
      surA: ["Amber", "Ash", "Dawn", "Fair", "Gray", "Moon", "Reed", "Silver", "Star", "Wind"],
      surB: ["brook", "ford", "gleam", "mere", "shade", "song", "vale", "ward", "wood"]
    },
    "Half-Orc": {
      pre: ["Den", "Feng", "Gell", "Grum", "Henk", "Holg", "Krus", "Murn", "Ront", "Shump", "Thokk", "Urz", "Varg"],
      mid: ["a", "o", "u", "ar", "gr", "ok", "ur"],
      suf: ["ak", "ar", "ch", "g", "k", "ok", "or", "ug", "uk", "ur", "z"],
      surA: ["Ash", "Black", "Bone", "Crag", "Gore", "Grim", "Iron", "Red", "Scar", "Skull", "Stone"],
      surB: ["biter", "breaker", "fang", "fist", "hide", "maw", "rend", "tooth", "tusk"]
    },
    Tiefling: {
      pre: ["Ak", "Am", "Bry", "Dam", "Ek", "Kai", "Leu", "Mal", "Mor", "Ori", "Pel", "Ri", "Ther", "Val", "Zai"],
      mid: ["a", "e", "i", "o", "ai", "en", "is", "or", "ra"],
      suf: ["os", "non", "is", "ias", "on", "us", "ia", "eth", "ra", "va", "x"],
      surA: ["Ash", "Cinder", "Creed", "Dread", "Dusk", "Fate", "Gloom", "Oath", "Sorrow", "Vex", "Woe"],
      surB: ["born", "brand", "charm", "fall", "flame", "grace", "kiss", "mark", "pact", "thorn", "veil"]
    }
  };

  const ROLE_TITLES = {
    smith: ["the Smith", "Ironhand", "the Forgemaster", "Anvil-Keeper"],
    innkeeper: ["the Innkeeper", "Hearth-Keeper", "of the Lantern"],
    merchant: ["the Trader", "Pack-Master", "the Factor", "the Broker"],
    guard: ["the Watchman", "Road-Warden", "Shield-Bearer"],
    scholar: ["the Scribe", "Archivist", "the Lamp-Scholar"],
    mapmaker: ["the Cartographer", "Chart-Keeper", "Road-Reader"],
    healer: ["the Apothecary", "Herb-Witch", "Balm-Maker"],
    sailor: ["the Pilot", "Salt-Hand", "Net-Mender", "Quay-Master"],
    rogue: ["the Whisper", "Cut-Purse", "the Fence", "Shadow-Step"]
  };

  const REGIONS = ["Emberford", "Greyhall", "Saltmarrow", "Port Gilden", "Mirewood", "Khaz Morun", "Sylvaneth", "Aeralis", "Moonwell", "Glasshollow"];

  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1;
  }

  function makeRng(seed) {
    if (seed == null) return Math.random;
    let x = hashSeed(seed);
    return () => {
      x ^= x << 13; x >>>= 0;
      x ^= x >> 17; x >>>= 0;
      x ^= x << 5;  x >>>= 0;
      return x / 4294967296;
    };
  }

  function pick(arr, rng) {
    return arr[Math.floor(rng() * arr.length) % arr.length];
  }

  function cleanWord(raw) {
    // Collapse awkward triple letters or harsh vowel pileups
    let w = String(raw || "").replace(/([a-z])\1\1+/gi, "$1$1");
    w = w.replace(/([aeiou])\1\1+/gi, "$1");
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }

  function attachNames(HC) {
    const recent = [];

    function cultureFor(race) {
      if (race && CULTURES[race]) return { key: race, data: CULTURES[race] };
      const match = Object.keys(CULTURES).find((k) => k.toLowerCase() === String(race || "").toLowerCase());
      if (match) return { key: match, data: CULTURES[match] };
      return { key: "Human", data: CULTURES.Human };
    }

    function buildFirst(cult, rng) {
      const useMid = rng() < 0.42;
      const raw = useMid
        ? pick(cult.pre, rng) + pick(cult.mid, rng) + pick(cult.suf, rng)
        : pick(cult.pre, rng) + pick(cult.suf, rng);
      return cleanWord(raw);
    }

    function buildSurname(cult, rng) {
      return cleanWord(pick(cult.surA, rng) + pick(cult.surB, rng));
    }

    function hero(race, opts) {
      const o = opts || {};
      const rng = makeRng(o.seed);
      const { data } = cultureFor(race);
      const includeSurname = o.surname !== false;
      let candidate = "";
      for (let attempt = 0; attempt < 12; attempt++) {
        const first = buildFirst(data, rng);
        candidate = includeSurname ? `${first} ${buildSurname(data, rng)}` : first;
        if (o.seed != null || !recent.includes(candidate)) break;
      }
      if (o.seed == null) {
        recent.push(candidate);
        if (recent.length > 25) recent.shift();
      }
      return candidate;
    }

    function npc(role, race, opts) {
      const o = opts || {};
      const rng = makeRng(o.seed);
      const rKey = race || pick(Object.keys(CULTURES), rng);
      const { key, data } = cultureFor(rKey);
      const first = buildFirst(data, rng);
      const surname = buildSurname(data, rng);
      const roleKey = role && ROLE_TITLES[String(role).toLowerCase()] ? String(role).toLowerCase() : null;
      const title = o.title || (roleKey ? pick(ROLE_TITLES[roleKey], rng) : `of ${pick(REGIONS, rng)}`);
      const display = o.withSurname ? `${first} ${surname} ${title}` : `${first} ${title}`;
      return { first, surname, title, display, race: key, role: roleKey || "traveller" };
    }

    const api = {
      CULTURES: Object.keys(CULTURES),
      ROLE_TITLES,
      hero,
      npc,
      recent: () => recent.slice()
    };

    if (HC) HC.names = api;
    return api;
  }

  return attachNames;
});
