/* THE HOLLOW CROWN — AAA LIVE UI BRIDGE (PHASES 1–4 INTEGRATION)
 * Connects the simulation, dialogue, sealed vault, narrative boards,
 * presentation settings, and fog-of-war helpers directly into the playable UI.
 *
 * ZERO-SPOILER RULE: Undiscovered content from content/pack_vault.js is never
 * rendered, named, or listed until discovered through gameplay flags/travel.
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

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureCore(s) {
    if (!s || typeof s !== "object") return null;
    s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
    s.core.settings = s.core.settings && typeof s.core.settings === "object" ? s.core.settings : {};
    return s.core;
  }

  function attachLiveBridge(HC) {
    if (!HC || !HC.bus) return HC;

    // 1. Sealed-vault twist surfacing (only when actually triggered in play)
    function syncTwists(s) {
      if (!s || !HC.content || typeof HC.content.checkTwists !== "function") return [];
      const fired = HC.content.checkTwists(s) || [];
      if (fired.length && Array.isArray(s.journal)) {
        fired.forEach((tw) => {
          const line = `Day ${s.day || 1}: ${tw.title || "An unexpected turn"} — ${tw.text || ""}`.trim();
          if (!s.journal.includes(line)) s.journal.push(line);
        });
      }
      return fired;
    }

    // 2. Fog-of-war: vault regions stay completely hidden until visited/flagged
    function isRegionVisible(s, regionName) {
      if (!regionName) return false;
      const isVaultRegion = Boolean(HC.content && HC.content.getRegion && HC.content.getRegion(regionName));
      if (!isVaultRegion) return true;
      if (!s) return false;
      if (s.at === regionName) return true;
      if (Array.isArray(s.seenPlaces) && s.seenPlaces.includes(regionName)) return true;
      if (HC.flags && (HC.flags.has(s, `discovered:${regionName}`) || HC.flags.has(s, `visited:${regionName}`))) {
        return true;
      }
      return false;
    }

    // 3. Economy supply-chain price multiplier
    function priceMultiplier(s, at) {
      if (!s || !HC.supplyChain || typeof HC.supplyChain.pricePenalty !== "function") return 1;
      return HC.supplyChain.pricePenalty(s, at);
    }

    // 4. Reactive NPC greeting helper
    function dialogueGreeting(s, npcId) {
      if (!s || !HC.dialogue || typeof HC.dialogue.greeting !== "function") return null;
      return HC.dialogue.greeting(s, npcId);
    }

    // 5. Compact Story-tab ambient HUD strip
    function hudStripHtml(s) {
      if (!s) return "";
      const parts = [];
      if (HC.seasons && typeof HC.seasons.current === "function") {
        const sn = HC.seasons.current(s);
        parts.push(`<span><b>${esc(sn.name)}</b> Day ${sn.dayOfSeason}, Yr ${sn.year}${sn.mountainPassHard ? " · Passes icy" : ""}</span>`);
      }
      if (HC.wakingClock && typeof HC.wakingClock.stage === "function") {
        const stg = HC.wakingClock.stage(s);
        parts.push(`<span>Realm: <b>${esc(stg)}</b></span>`);
      }
      const underground = !!(s.core && s.core.delve && s.core.delve.active);
      // Surface-region status is not current-location context while the hero is underground.
      if (!underground && HC.scars && s.at && typeof HC.scars.status === "function") {
        const sc = HC.scars.status(s, s.at);
        parts.push(`<span>${esc(s.at)}: <b>${esc(sc)}</b></span>`);
      }
      if (!underground && HC.territory && s.at && typeof HC.territory.controller === "function") {
        const ctrl = HC.territory.controller(s, s.at);
        if (ctrl) parts.push(`<span>Control: <b>${esc(ctrl)}</b></span>`);
      }
      if (!parts.length) return "";
      return `<div class="dim" data-hc-hud="1" style="font-size:.82rem;display:flex;flex-wrap:wrap;gap:10px;padding:6px 10px;border:1px solid var(--line,#444);border-radius:8px;margin-bottom:8px">${parts.join("")}</div>`;
    }

    // 6. Lightweight map overlay badge (non-spoiler)
    function mapOverlayBadge(s, regionName) {
      if (!s || !isRegionVisible(s, regionName)) return "";
      const tags = [];
      if (HC.scars && typeof HC.scars.status === "function") {
        const sc = HC.scars.status(s, regionName);
        if (sc !== "Stable") tags.push(sc);
      }
      if (HC.territory && typeof HC.territory.controller === "function") {
        const ctrl = HC.territory.controller(s, regionName);
        if (ctrl) tags.push(ctrl);
      }
      return tags.join(" · ");
    }

    // 7. In-fight tactical quick-action bar
    function combatBarHtml(s) {
      if (!s || !s.fight) return "";
      const buttons = [];
      ["Guard", "Shove", "Feint"].forEach((act) => {
        buttons.push(`<button type="button" onclick="if(typeof tactic==='function')tactic('${act.toLowerCase()}');">${act}</button>`);
      });
      if (HC.progression && typeof HC.progression.abilities === "function") {
        const unlocked = HC.progression.abilities(s) || [];
        unlocked.slice(0, 2).forEach((ab) => {
          const left = ab.remaining != null ? ` (${ab.remaining})` : "";
          buttons.push(`<button type="button" onclick="if(window.HC&&HC.progression&&typeof HC.progression.useAbility==='function'){HC.progression.useAbility(S,'${esc(ab.id)}');if(typeof draw==='function')draw();}">${esc(ab.name || ab.id)}${left}</button>`);
        });
      }
      return `<div data-hc-combat="1" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${buttons.join("")}</div>` + (HC.tactics&&typeof HC.tactics.renderHtml==="function"?HC.tactics.renderHtml(s):"");
    }

    // 8. Campfire vignette helper for road rests
    function campfireLine(s, dest) {
      if (!s || !HC.vignettes || typeof HC.vignettes.generate !== "function") return null;
      return HC.vignettes.generate(s, dest || s.at);
    }

    // 9. Journal tab: Clue Board, Contract Board & Epilogue Preview
    function journalBoardsHtml(s) {
      if (!s) return "";
      const chunks = [];

      // Clue Board
      if (HC.clueBoard && typeof HC.clueBoard.evaluate === "function") {
        const threads = HC.clueBoard.evaluate(s) || [];
        chunks.push(`<h3>Clue Board (${threads.filter((t) => t.solved).length}/${threads.length} solved)</h3>`);
        chunks.push(threads.map((t) => {
          if (t.solved) {
            return `<p class="dim">✓ <b>${esc(t.title)}</b>: ${esc(t.deductionText)}</p>`;
          }
          const btnHtml = t.solvable
            ? ` <button type="button" onclick="if(window.HC&&HC.clueBoard){HC.clueBoard.deduce(S,'${esc(t.id)}');if(typeof save==='function')save();if(typeof draw==='function')draw();}">Deduce (+${t.xpReward} XP)</button>`
            : "";
          return `<p class="dim">• <b>${esc(t.title)}</b> — ${t.progress}/${t.threshold} clues${btnHtml}</p>`;
        }).join(""));
      }

      // Contract Board
      if (HC.contracts && typeof HC.contracts.generateFor === "function" && s.at) {
        const board = HC.contracts.generateFor(s, s.at) || [];
        chunks.push(`<h3>Local Contracts (${board.length})</h3>`);
        if (board.length) {
          chunks.push(board.slice(0, 4).map((ct) => {
            const title = esc(ct.title || ct.kind || "Contract");
            const reward = ct.rewardGold ? ` · ${ct.rewardGold} gp` : "";
            return `<p class="dim">• <b>${title}</b>${reward}</p>`;
          }).join(""));
        } else {
          chunks.push(`<p class="dim">No contracts posted in ${esc(s.at)} right now.</p>`);
        }
      }

      // Epilogue Preview (available once main shards are gathered)
      if (HC.epilogue && typeof HC.epilogue.build === "function" && Array.isArray(s.shards) && s.shards.length >= 3) {
        chunks.push(`<h3>Campaign Epilogue</h3>`);
        const ep = HC.epilogue.build(s);
        if (ep && ep.summary) {
          chunks.push(`<p>${esc(ep.summary)}</p>`);
        }
      }

      return chunks.length ? `<section data-hc-boards="1" style="margin-top:14px">${chunks.join("")}</section>` : "";
    }

    // 10. Save/Settings tab: Difficulty, 3-Layer Audio Mixer & Typewriter Speed
    function settingsPanelHtml(s) {
      if (!s) return "";
      ensureCore(s);
      const curDiff = (HC.difficulty && HC.difficulty.get(s).id) || "classic";
      const mix = (HC.mixer && HC.mixer.get()) || { ambience: 0.35, music: 0.35, sfx: 0.5 };
      const twSpeed = s.core.settings.typewriter || "fast";

      const diffBtns = ["story", "classic", "hardcore"].map((mode) => {
        const label = mode.charAt(0).toUpperCase() + mode.slice(1);
        const active = mode === curDiff ? ' style="border-color:var(--hot);font-weight:bold"' : "";
        return `<button type="button"${active} onclick="if(window.HC&&HC.difficulty){HC.difficulty.set(S,'${mode}');if(typeof save==='function')save();if(typeof draw==='function')draw();}">${label}</button>`;
      }).join(" ");

      const slider = (layer, label, val) => {
        const pct = Math.round((Number(val) || 0) * 100);
        return `<label style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="min-width:74px">${label}</span><input type="range" min="0" max="100" value="${pct}" oninput="if(window.HC&&HC.mixer)HC.mixer.setLayer('${layer}',this.value/100);this.nextElementSibling.textContent=this.value+'%';"/><span class="dim" style="min-width:36px">${pct}%</span></label>`;
      };

      const twBtns = ["instant", "fast", "normal"].map((sp) => {
        const active = sp === twSpeed ? ' style="border-color:var(--hot);font-weight:bold"' : "";
        const label = sp.charAt(0).toUpperCase() + sp.slice(1);
        return `<button type="button"${active} onclick="if(window.S){S.core=S.core||{};S.core.settings=S.core.settings||{};S.core.settings.typewriter='${sp}';if(typeof save==='function')save();if(typeof draw==='function')draw();}">${label}</button>`;
      }).join(" ");

      return `<section data-hc-settings="1" style="margin-top:16px;padding:10px;border:1px solid var(--line,#444);border-radius:8px">
        <h3>Difficulty</h3><p>${diffBtns}</p>
        <h3>Audio Mixer</h3>
        ${slider("ambience", "Ambience", mix.ambience)}
        ${slider("music", "Music", mix.music)}
        ${slider("sfx", "SFX", mix.sfx)}
        <h3>Text Pacing</h3><p>${twBtns}</p>
      </section>`;
    }

    HC.live = {
      syncTwists,
      isRegionVisible,
      priceMultiplier,
      dialogueGreeting,
      hudStripHtml,
      mapOverlayBadge,
      combatBarHtml,
      campfireLine,
      journalBoardsHtml,
      settingsPanelHtml
    };

    return HC;
  }

  return attachLiveBridge;
});
