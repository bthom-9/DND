/* THE HOLLOW CROWN — PIXEL-ART INTERIOR HEADERS & SEASONAL MAP PARTICLES
 * Attaches to HC.atmosphere:
 *   renderInteriorHeader(s, sceneType) — Pixel-inspired SVG headers for tavern/shop/ruin/camp/road
 *   renderSeasonalParticles(s)         — Subtle animated snow/leaf/petal/firefly SVG overlay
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

  const INTERIORS = {
    tavern: { bg: "#1a1410", wall: "#35261c", accent: "#e09f3e", label: "Hearth & Tavern" },
    shop:   { bg: "#16181c", wall: "#2b303a", accent: "#c8a35d", label: "Merchant Stall" },
    ruin:   { bg: "#121315", wall: "#272a2e", accent: "#8c969e", label: "Weathered Ruins" },
    camp:   { bg: "#0f1419", wall: "#1c2824", accent: "#f08a4b", label: "Roadside Camp" },
    road:   { bg: "#14181e", wall: "#232e26", accent: "#9ab39e", label: "Open Road" }
  };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function attachAtmosphere(HC) {
    if (!HC || !HC.bus) return HC;

    function prefersReducedMotion() {
      return Boolean(
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }

    function detectSceneType(s) {
      if (!s) return "road";
      if (s.core && s.core.delve && s.core.delve.active) return "ruin";
      if (s.fight) return "ruin";
      if (typeof draft !== "undefined" && draft && /shop|market|stall/i.test(String(draft.scene || ""))) return "shop";
      if (typeof draft !== "undefined" && draft && /camp|rest/i.test(String(draft.scene || ""))) return "camp";
      if (s.world && s.world.onRoad) return "road";
      return "tavern";
    }

    function getSeasonName(s) {
      if (HC.seasons && typeof HC.seasons.current === "function") {
        return HC.seasons.current(s).name;
      }
      return "Spring";
    }

    function renderInteriorHeader(s, sceneType) {
      const key = INTERIORS[sceneType] ? sceneType : "road";
      const cfg = INTERIORS[key];
      const season = getSeasonName(s);
      const place = (s && s.at) || "The Realm";
      const weather = (s && s.world && s.world.weather) || "Clear";
      const rain = (weather === "Rain" || weather === "Storm")
        ? `<line x1="60" y1="0" x2="50" y2="38" stroke="#9ec5e6" stroke-width="1" opacity="0.45"/><line x1="150" y1="0" x2="140" y2="38" stroke="#9ec5e6" stroke-width="1" opacity="0.45"/><line x1="260" y1="0" x2="250" y2="38" stroke="#9ec5e6" stroke-width="1" opacity="0.45"/>`
        : "";
      const lantern = (key === "tavern" || key === "shop" || key === "camp")
        ? `<rect x="296" y="10" width="8" height="10" fill="${cfg.accent}" opacity="0.88">${prefersReducedMotion() ? "" : '<animate attributeName="opacity" values="0.88;0.62;0.88" dur="2.8s" repeatCount="indefinite"/>'}</rect>`
        : "";

      return `<svg data-hc-interior="${key}" viewBox="0 0 340 42" width="100%" role="img" aria-label="${esc(cfg.label)} header" style="border-radius:8px;margin-bottom:6px;display:block;border:1px solid var(--line,#444)">
        <rect width="340" height="42" fill="${cfg.bg}"/>
        <rect x="0" y="24" width="340" height="18" fill="${cfg.wall}"/>
        <rect x="20" y="14" width="22" height="10" fill="${cfg.wall}"/>
        <rect x="110" y="12" width="14" height="12" fill="${cfg.wall}"/>
        ${lantern}
        ${rain}
        <text x="12" y="25" font-size="11" fill="#ece2cc" font-weight="bold">${esc(place)}</text>
        <text x="12" y="37" font-size="9.5" fill="${cfg.accent}">${esc(cfg.label)} · ${esc(season)} · ${esc(weather)}</text>
      </svg>`;
    }

    function renderSeasonalParticles(s) {
      const season = getSeasonName(s);
      const spec = season === "Winter"
        ? { color: "#e6f0f8", r: 2.2, label: "Snowfall" }
        : season === "Autumn"
          ? { color: "#d97b38", r: 2.6, label: "Falling leaves" }
          : season === "Summer"
            ? { color: "#f5d76e", r: 1.8, label: "Fireflies" }
            : { color: "#e8b4c8", r: 2.0, label: "Blossoms" };

      const xs = [28, 74, 128, 186, 240, 292, 336];
      const reduced = prefersReducedMotion();
      const dots = xs.map((x, i) => {
        const delay = (i * 0.6).toFixed(1);
        const dur = (4.2 + (i % 3) * 1.1).toFixed(1);
        return `<circle cx="${x}" cy="10" r="${spec.r}" fill="${spec.color}" opacity="0.65">${reduced ? "" : `<animate attributeName="cy" values="6;96" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.75;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>`}</circle>`;
      }).join("");

      return `<svg data-hc-particles="${season.toLowerCase()}" viewBox="0 0 370 100" width="100%" role="img" aria-label="${esc(spec.label)} overlay" style="pointer-events:none;position:relative;margin-top:-12px;margin-bottom:4px;opacity:0.75">${dots}</svg>`;
    }

    HC.atmosphere = { INTERIORS, detectSceneType, prefersReducedMotion, renderInteriorHeader, renderSeasonalParticles };
    return HC;
  }

  return attachAtmosphere;
});
