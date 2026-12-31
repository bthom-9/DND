/* THE HOLLOW CROWN — PHASE 8 UX, HYBRID MP3/WEB-AUDIO & DIAGNOSTICS
 * Attaches to HC:
 *   HC.audio       — Hybrid MP3 loader (./audio/<mood>.mp3) + zero-dep Web Audio synth fallback + SFX
 *   HC.qol         — Pre-action time cost chips & checkpoint/undo snapshots
 *   HC.diagnostics — Live notification badges & save/engine health checks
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

  const TRACK_MAP = Object.freeze({
    Quiet:    "./audio/quiet.mp3",
    Festive:  "./audio/festival.mp3",
    Stormy:   "./audio/storm.mp3",
    Rainy:    "./audio/rain.mp3",
    Tense:    "./audio/tense.mp3",
    Hushed:   "./audio/fog.mp3",
    Battle:   "./audio/battle.mp3"
  });

  function attachPhase8(HC) {
    if (!HC || !HC.bus) return HC;

    /* ---------------- HYBRID MP3 + WEB AUDIO ENGINE ---------------- */
    let muted = true;
    let volume = 0.35;
    let activeMode = "idle"; // idle | mp3 | synth
    let currentMood = null;
    let audioCtx = null;
    let synthNodes = [];
    let mp3El = null;

    function stopAudio() {
      synthNodes.forEach((n) => {
        try { if (typeof n.stop === "function") n.stop(); } catch (_) {}
        try { if (typeof n.disconnect === "function") n.disconnect(); } catch (_) {}
      });
      synthNodes = [];
      if (mp3El) {
        try { mp3El.pause(); } catch (_) {}
        mp3El = null;
      }
      activeMode = "idle";
    }

    function startSynth(mood) {
      if (typeof window === "undefined") return false;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});

      const master = audioCtx.createGain();
      master.gain.value = Math.max(0, Math.min(1, volume)) * 0.2;
      master.connect(audioCtx.destination);
      synthNodes.push(master);

      if (mood === "Rainy" || mood === "Stormy" || mood === "Hushed") {
        // Soft filtered noise bed for rain / storm / fog
        const len = audioCtx.sampleRate * 2;
        const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = audioCtx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = mood === "Stormy" ? 420 : (mood === "Rainy" ? 950 : 300);
        src.connect(filter);
        filter.connect(master);
        src.start();
        synthNodes.push(src, filter);
      } else {
        // Warm low harmonic drone for Quiet / Festive / Tense / Battle
        const freqs = mood === "Festive" ? [220, 277.18, 329.63]
          : (mood === "Tense" || mood === "Battle" ? [110, 155.56] : [146.83, 220]);
        freqs.forEach((f, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = idx === 0 ? "triangle" : "sine";
          osc.frequency.value = f;
          g.gain.value = idx === 0 ? 0.45 : 0.25;
          osc.connect(g);
          g.connect(master);
          osc.start();
          synthNodes.push(osc, g);
        });
      }
      activeMode = "synth";
      return true;
    }

    const audio = {
      TRACK_MAP,
      trackFor(mood) {
        return TRACK_MAP[mood] || TRACK_MAP.Quiet;
      },
      isMuted: () => muted,
      mode: () => activeMode,
      setVolume(v) {
        volume = Math.max(0, Math.min(1, Number(v) || 0));
        if (mp3El) mp3El.volume = volume;
      },
      playMood(mood) {
        currentMood = mood || "Quiet";
        if (muted || typeof window === "undefined") return { playing: false, mode: "muted", mood: currentMood };
        stopAudio();

        const src = this.trackFor(currentMood);
        if (typeof Audio !== "undefined") {
          try {
            const el = new Audio(src);
            el.loop = true;
            el.volume = volume;
            const p = el.play();
            mp3El = el;
            activeMode = "mp3";
            if (p && typeof p.catch === "function") {
              p.catch(() => {
                if (mp3El === el) {
                  stopAudio();
                  startSynth(currentMood);
                }
              });
            }
            return { playing: true, mode: activeMode, mood: currentMood, src };
          } catch (_) {
            // Fall through to procedural synth
          }
        }
        startSynth(currentMood);
        return { playing: activeMode !== "idle", mode: activeMode, mood: currentMood };
      },
      toggleMute(s) {
        muted = !muted;
        if (muted) {
          stopAudio();
        } else {
          const mood = (HC.ambience && s) ? HC.ambience.describe(s, s.at).mood : (currentMood || "Quiet");
          this.playMood(mood);
        }
        return !muted;
      },
      playSFX(kind) {
        if (muted || typeof window === "undefined") return false;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        if (!audioCtx) audioCtx = new AC();
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const freq = kind === "levelup" ? 523.25 : (kind === "coin" ? 880 : (kind === "dice" ? 260 : 340));
        osc.type = kind === "levelup" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        g.gain.setValueAtTime(0.08 * volume, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.16);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.18);
        return true;
      }
    };

    /* ---------------- QOL: COST CHIPS & CHECKPOINTS ---------------- */
    const qol = {
      costChip(actionOrMinutes) {
        const mins = HC.time ? HC.time.costFor(actionOrMinutes) : (Number(actionOrMinutes) || 0);
        if (mins <= 0) return "Instant";
        if (mins < 60) return `${mins}m`;
        const h = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem ? `${h}h ${rem}m` : `${h}h`;
      },
      saveCheckpoint(s, label) {
        if (!s || typeof s !== "object") return false;
        s.core = s.core && typeof s.core === "object" ? s.core : { inventory: {}, npcs: {}, flags: {} };
        const copy = JSON.parse(JSON.stringify(s));
        if (copy.core) delete copy.core.checkpoint;
        s.core.checkpoint = {
          label: label || `Day ${s.day || 1} (${s.at || "realm"})`,
          savedDay: s.day || 1,
          snapshot: copy
        };
        return true;
      },
      restoreCheckpoint(s) {
        if (!s || !s.core || !s.core.checkpoint || !s.core.checkpoint.snapshot) return null;
        return JSON.parse(JSON.stringify(s.core.checkpoint.snapshot));
      }
    };

    /* ---------------- NOTIFICATION BADGES & DIAGNOSTICS ---------------- */
    const diagnostics = {
      badges(s) {
        if (!s) return { heroUpgrade: false, townAction: false, bookDue: false };
        const heroUpgrade = Boolean(s.core && s.core.progression && Array.isArray(s.core.progression.pendingLevelUps) && s.core.progression.pendingLevelUps.length > 0);
        const townFrictions = HC.friction ? HC.friction.activeAt(s, s.at).length : 0;
        const dueCb = HC.consequences ? HC.consequences.checkDue(s, s.at).length : 0;
        const clueReady = HC.clueBoard ? HC.clueBoard.evaluate(s).some((t) => t.solvable) : false;
        return {
          heroUpgrade,
          townAction: townFrictions > 0 || dueCb > 0,
          bookDue: clueReady
        };
      },
      healthCheck(s) {
        const verify = HC.save ? HC.save.verify(s) : { valid: Boolean(s), issues: [] };
        return {
          valid: verify.valid,
          issues: verify.issues,
          schemaVersion: (s && s.engine && s.engine.version) || 1,
          audioMode: audio.mode(),
          muted: audio.isMuted(),
          hasCheckpoint: Boolean(s && s.core && s.core.checkpoint),
          checksum: (s && s.engine && s.engine.checksum) || null
        };
      }
    };

    HC.audio = audio;
    HC.qol = qol;
    HC.diagnostics = diagnostics;

    // Browser floating audio toggle + subtle nav badges
    if (typeof document !== "undefined" && typeof window !== "undefined") {
      const style = document.createElement("style");
      style.textContent = `
        #hc-audio-btn{position:fixed;right:12px;bottom:calc(64px + env(safe-area-inset-bottom));z-index:99;min-height:40px;padding:6px 12px;border-radius:999px;border:1px solid #d9a441;background:#1a1208ee;color:#ffe9a8;font:bold 12px ui-monospace,Menlo,monospace;cursor:pointer}
        .hc-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#e4432f;margin-left:4px;vertical-align:super}
      `;
      document.head.appendChild(style);

      const mountAudioBtn = () => {
        if (document.getElementById("hc-audio-btn")) return;
        const b = document.createElement("button");
        b.id = "hc-audio-btn";
        b.textContent = "Audio: Off";
        b.onclick = () => {
          const liveS = (typeof S !== "undefined" && S) ? S : window.S;
          const on = audio.toggleMute(liveS);
          b.textContent = on ? `Audio: ${audio.mode() === "mp3" ? "MP3" : "Synth"}` : "Audio: Off";
        };
        document.body.appendChild(b);
      };

      const wrapUI = () => {
        mountAudioBtn();
        if (typeof window.draw !== "function" || window.__hcP8Wrapped) return;
        const prev = window.draw;
        window.__hcP8Wrapped = true;
        window.draw = function () {
          prev();
          const liveS = (typeof S !== "undefined" && S) ? S : window.S;
          if (!liveS) return;
          const bg = diagnostics.badges(liveS);
          const nav = document.getElementById("n");
          if (nav) {
            nav.querySelectorAll("button").forEach((btn) => {
              const t = btn.textContent.trim();
              const needsDot = (t === "Hero" && bg.heroUpgrade) || (t === "Town" && bg.townAction) || (t === "Book" && bg.bookDue);
              if (needsDot && !btn.querySelector(".hc-dot")) {
                const dot = document.createElement("span");
                dot.className = "hc-dot";
                btn.appendChild(dot);
              }
            });
          }
        };
      };

      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wrapUI);
      else wrapUI();
    }

    return HC;
  }

  return attachPhase8;
});
