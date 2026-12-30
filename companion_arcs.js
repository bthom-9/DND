/* THE HOLLOW CROWN — MULTI-CHAPTER COMPANION ARCS & BANTER MATRIX
 * Attaches to HC:
 *   HC.arcs   — 3-chapter personal loyalty quests with decision branches & perks
 *   HC.banter — Context-aware party-on-party banter pairs (road/camp/storm/town)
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

  const ARCS = {
    lyra: {
      name: "Lyra",
      title: "Debt of the Lantern Guild",
      perk: "Lockpick DC -2 & +15% fencing value",
      chapters: [
        { step: 1, minTrust: 1, title: "Torn Ledger", place: "Port Gilden", prompt: "Lyra asks you to recover a ledger page from a dockside fence." },
        { step: 2, minTrust: 3, title: "Quiet Witness", place: "Saltmarrow", prompt: "An old accomplice offers to clear Lyra's name for a steep price." },
        { step: 3, minTrust: 5, title: "Broken Seal", place: "Emberford", prompt: "Choose whether to burn the guild's blackmail ledger or keep it as leverage." }
      ]
    },
    bram: {
      name: "Bram",
      title: "Oath of the Grey Wall",
      perk: "+1 AC when guarding allies",
      chapters: [
        { step: 1, minTrust: 1, title: "Rusted Gorget", place: "Greyhall", prompt: "Bram stops at a ruined watch-post where his squad vanished." },
        { step: 2, minTrust: 3, title: "Deserter's Camp", place: "Mirewood", prompt: "A surviving recruit begs Bram not to report him to the Wardens." },
        { step: 3, minTrust: 5, title: "The Empty Post", place: "Khaz Morun", prompt: "Bram must decide between restoring his old post or forging a new oath." }
      ]
    },
    sera: {
      name: "Sera",
      title: "Embers of the Unwritten",
      perk: "Light drain -3/step & shrine blessing +4 HP",
      chapters: [
        { step: 1, minTrust: 1, title: "Charred Margin", place: "Aeralis", prompt: "Sera finds a forbidden marginalia note matching her mentor's hand." },
        { step: 2, minTrust: 3, title: "Silent Archive", place: "Sylvaneth", prompt: "Elder archivists demand Sera surrender the copied pages." },
        { step: 3, minTrust: 5, title: "First Flame", place: "Moonwell", prompt: "Choose whether to publish the warning openly or seal it in safekeeping." }
      ]
    }
  };

  const BANTER = [
    { pair: ["lyra", "bram"], context: "road",  lines: ["Lyra: \"You walk like you're still carrying a tower shield.\"", "Bram: \"And you walk like every doorway owes you coin.\""] },
    { pair: ["lyra", "bram"], context: "camp",  lines: ["Bram: \"Keep the fire low tonight.\"", "Lyra: \"Already banked it. I'd rather sleep than explain ourselves.\""] },
    { pair: ["lyra", "sera"], context: "storm", lines: ["Sera: \"The barometer's dropping fast.\"", "Lyra: \"I trust my soaked boots more than glass tubes, scholar.\""] },
    { pair: ["bram", "sera"], context: "town",  lines: ["Sera: \"Notice how quiet the square went?\"", "Bram: \"Eyes on the rooftops. Keep moving.\""] }
  ];

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureArcState(s) {
    s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
    if (!s.core.arcs || typeof s.core.arcs !== "object") s.core.arcs = {};
    return s.core.arcs;
  }

  function attachArcs(HC) {
    if (!HC || !HC.bus) return HC;

    function getProgress(s, compId) {
      const def = ARCS[compId];
      if (!def || !s) return null;
      const state = ensureArcState(s);
      if (!state[compId]) state[compId] = { chapter: 1, completed: false, choice: null };
      const st = state[compId];
      const curChap = def.chapters.find((c) => c.step === st.chapter) || def.chapters[def.chapters.length - 1];
      return {
        id: compId,
        name: def.name,
        title: def.title,
        perk: def.perk,
        chapter: st.chapter,
        totalChapters: def.chapters.length,
        completed: st.completed,
        choice: st.choice,
        current: curChap
      };
    }

    function advance(s, compId, choice) {
      const def = ARCS[compId];
      if (!def || !s) return { ok: false, error: "Unknown companion arc." };
      const state = ensureArcState(s);
      const st = state[compId] || (state[compId] = { chapter: 1, completed: false, choice: null });
      if (st.completed) return { ok: false, error: "Arc already completed." };

      if (st.chapter >= def.chapters.length) {
        st.completed = true;
        st.choice = choice || "resolved";
        if (HC.flags) HC.flags.set(s, `arc:${compId}:complete`, { type: "companion", actor: compId, tags: ["arc"] });
        HC.bus.emit("arc:completed", { companionId: compId, choice: st.choice, perk: def.perk });
        return { ok: true, completed: true, perk: def.perk, choice: st.choice };
      }

      st.chapter += 1;
      HC.bus.emit("arc:advanced", { companionId: compId, chapter: st.chapter });
      return { ok: true, completed: false, chapter: st.chapter };
    }

    function getBanter(pairIds, context) {
      if (!Array.isArray(pairIds) || pairIds.length < 2) return null;
      const set = new Set(pairIds.map((p) => String(p).toLowerCase()));
      const matches = BANTER.filter((b) => b.pair.every((p) => set.has(p)) && (!context || b.context === context));
      if (!matches.length) {
        const anyCtx = BANTER.filter((b) => b.pair.every((p) => set.has(p)));
        return anyCtx.length ? anyCtx[0] : null;
      }
      return matches[0];
    }

    function renderPanelHtml(s) {
      if (!s) return "";
      const cards = Object.keys(ARCS).map((id) => {
        const p = getProgress(s, id);
        if (!p) return "";
        const status = p.completed
          ? `Complete (${esc(p.choice)}) — Perk: ${esc(p.perk)}`
          : `Ch. ${p.chapter}/${p.totalChapters}: <b>${esc(p.current.title)}</b> (${esc(p.current.place)})`;
        const gate = (HC.stats && typeof HC.stats.canAdvanceArc === "function") ? HC.stats.canAdvanceArc(s, id) : { ok: true, reason: "" };
        const btn = p.completed
          ? ""
          : (gate.ok
            ? ` <button type="button" onclick="if(window.HC&&HC.arcs){HC.arcs.advance(S,'${id}','mercy');if(typeof save==='function')save();if(typeof draw==='function')draw();}">Advance</button>`
            : ` <span class="dim" style="font-size:.82rem">(${esc(gate.reason)})</span>`);
        return `<p class="dim" style="margin:3px 0"><b>${esc(p.name)}</b> — ${esc(p.title)}: ${status}${btn}</p>`;
      }).join("");

      return `<section data-hc-arcs="1" style="margin-top:12px;padding:10px;border:1px solid var(--line,#444);border-radius:8px">
        <h3>Companion Personal Arcs</h3>
        ${cards}
      </section>`;
    }

    HC.arcs = { ARCS, getProgress, advance, getBanter, renderPanelHtml };
    HC.banter = { MATRIX: BANTER, get: getBanter };
    return HC;
  }

  return attachArcs;
});
