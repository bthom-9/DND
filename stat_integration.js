/* THE HOLLOW CROWN — CROSS-SYSTEM STAT INTEGRATION, WEAR, AUTO-BANTER & ARC GATING
 * Attaches HC.stats connecting:
 *   - Crafted item rarity/affix bonuses & durability wear (HC.items / HC.crafting)
 *   - Dungeon delve relic blessings & curses (HC.delve.RELIC_STATS)
 *   - Companion personal arc completion perks & location/trust gating (HC.arcs)
 *   - Context-aware auto-banter triggers on travel, storms & rests (HC.banter)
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

  function hasRelic(s, name) {
    return Boolean(
      (s && s.core && s.core.delveRelics && s.core.delveRelics[name]) ||
      (s && Array.isArray(s.items) && s.items.includes(name))
    );
  }

  function hasArcComplete(s, compId) {
    return Boolean(
      (s && s.core && s.core.arcs && s.core.arcs[compId] && s.core.arcs[compId].completed) ||
      (s && s.core && s.core.flags && s.core.flags[`arc:${compId}:complete`])
    );
  }

  function craftedList(s) {
    return (s && s.core && Array.isArray(s.core.craftedGear)) ? s.core.craftedGear : [];
  }

  function attachStats(HC) {
    if (!HC || !HC.bus) return HC;

    function weaponBonus(s) {
      const gear = craftedList(s).filter((g) => /blade|sword|axe|bow|spear|dagger/i.test(g.baseName || g.name || ""));
      if (!gear.length) return 0;
      const top = gear[gear.length - 1];
      if ((Number(top.durability) || 0) <= 0) return -2; // broken weapon penalty
      let bonus = Number(top.statBonus) || 0;
      if (top.affix === "keen") bonus += 1;
      return bonus;
    }

    function acBonus(s) {
      let bonus = 0;
      const gear = craftedList(s);
      if (gear.some((g) => g.affix === "wardens" && (Number(g.durability) || 0) > 0)) bonus += 1;
      if (hasArcComplete(s, "bram") && s && s.fight) bonus += 1;
      if (hasRelic(s, "Signet of the Cold Mound") && s && s.core && s.core.delve && s.core.delve.inDarkness) bonus += 1;
      return bonus;
    }

    function checkBonus(s, label) {
      const tag = String(label || "").toLowerCase();
      let bonus = 0;
      const gear = craftedList(s);
      if (/stealth|pick|sneak|lock/.test(tag) && gear.some((g) => g.affix === "whispering" && (Number(g.durability) || 0) > 0)) {
        bonus += 1;
      }
      if (/watch|perception|spot|ambush/.test(tag) && gear.some((g) => g.affix === "vigilant" && (Number(g.durability) || 0) > 0)) {
        bonus += 1;
      }
      if (/crowbar|pry|force|strength/.test(tag) && hasRelic(s, "Charter of the Ash Watch")) {
        bonus += 2;
      }
      if (s && s.core && s.core.delve && s.core.delve.active && s.core.delve.inDarkness) {
        bonus -= 2;
      }
      return bonus;
    }

    function lightDrainMod(s) {
      let mod = 0;
      if (hasRelic(s, "Phosphor Fang Pendant")) mod -= 3;
      if (hasArcComplete(s, "sera")) mod -= 3;
      return mod;
    }

    function wearActiveGear(s, amount) {
      const gear = craftedList(s);
      if (!gear.length || !HC.items) return null;
      const target = gear[gear.length - 1];
      const res = HC.items.degrade(target, Math.max(1, Number(amount) || 4));
      if (res && (res.condition === "Cracked" || res.condition === "Broken")) {
        HC.bus.emit("gear:warning", { item: target.name, condition: res.condition });
      }
      return { item: target.name, durability: res.durability, condition: res.condition };
    }

    function canAdvanceArc(s, compId) {
      if (!s || !HC.arcs || typeof HC.arcs.getProgress !== "function") return { ok: true, reason: "" };
      const p = HC.arcs.getProgress(s, compId);
      if (!p) return { ok: false, reason: "Unknown arc" };
      if (p.completed) return { ok: false, reason: "Already completed" };
      const cur = p.current;
      if (cur.place && s.at && s.at !== cur.place) {
        return { ok: false, reason: `Visit ${cur.place}` };
      }
      if (cur.minTrust && HC.npcs && typeof HC.npcs.getTrust === "function") {
        const trust = HC.npcs.getTrust(s, p.name);
        if (trust < cur.minTrust) {
          return { ok: false, reason: `Need trust ${cur.minTrust} (now ${trust})` };
        }
      }
      return { ok: true, reason: "" };
    }

    function maybeBanter(s, context) {
      if (!s || !HC.banter || typeof HC.banter.get !== "function") return null;
      const active = [];
      if (s.core && s.core.companions) {
        Object.entries(s.core.companions).forEach(([id, rec]) => {
          if (rec && rec.status === "active") active.push(id);
        });
      }
      if (active.length < 2 && s.pal) {
        active.push("lyra", "bram");
      }
      if (active.length < 2) return null;
      const ctx = context || ((s.world && s.world.weather === "Storm") ? "storm" : "road");
      return HC.banter.get(active, ctx);
    }

    function summaryHtml(s) {
      if (!s) return "";
      const wb = weaponBonus(s);
      const ab = acBonus(s);
      const ld = lightDrainMod(s);
      const bits = [
        `Atk ${wb >= 0 ? "+" : ""}${wb}`,
        `AC ${ab >= 0 ? "+" : ""}${ab}`,
        `Light drain ${ld}/step`
      ];
      return `<p class="dim" data-hc-stats="1" style="margin:6px 0;font-size:.86rem"><b>Effective Bonuses:</b> ${bits.join(" · ")}</p>`;
    }

    // Automatically apply light gear wear after combat resolves
    HC.bus.on("combat:ended", () => {
      const liveS = (typeof S !== "undefined" && S) ? S : ((typeof globalThis !== "undefined" && globalThis.S) ? globalThis.S : null);
      if (liveS) wearActiveGear(liveS, 4);
    });

    HC.stats = {
      weaponBonus,
      acBonus,
      checkBonus,
      lightDrainMod,
      wearActiveGear,
      canAdvanceArc,
      maybeBanter,
      summaryHtml
    };

    return HC;
  }

  return attachStats;
});
