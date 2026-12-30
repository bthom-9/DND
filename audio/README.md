# Optional Drop-In MP3 Audio Tracks

The Hollow Crown plays **locally synthesized Web Audio API ambience** out of the box so the app works completely offline with zero external audio downloads.

If you want recorded fantasy MP3 tracks instead, drop royalty-free / CC0 MP3 files into this folder using these exact filenames — the app will automatically detect and play them when audio is toggled on:

| Filename | Used When |
| :--- | :--- |
| `quiet.mp3` | Default town / calm travel ambience |
| `festival.mp3` | Active festival event in a settlement |
| `rain.mp3` | Steady rain weather |
| `storm.mp3` | Heavy storm weather |
| `fog.mp3` | Low mist / hushed ambience |
| `tense.mp3` | Active bandits / raiders crisis |
| `battle.mp3` | Combat encounters |

### Recommended Free / CC0 Sources
- **OpenVFX Fantasy RPG Music (14 CC0 1.0 MP3 tracks):** https://openvfx.ai/assets/fantasy-rpg-music/
- **alkakrab Free 10 RPG Ambient Tracks (MP3/WAV/OGG):** https://alkakrab.itch.io/free-10-rpg-game-ambient-tracks-music-pack-no-copyright
- **VibeWave Fantasy Tavern Folk (free MP3):** https://www.vibewave.net/music/fantasy-tavern-folk

*(After adding `.mp3` files, add them to `FILES` in `sw.js` and bump the `CACHE` version if you want offline PWA caching for them too.)*
