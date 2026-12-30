/* THE HOLLOW CROWN — REACTIVE DIALOGUE, PASSIVE CHECKS & COMPANION INTERJECTIONS
 * Supports conditional guards (flags, trust, race, class, feat, item, time, weather,
 * faction controller), inline passive whispers, and companion banter pairs.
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

  function attachDialogue(HC) {
    if (!HC || !HC.bus) return HC;

    function checkGuard(s, guard) {
      if (!guard || typeof guard !== "object") return true;
      if (guard.requiresFlag && (!HC.flags || !HC.flags.has(s, guard.requiresFlag))) return false;
      if (guard.forbidsFlag && HC.flags && HC.flags.has(s, guard.forbidsFlag)) return false;
      if (guard.race && String(s.race || "").toLowerCase() !== String(guard.race).toLowerCase()) return false;
      if (guard.cls && String(s.cls || "").toLowerCase() !== String(guard.cls).toLowerCase()) return false;
      if (guard.feat && (!HC.feats || !HC.feats.has(s, guard.feat))) return false;
      if (guard.item && (!HC.inventory || HC.inventory.count(s, guard.item) < 1)) return false;
      if (guard.timePhase && HC.time && HC.time.phase(s) !== guard.timePhase) return false;
      if (guard.weather && (!s.world || s.world.weather !== guard.weather)) return false;
      if (guard.minTrust !== undefined && guard.npcId && HC.npcs) {
        if (HC.npcs.getTrust(s, guard.npcId) < guard.minTrust) return false;
      }
      if (guard.factionController && HC.territory) {
        if (HC.territory.controller(s, s.at) !== guard.factionController) return false;
      }
      return true;
    }

    function evaluateNode(s, node) {
      if (!node || !checkGuard(s, node.guard)) return null;
      const choices = (node.choices || []).filter((ch) => checkGuard(s, ch.guard));
      const whispers = (node.whispers || []).filter((w) => checkGuard(s, w.guard));
      const interjections = [];
      if (Array.isArray(node.interjections) && s && s.core && s.core.companions) {
        node.interjections.forEach((ij) => {
          const comp = s.core.companions[ij.companionId];
          if (comp && comp.status === "active" && checkGuard(s, ij.guard)) {
            interjections.push({ companionId: ij.companionId, text: ij.text });
          }
        });
      }
      return {
        id: node.id,
        speaker: node.speaker || null,
        text: node.text || "",
        whispers,
        interjections,
        choices
      };
    }

    function greeting(s, npcId) {
      const trust = HC.npcs ? HC.npcs.getTrust(s, npcId) : 0;
      const mems = HC.npcs ? HC.npcs.getMemories(s, npcId) : [];
      const phase = HC.time ? HC.time.phase(s) : "Morning";
      const weather = (s && s.world && s.world.weather) || "Clear";

      if (trust <= -2) return "They look up sharply and keep one hand near the counter. \"Make it quick.\"";
      if (weather === "Storm") return "\"Close the door — the wind's got teeth tonight.\"";
      if (mems.length && trust >= 2) return `"Good to see you back. I haven't forgotten what you did."`;
      if (phase === "Night" || phase === "Late night") return "\"Late hour to be walking. What brings you here?\"";
      return "\"Fair road to you. What do you need?\"";
    }

    HC.dialogue = {
      checkGuard,
      evaluateNode,
      greeting
    };

    return HC;
  }

  return attachDialogue;
});
