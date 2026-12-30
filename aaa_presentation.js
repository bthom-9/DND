/* THE HOLLOW CROWN — PRESENTATION, MIXER, TYPEWRITER & DIFFICULTY MODES
 * Attaches to HC:
 *   HC.difficulty — Story / Classic / Hardcore simulation presets
 *   HC.mixer      — Two-layer Ambience + Music/SFX volume controller
 *   HC.fx         — Typewriter pacing helper (respects prefers-reduced-motion)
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

  const PRESETS = Object.freeze({
    story:    { id: "story", label: "Story", enemyHpMult: 0.75, enemyDmgMult: 0.75, survivalDrain: 0.5, encumbrancePenalty: false, permadeath: false },
    classic:  { id: "classic", label: "Classic", enemyHpMult: 1.0, enemyDmgMult: 1.0, survivalDrain: 1.0, encumbrancePenalty: true, permadeath: false },
    hardcore: { id: "hardcore", label: "Hardcore", enemyHpMult: 1.25, enemyDmgMult: 1.25, survivalDrain: 1.5, encumbrancePenalty: true, permadeath: true }
  });

  function attachPresentation(HC) {
    if (!HC || !HC.bus) return HC;

    const difficulty = {
      PRESETS,
      get(s) {
        const key = (s && s.core && s.core.settings && s.core.settings.difficulty) || "classic";
        return PRESETS[key] || PRESETS.classic;
      },
      set(s, mode) {
        if (!s || !PRESETS[mode]) return false;
        s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
        s.core.settings = s.core.settings || {};
        s.core.settings.difficulty = mode;
        HC.bus.emit("difficulty:changed", PRESETS[mode]);
        return true;
      }
    };

    const mixer = {
      state: { ambience: 0.35, music: 0.35, sfx: 0.5 },
      setLayer(layer, value) {
        if (!Object.prototype.hasOwnProperty.call(this.state, layer)) return false;
        this.state[layer] = Math.max(0, Math.min(1, Number(value) || 0));
        if (layer === "ambience" && HC.audio && typeof HC.audio.setVolume === "function") {
          HC.audio.setVolume(this.state.ambience);
        }
        return true;
      },
      get() {
        return Object.assign({}, this.state);
      }
    };

    const fx = {
      typewrite(el, text, msPerChar) {
        if (!el) return;
        const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const full = String(text || "");
        if (reduced || msPerChar === 0) {
          el.textContent = full;
          return;
        }
        let i = 0;
        let done = false;
        el.textContent = "";
        const timer = setInterval(() => {
          if (done) return;
          i++;
          el.textContent = full.slice(0, i);
          if (i >= full.length) {
            done = true;
            clearInterval(timer);
          }
        }, msPerChar || 18);
        el.onclick = () => {
          done = true;
          clearInterval(timer);
          el.textContent = full;
        };
      }
    };

    HC.difficulty = difficulty;
    HC.mixer = mixer;
    HC.fx = fx;

    return HC;
  }

  return attachPresentation;
});
