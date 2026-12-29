# The Hollow Crown

A mobile-first fantasy adventure with a persistent local save. The original campaign is retained; optional systems add companion relationships, faction standing, branching investigations, discoveries, crafting, equipment, a codex, interconnected world chronicles and locally generated ambience.

## Play on iPhone

1. Enable GitHub Pages: **Settings → Pages → Deploy from a branch → main → /(root)**.
2. Open the published site in Safari: https://bthom-9.github.io/DND/
3. Use **Share → Add to Home Screen**.
4. Open the installed icon once while online so the offline cache can be prepared.

The game is a browser app, not a native App Store application. iOS may require the first online visit before offline assets are cached.

## Save safety

Saves are stored in Safari's local storage on the device. Open **Save** and copy the complete backup code somewhere safe. Use that code to restore a save after browser data is cleared or when moving to another device. The service worker caches the app shell, not the save data.

## Systems

- Original story, combat, character creation, map, journal and save/restore.
- Companion trust and optional personal chapters.
- Four faction reputations with unlocks and consequences.
- Branching investigations with ability-check, negotiation and combat approaches.
- Discoverable landmarks, field notes and campaign codex.
- Crafting materials, recipes and equippable bonuses.
- World events, travel-day progression and ambient settlement descriptions.
- Three interconnected, multi-chapter world chronicles linking Greyhall, Saltmarrow and Port Gilden through shared historical clues.
- Regional travel routes with journey times, provisions, travel logs and random road encounters.
- Persistent NPC schedules, relationship trust, rumours and multi-stage personal stories.\n- Optional locally generated ambient audio.
- Mobile touch targets, safe-area spacing, larger text and contrast controls.

## Development

- `hollow-crown2.html`: original adventure and app shell.
- `world_expansion.js`: additive world and progression systems.\n- `world_chronicles.js`: three multi-stage narrative arcs and persistent lore discoveries.
- `living_world.js`: regional travel, provisions, map routing and persistent NPC simulation.
- `sw.js`: offline app-shell cache.
- `manifest.webmanifest` and `icon.svg`: install metadata and app artwork.
