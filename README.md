# Liminal Hour

A multiplayer VR horror game set in levels 0 to 10 of the Backrooms. It runs in the browser: open the page in a headset and press **Enter VR**. You have no legs. You move by pushing off the world with your hands.

**Play:** https://tridneu.github.io/Limimal-hour/

There are no menus. You wake up in the break room, where a computer handles your name, suit colour, lobbies and settings, and a lift takes you down. Every level has a story, told in scraps of paper, and something that must be put right before its door will open. The game never tells you what. Finishing a level unlocks the next one.

| | |
|---|---|
| Move | Push off floors, walls and objects |
| Jump and climb | Push down with both hands, grab ledges |
| Turn | Your head, right stick (snap or smooth) |
| Use, pick up, hold | Touch, or squeeze the grip |
| Lamp / microphone | A or X / B or Y |
| Back to the break room | Turn over your left forearm |

It is played in VR only: a headset's own browser, or a headset connected to a PC. There is no keyboard, mouse or phone mode.

## Money and things to wear
Every level holds money: coins, notes, wallets, cash, watches, cash boxes, gold bars and locked briefcases. It is only yours once you are through the door. Whoever is caught keeps half, and the other half lies there in a bag that a teammate can carry out. Getting out, getting out together and never being caught pay extra, and there are tasks for the day and the week.

The shop next to the break room sells things that change how you look and nothing else. Try anything on in front of the mirror, buy it by holding the button for a second, and keep up to five outfits in the locker. Some things are never sold and have to be earned. There is no real money anywhere in the game, and no boxes with surprises.

## Multiplayer

GitHub Pages can only host files, so lobbies need the small relay in [`server/`](server/README.md). It runs on Cloudflare's free plan. Its address is in `src/config.js`; with that left empty the game is single-player.

## Privacy

Players never connect to each other. Movement, voice and lobby lists all go through the relay, which never passes on an address, so nobody in a lobby can learn anyone else's IP. The relay itself has to see the address of whoever connects to it, as every website does. It keeps only a scrambled form of it, in memory while you are connected, and for up to a day if you are banned. A ban also remembers your in-game name and a random account number until it ends. Voice is only sent to players within about 25 metres.

Skin-stealers imitate the people in the lobby. To do that, each player's game keeps up to twelve short clips of what each nearby person said, and a few seconds of how they move, in memory. Clips are never written to disk or uploaded, they are dropped when that person leaves or you close the game, and the server never stores voice. Anyone can switch it off with SETTINGS, *Mimics use my voice*, which also wipes the clips other players hold. Muting a player, or being muted, silences their copy too.

## Fair play, and its limits

- The relay checks speed, teleporting, reach, clocks and message floods, keeps everybody's health, decides which levels a lobby may enter, and signs progress so that an edited save is refused.
- Every player's game also checks the others against the walls of the level, which catches flying and walking through walls.
- The owner of the game has a panel with nine pages: players, own powers, levels, the world (light, gravity, weather, fog, time, music), monsters, tricks, announcements, lobbies and bans. The server checks the owner's pass on every action, so nobody gets that by editing their copy.
- Saves stay on the device, encrypted with a key the browser will not export, in two copies. An edited or swapped-in save is replaced by the last good one. Health is never saved.

No browser game can be made impossible to cheat. Someone can change the game running on their own machine, and the player hosting a lobby still controls its monsters. What the checks do is stop that reaching other people for long.

## Where things are

| Part | File |
|---|---|
| Levels, stories, hidden tasks | `src/levels.js`, `src/stories.js`, `src/quest.js` |
| Generators, baked 3D lighting, surfaces | `src/generators.js`, `src/level.js`, `src/lightvolume.js`, `src/materials.js` |
| What makes each level look like itself | `src/detail.js` (one recipe per level), `src/kit.js` (fittings and small scenes), `src/props.js`, `src/props2.js`, `src/scans.js`, `src/fx.js` (weather, dust, flames) |
| Break room, computer, lift | `src/hub.js` |
| Owner panel | `src/owner.js`, `src/powers.js`, `server/owner.js` |
| Movement and collision | `src/locomotion.js`, `src/world.js` |
| Creatures: thinking, animation, habits, belongings | `src/ai.js`, `src/monsters.js`, `src/motion.js`, `src/acting.js`, `src/gear.js` |
| Player body | `src/avatar.js` |
| Lobbies, voice, checks, saves | `src/net.js`, `src/voice.js`, `src/anticheat.js`, `src/save.js`, `server/` |
| Scripts that made the textures, models and sound | `tools/` |

## Develop

Serve the folder with any static server, for example `python3 -m http.server`. Add `?level=37` on localhost to start on a level, and `&server=http://localhost:8787` to use a local lobby server.

- `node tests/build_all_levels.mjs` builds every level and reports any that break.
- `node tests/quests.mjs` finishes every level's hidden task and checks that all of it can be reached.
- `node tests/server.mjs http://localhost:8787` checks the lobby server, and `tests/owner.mjs` checks that only the owner gets owner powers.

See [CREDITS.md](CREDITS.md) for sources and licences.
