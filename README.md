# Liminal Hour

A multiplayer VR horror game set across the first 100 levels of the Backrooms. It runs entirely in the browser: open the page in a headset and press **Enter VR**. You have no legs. You move by pushing off the world with your hands.

## Put it online

1. In this repository, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

There is nothing to build or install. The page must be served over HTTPS for VR and the microphone to work, which GitHub Pages does for you.

## Play

| | VR | Keyboard | Phone |
|---|---|---|---|
| Move | Push off floors, walls and objects with your hands | WASD, Shift to run | Left thumb |
| Jump and climb | Push down with both hands, grab ledges | Space | Jump button |
| Look / turn | Your head, right stick to snap turn | Mouse | Right thumb |
| Lamp | A or X | F | Lamp button |
| Mute | B or Y | M | Mic button |
| Menu | Look at the back of your left forearm | Tab | Levels button |

- **Friends:** press *New code*, then *Copy invite*. Everyone with the link lands in the same room, up to 8 players. The first player hosts and can pick levels. If the host leaves, the next player takes over.
- **Voice** is proximity based: loud beside you, gone at about 22 m, muffled through walls. Monsters hear it too.
- **Find the green door** to reach the next level. One hit wounds you, and almond water heals you. A second hit sends you back to the start.
- **Each entity plays by its own rules.** Hounds back off if you hold their stare. Mannequins move only when nobody is looking. Smilers hunt lamplight. Wretches are blind and hunt sound. Worms feel you move.

## How it works

| Part | File |
|---|---|
| Level list: look, light, sound and entity for all 100 | `src/levels.js` |
| Level generators and props | `src/generators.js`, `src/level.js`, `src/props.js` |
| Baked, bounced 3D lighting | `src/lightvolume.js`, `src/materials.js` |
| Arm movement and collision | `src/locomotion.js`, `src/world.js` |
| Monster behaviour and animation | `src/ai.js`, `src/monsters.js` |
| Rooms, voice, anti-cheat | `src/net.js`, `src/audio.js`, `src/anticheat.js` |
| Scripts that made every texture, model and sound | `tools/` |

Levels are generated from a seed, so each visit is a new layout that everyone in the room shares. To change a level, edit its line in `src/levels.js`.

## Multiplayer without a server

GitHub Pages only hosts files. Players find each other through public Nostr relays using [Trystero](https://github.com/dmotz/trystero), then talk directly to one another over encrypted WebRTC. Two things follow:

- People in a room can learn each other's IP address. Share codes with people you trust.
- Some strict networks (schools, offices, certain mobile carriers) block direct connections. Fixing that needs a TURN server, which you can pass as `turn` to `net.join` in `src/main.js`.

## Anti-cheat, and its limits

Every player's browser re-checks everyone else's movement against the same physics and the same walls. It catches speed hacks, teleporting, flying, walking through walls, extended arms, sped-up clocks, god mode, malformed data, flooding and mismatched builds. Offenders are removed and blocked for six hours by their cryptographic identity, and players can also vote someone out.

This is close to the ceiling for a game with no server, but it is not a guarantee. A cheater can clear their browser to get a new identity, and a cheating host still controls the monsters. Closing those gaps needs a dedicated authoritative server.

## Develop

Serve the folder with any static server, for example `python3 -m http.server`, and open `http://localhost:8000`. `node tests/build_all_levels.mjs` builds all 100 levels and reports any that break. Add `?level=37` to the address to start on a given level.

See [CREDITS.md](CREDITS.md) for sources and licences.
