/* THE HOLLOW CROWN — ITEM AFFIX, RARITY, DURABILITY & CAMP CRAFTING MATRIX
 * Attaches to HC:
 *   HC.items    — Rarity tiers (Common/Masterwork/Relic), affixes & durability tracking
 *   HC.crafting — Recipes tied directly to regional exports (ore, iron, herbs, wood, salt, silk, stone, food)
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

  const RARITIES = {
    common:     { id: "common",     label: "Common",     color: "#b9b2a4", valueMult: 1.0, statBonus: 0, maxDur: 60 },
    masterwork: { id: "masterwork", label: "Masterwork", color: "#62b5b0", valueMult: 1.6, statBonus: 1, maxDur: 90 },
    relic:      { id: "relic",      label: "Relic",      color: "#d9a441", valueMult: 2.6, statBonus: 2, maxDur: 120 }
  };

  const AFFIXES = [
    { id: "keen",        label: "Keen",         tag: "+1 weapon check" },
    { id: "wardens",     label: "Warden's",     tag: "+1 guard defense" },
    { id: "whispering",  label: "Whispering",   tag: "+1 stealth & pick" },
    { id: "tideblessed", label: "Tide-Blessed", tag: "-1 storm drain" },
    { id: "ashen",       label: "Ashen",        tag: "+2 fire/torch utility" },
    { id: "vigilant",    label: "Vigilant",     tag: "+1 ambush watch" }
  ];

  const RECIPES = [
    { id: "field_bandage",  name: "Field Bandage",       rarity: "common",     cost: { herbs: 2 },                  effect: "Heals +10 HP when used" },
    { id: "whetstone_oil",  name: "Whetstone Oil",       rarity: "common",     cost: { ore: 1, herbs: 1 },          effect: "Repairs +40 durability on gear" },
    { id: "trail_rations",  name: "Salted Trail Rations",rarity: "common",     cost: { food: 1, salt: 1 },          effect: "Eases long-road fatigue" },
    { id: "mw_blade",       name: "Masterwork Blade",    rarity: "masterwork", cost: { iron: 2, wood: 1 },          effect: "Forged weapon with random affix" },
    { id: "shadow_cloak",   name: "Shadow Cloak",        rarity: "masterwork", cost: { silk: 2, herbs: 1 },         effect: "Stealth cloak with random affix" },
    { id: "relic_censer",   name: "Relic Ward Censer",   rarity: "relic",      cost: { iron: 1, silk: 1, stone: 1 },effect: "Rare protective charm" }
  ];

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureGear(s) {
    s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
    if (!Array.isArray(s.core.craftedGear)) s.core.craftedGear = [];
    if (!s.core.materials || typeof s.core.materials !== "object") s.core.materials = {};
    return s.core;
  }

  function conditionLabel(dur, maxDur) {
    const pct = maxDur > 0 ? dur / maxDur : 0;
    if (pct >= 0.8) return "Pristine";
    if (pct >= 0.45) return "Worn";
    if (pct > 0) return "Cracked";
    return "Broken";
  }

  function attachCrafting(HC) {
    if (!HC || !HC.bus) return HC;

    function createItem(baseName, rarityId, affixId) {
      const rarity = RARITIES[rarityId] || RARITIES.common;
      const affix = affixId
        ? AFFIXES.find((a) => a.id === affixId) || AFFIXES[0]
        : (rarityId === "common" ? null : AFFIXES[Math.floor(Math.random() * AFFIXES.length)]);
      return {
        id: `it_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
        name: affix ? `${affix.label} ${baseName}` : baseName,
        baseName,
        rarity: rarity.id,
        rarityLabel: rarity.label,
        color: rarity.color,
        statBonus: rarity.statBonus,
        affix: affix ? affix.id : null,
        affixTag: affix ? affix.tag : null,
        durability: rarity.maxDur,
        maxDurability: rarity.maxDur
      };
    }

    function degrade(item, amount) {
      if (!item) return null;
      item.durability = Math.max(0, (Number(item.durability) || 0) - Math.max(1, Number(amount) || 1));
      return { durability: item.durability, condition: conditionLabel(item.durability, item.maxDurability) };
    }

    function repair(item, amount) {
      if (!item) return null;
      const max = Number(item.maxDurability) || 60;
      item.durability = Math.min(max, (Number(item.durability) || 0) + Math.max(1, Number(amount) || 25));
      return { durability: item.durability, condition: conditionLabel(item.durability, max) };
    }

    function addMaterial(s, mat, qty) {
      const core = ensureGear(s);
      core.materials[mat] = (core.materials[mat] || 0) + Math.max(1, Number(qty) || 1);
      return core.materials[mat];
    }

    function canCraft(s, recipeId) {
      const rec = RECIPES.find((r) => r.id === recipeId);
      if (!rec || !s) return false;
      const mats = ensureGear(s).materials;
      return Object.entries(rec.cost).every(([k, need]) => (mats[k] || 0) >= need);
    }

    function craft(s, recipeId, affixId) {
      const rec = RECIPES.find((r) => r.id === recipeId);
      if (!rec) return { ok: false, error: "Unknown recipe." };
      const core = ensureGear(s);
      if (!canCraft(s, recipeId)) return { ok: false, error: "Missing required regional materials." };

      Object.entries(rec.cost).forEach(([k, need]) => {
        core.materials[k] = Math.max(0, (core.materials[k] || 0) - need);
      });

      const item = createItem(rec.name, rec.rarity, affixId);
      core.craftedGear.push(item);
      if (recipeId === "field_bandage" && Number.isFinite(Number(s.hp))) {
        const max = Number(s.max) || Number(s.hp);
        s.hp = Math.min(max, Number(s.hp) + 10);
      }
      if (recipeId === "whetstone_oil" && core.craftedGear.length > 1) {
        repair(core.craftedGear[0], 40);
      }
      HC.bus.emit("crafting:crafted", { recipeId, item: item.name, rarity: item.rarity });
      return { ok: true, item };
    }

    function renderPanelHtml(s) {
      if (!s) return "";
      const core = ensureGear(s);
      const mats = Object.entries(core.materials).filter(([, n]) => n > 0).map(([k, n]) => `${esc(k)} ×${n}`).join(", ") || "None yet";
      const gearList = core.craftedGear.length
        ? core.craftedGear.slice(-5).map((g) => `<p class="dim" style="margin:2px 0"><b style="color:${esc(g.color)}">${esc(g.name)}</b> [${esc(g.rarityLabel)}] · ${g.durability}/${g.maxDurability} (${conditionLabel(g.durability, g.maxDurability)})${g.affixTag ? ` · ${esc(g.affixTag)}` : ""}</p>`).join("")
        : `<p class="dim">No forged or crafted gear yet.</p>`;
      const recBtns = RECIPES.map((r) => {
        const costStr = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(" + ");
        const ok = canCraft(s, r.id);
        return `<button type="button"${ok ? "" : " disabled"} onclick="if(window.HC&&HC.crafting){HC.crafting.craft(S,'${r.id}');if(typeof save==='function')save();if(typeof draw==='function')draw();}">${esc(r.name)} (${esc(costStr)})</button>`;
      }).join(" ");

      return `<section data-hc-crafting="1" style="margin-top:12px;padding:10px;border:1px solid var(--line,#444);border-radius:8px">
        <h3>Camp Crafting & Gear</h3>
        <p class="dim" style="margin:2px 0">Materials: ${mats}</p>
        ${gearList}
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${recBtns}</div>
      </section>`;
    }

    HC.items = { RARITIES, AFFIXES, createItem, degrade, repair, conditionLabel };
    HC.crafting = { RECIPES, addMaterial, canCraft, craft, renderPanelHtml };
    return HC;
  }

  return attachCrafting;
});
