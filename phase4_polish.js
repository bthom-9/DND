/* THE HOLLOW CROWN — PHASE 4 CAMPAIGN COHESION & POLISH
 * Attaches to HC (core_engine.js + phase2_world.js + phase3_gameplay.js):
 *   HC.codex     — Unified searchable Journal, Quests, Flags, NPCs, Rumours & Events
 *   HC.mapState  — Live 12-region status badges & shop open/closed summaries
 *   HC.ambience  — Weather + time-of-day + event atmospheric profile generator
 *   HC.backup    — Checksummed save-bundle export/import with v1 auto-migration
 *
 * Works in both browser (augments window.HC + adds Book UI tab) and Node.js.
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

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function attachPhase4(HC) {
    if (!HC || !HC.bus) return HC;

    /* ---------------- UNIFIED CODEX / CAMPAIGN BOOK ---------------- */
    const codex = {
      buildEntries(s) {
        if (!s || typeof s !== "object") return [];
        const entries = [];

        // 1. Quests (Phase 3)
        if (HC.quests) {
          HC.quests.list(s).forEach((q) => {
            entries.push({
              id: "q:" + q.id,
              category: "quest",
              title: q.title,
              text: `Status: ${q.status} · Stage ${q.stage + 1}/${q.stages.length}${q.deadlineDay ? ` · Due day ${q.deadlineDay}` : ""}`,
              place: q.place || null,
              day: q.startedDay || s.day || 1,
              tags: ["quest", q.status]
            });
          });
        }

        // 2. Consequence Flags (Phase 1/2)
        if (HC.flags) {
          HC.flags.list(s).forEach((f) => {
            entries.push({
              id: "f:" + f.key,
              category: "flag",
              title: f.key,
              text: `${f.type}${f.actor ? ` · ${f.actor}` : ""}${f.tags && f.tags.length ? ` · [${f.tags.join(", ")}]` : ""}`,
              place: f.at || null,
              day: f.day || 1,
              tags: f.tags || []
            });
          });
        }

        // 3. NPCs & Memories (Phase 1/2)
        if (s.core && s.core.npcs) {
          Object.values(s.core.npcs).forEach((npc) => {
            const memCount = Array.isArray(npc.memories) ? npc.memories.length : 0;
            if (npc.trust === 0 && memCount === 0) return;
            const latest = memCount ? npc.memories[memCount - 1].text : "No memories recorded yet.";
            entries.push({
              id: "n:" + npc.id,
              category: "npc",
              title: `${npc.name} (Trust ${npc.trust >= 0 ? "+" : ""}${npc.trust})`,
              text: latest,
              place: npc.home || null,
              day: memCount ? (npc.memories[memCount - 1].day || s.day || 1) : (s.day || 1),
              tags: ["npc", npc.id]
            });
          });
        }

        // 4. Rumours (Phase 2)
        if (HC.rumours && s.world && Array.isArray(s.world.rumours)) {
          s.world.rumours.forEach((r) => {
            const fmt = HC.rumours.format(r, s.at);
            entries.push({
              id: "r:" + r.id,
              category: "rumour",
              title: `Rumour from ${r.origin} (${fmt.tier} · ${fmt.reliability}%)`,
              text: fmt.text,
              place: r.origin || null,
              day: r.day || 1,
              tags: ["rumour", fmt.tier]
            });
          });
        }

        // 5. World Events (Phase 2)
        if (s.world && Array.isArray(s.world.events)) {
          s.world.events.forEach((ev, idx) => {
            entries.push({
              id: `e:${ev.day}:${idx}`,
              category: "event",
              title: `${ev.name}${ev.place ? ` — ${ev.place}` : ""}`,
              text: ev.text || "",
              place: ev.place || null,
              day: ev.day || 1,
              tags: ["event", String(ev.name || "").toLowerCase()]
            });
          });
        }

        // 6. Legacy Journal entries
        if (Array.isArray(s.journal)) {
          s.journal.slice(-25).forEach((line, idx) => {
            const m = String(line).match(/^Day (\d+):\s*(.*)$/);
            entries.push({
              id: `j:${idx}`,
              category: "journal",
              title: m ? `Journal (Day ${m[1]})` : "Journal",
              text: m ? m[2] : String(line),
              place: null,
              day: m ? Number(m[1]) : (s.day || 1),
              tags: ["journal"]
            });
          });
        }

        return entries.sort((a, b) => (b.day || 0) - (a.day || 0));
      },
      filter(s, opts) {
        const o = opts || {};
        const q = o.query ? String(o.query).trim().toLowerCase() : "";
        const cat = o.category && o.category !== "all" ? String(o.category).toLowerCase() : null;
        const place = o.place ? String(o.place).trim().toLowerCase() : null;
        const day = Number.isFinite(Number(o.day)) ? Number(o.day) : null;

        return this.buildEntries(s).filter((item) => {
          if (cat && item.category !== cat) return false;
          if (place && String(item.place || "").toLowerCase() !== place) return false;
          if (day !== null && item.day !== day) return false;
          if (q) {
            const hay = `${item.title} ${item.text} ${item.place || ""} ${(item.tags || []).join(" ")}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      },
      renderHTML(s, opts) {
        const o = opts || {};
        const items = this.filter(s, o);
        const query = esc(o.query || "");
        const cat = o.category || "all";
        const amb = ambience.describe(s, s.at);
        const curRegion = mapState.regionSummary(s, s.at);

        let h = `<section class="hc-book">`;
        h += `<div class="hc-book-head"><h2>Campaign Book</h2><span class="hc-pill">${esc(amb.mood)} · ${esc(amb.lighting)}</span></div>`;
        h += `<p class="dim">Current region: <b>${esc(curRegion.place)}</b> · ${esc(curRegion.weather)} · ${esc(amb.soundscape)}</p>`;
        h += `<div class="hc-book-controls">`;
        h += `<input id="hc-book-q" type="search" placeholder="Search quests, NPCs, rumours, choices..." value="${query}">`;
        h += `<select id="hc-book-cat">`;
        [["all", "All"], ["quest", "Quests"], ["flag", "Choices"], ["npc", "NPCs"], ["rumour", "Rumours"], ["event", "Events"], ["journal", "Journal"]].forEach(([v, label]) => {
          h += `<option value="${v}"${cat === v ? " selected" : ""}>${label}</option>`;
        });
        h += `</select></div>`;

        if (!items.length) {
          h += `<p class="dim">No matching campaign entries found.</p>`;
        } else {
          h += items.slice(0, 40).map((it) =>
            `<article class="hc-entry hc-cat-${esc(it.category)}"><small>${esc(it.category.toUpperCase())} · Day ${it.day}${it.place ? ` · ${esc(it.place)}` : ""}</small><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></article>`
          ).join("");
        }

        h += `<h3>Live World Map Status</h3><div class="hc-region-grid">`;
        mapState.allRegions(s).forEach((r) => {
          h += `<div class="hc-region-card"><b>${esc(r.place)}</b> <span class="hc-pill">${esc(r.badge)}</span><br><small>${r.rumourCount} rumour(s) · ${r.activeFrictions} conflict(s)</small></div>`;
        });
        h += `</div></section>`;
        return h;
      }
    };

    /* ---------------- LIVE REGION STATUS ---------------- */
    const mapState = {
      regionSummary(s, place) {
        const loc = place || (s && s.at) || "Emberford";
        const weather = s && s.world && s.world.weather ? s.world.weather : "Clear";
        const ev = HC.world ? HC.world.eventAt(s, loc) : null;
        const frictions = HC.friction ? HC.friction.activeAt(s, loc) : [];
        const rumourCount = HC.rumours ? HC.rumours.at(s, loc).length : 0;
        const dueCount = HC.consequences ? HC.consequences.checkDue(s, loc).length : 0;
        const staff = HC.schedules ? HC.schedules.atLocation(s, loc) : [];
        const openShops = staff.filter((x) => x.open).length;
        const closedShops = staff.length - openShops;

        let badge = weather;
        if (ev && ev.kind === "bandits") badge = "Raiders";
        else if (ev && ev.kind === "shortage") badge = "Shortage";
        else if (ev && ev.kind === "festival") badge = "Festival";
        else if (frictions.length) badge = "Tension";

        return {
          place: loc,
          weather,
          activeEvent: ev ? ev.kind : null,
          activeFrictions: frictions.length,
          rumourCount,
          hasDueCallback: dueCount > 0,
          openShops,
          closedShops,
          badge
        };
      },
      allRegions(s) {
        const regions = HC.world && Array.isArray(HC.world.REGIONS) ? HC.world.REGIONS : ["Emberford"];
        return regions.map((r) => this.regionSummary(s, r));
      }
    };

    /* ---------------- DYNAMIC AMBIENCE PROFILE ---------------- */
    const ambience = {
      describe(s, place) {
        const loc = place || (s && s.at) || "Emberford";
        const phase = HC.time ? HC.time.phase(s) : "Morning";
        const weather = s && s.world && s.world.weather ? s.world.weather : "Clear";
        const ev = HC.world ? HC.world.eventAt(s, loc) : null;

        let mood = "Quiet";
        let soundscape = "Soft wind and distant footsteps";
        let intensity = 0.25;

        if (ev && ev.kind === "festival") {
          mood = "Festive";
          soundscape = "Fiddles, laughter, and lantern chatter";
          intensity = 0.8;
        } else if (ev && ev.kind === "bandits") {
          mood = "Tense";
          soundscape = "Low murmurs and shuttered doors";
          intensity = 0.7;
        } else if (weather === "Storm") {
          mood = "Stormy";
          soundscape = "Heavy rain drumming with distant thunder";
          intensity = 0.9;
        } else if (weather === "Rain") {
          mood = "Rainy";
          soundscape = "Steady rainfall across rooftops";
          intensity = 0.55;
        } else if (weather === "Fog") {
          mood = "Hushed";
          soundscape = "Muffled bells through thick mist";
          intensity = 0.4;
        }

        const lighting = (phase === "Night" || phase === "Late night")
          ? "Lantern-lit"
          : (phase === "Dusk" || phase === "Dawn" ? "Amber low light" : (weather === "Storm" ? "Overcast dark" : "Daylight"));

        return { place: loc, phase, weather, mood, lighting, soundscape, intensity };
      }
    };

    /* ---------------- CHECKSUMMED SAVE BUNDLE ---------------- */
    const backup = {
      createBundle(s) {
        const payload = JSON.stringify(s);
        return {
          app: "The Hollow Crown",
          schemaVersion: HC.SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          checksum: HC.save.computeChecksum(payload),
          data: s
        };
      },
      verifyAndParseBundle(rawJson) {
        let parsed;
        try {
          parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
        } catch (err) {
          return { ok: false, issues: ["Invalid JSON."], save: null, checksumValid: false, migrated: false };
        }
        const isBundle = parsed && parsed.app === "The Hollow Crown" && parsed.data && typeof parsed.data === "object";
        const saveObj = isBundle ? parsed.data : parsed;
        let checksumValid = true;
        if (isBundle) {
          if (typeof parsed.checksum !== "string" || !parsed.checksum) {
            checksumValid = false;
          } else {
            const actual = HC.save.computeChecksum(JSON.stringify(saveObj));
            checksumValid = actual === parsed.checksum;
          }
        }
        // Never expose or migrate untrusted bundle data after an integrity failure.
        if (!checksumValid) {
          return {
            ok: false,
            issues: ["Save bundle checksum mismatch."],
            save: null,
            checksumValid: false,
            migrated: false
          };
        }
        const check = HC.save.verify(saveObj);
        if (!check.valid) {
          return { ok: false, issues: check.issues, save: null, checksumValid, migrated: false };
        }
        const prevVer = (saveObj.engine && Number(saveObj.engine.version)) || 1;
        HC.save.migrate(saveObj);
        return {
          ok: checksumValid,
          issues: checksumValid ? [] : ["Save bundle checksum mismatch."],
          save: saveObj,
          checksumValid,
          migrated: prevVer < HC.SCHEMA_VERSION
        };
      }
    };

    HC.codex = codex;
    HC.mapState = mapState;
    HC.ambience = ambience;
    HC.backup = backup;

    /* ---------------- BROWSER UI INTEGRATION ---------------- */
    if (typeof document !== "undefined" && typeof window !== "undefined") {
      const style = document.createElement("style");
      style.textContent = `
        .hc-book{display:flex;flex-direction:column;gap:10px}
        .hc-book-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
        .hc-book-controls{display:flex;gap:8px;flex-wrap:wrap}
        .hc-book-controls input,.hc-book-controls select{flex:1;min-width:140px;min-height:42px;padding:8px 10px;border-radius:8px;border:1px solid var(--line,#4a3b2c);background:var(--card,#1f1a16);color:inherit}
        .hc-entry{background:var(--card,#1f1a16);border:1px solid var(--line,#4a3b2c);border-left:4px solid #c99a3b;border-radius:8px;padding:10px 12px}
        .hc-entry h3{margin:2px 0 4px;font-size:1em}
        .hc-entry p{margin:0}
        .hc-pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.78em;background:#3a2f22;color:#f3d285}
        .hc-region-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:8px}
        .hc-region-card{background:var(--card,#1f1a16);border:1px solid var(--line,#4a3b2c);border-radius:8px;padding:8px 10px}
      `;
      document.head.appendChild(style);

      let bookFilter = { query: "", category: "all" };
      const bindBookControls = (rootEl) => {
        const qEl = rootEl.querySelector("#hc-book-q");
        const cEl = rootEl.querySelector("#hc-book-cat");
        if (qEl) {
          qEl.oninput = () => {
            bookFilter.query = qEl.value;
            if (typeof draw === "function") draw();
          };
        }
        if (cEl) {
          cEl.onchange = () => {
            bookFilter.category = cEl.value;
            if (typeof draw === "function") draw();
          };
        }
      };

      const wrapDraw = () => {
        if (typeof window.draw !== "function" || window.__hcP4Wrapped) return;
        const prevDraw = window.draw;
        window.__hcP4Wrapped = true;
        window.draw = function () {
          prevDraw();
          const liveS = (typeof S !== "undefined" && S) ? S : window.S;
          if (!liveS) return;
          const nav = document.getElementById("n");
          if (nav && !nav.querySelector('[data-hc-book]')) {
            const b = document.createElement("button");
            b.textContent = "Book";
            b.setAttribute("data-hc-book", "1");
            b.onclick = () => { window.tab = "Book"; if (Array.isArray(window.msg)) window.msg = []; window.draw(); window.scrollTo(0, 0); };
            nav.appendChild(b);
          }
          const main = document.getElementById("m");
          if (main && window.tab === "Book") {
            main.innerHTML = codex.renderHTML(liveS, bookFilter);
            bindBookControls(main);
          }
        };
      };

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", wrapDraw);
      } else {
        wrapDraw();
      }
    }

    return HC;
  }

  return attachPhase4;
});
