# The Hollow Crown

A mobile-friendly, browser-based fantasy text adventure. The game is a single HTML file and stores its save locally in your browser.

## Play on iPhone

1. Enable GitHub Pages for this repository: **Settings → Pages → Deploy from a branch → main → /(root)**.
2. Open the published site in Safari. The root page redirects to the game.
3. In Safari, use **Share → Add to Home Screen** for an app-like icon.

You can also open [hollow-crown2.html](./hollow-crown2.html) directly from the repository.

## Saves

The game uses browser local storage. In the **Save** tab, copy the save code periodically and keep it somewhere safe. Browser data clearing, private browsing, or switching devices can remove or isolate local saves. Use the restore field in the Save tab to load a backup.

## Mobile notes

The interface is designed for narrow screens and touch input. No account, app installation, or server-side game database is required. The published site must be served over HTTPS for the most reliable iPhone experience.

## Development

The playable game is maintained in `hollow-crown2.html`. The root `index.html` is a small redirect for GitHub Pages.
