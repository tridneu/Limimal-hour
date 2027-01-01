# Progress: levels 0 to 10, closed beta

Work happens on the `closed-beta` branch. `main` is the live game and is not touched until it is approved.

## Done
- Part 1: levels 11 to 100 removed, the game ends properly after level 10. The old game is kept on the `backup-100-levels` branch.
- Part 2: solid shapes match what is drawn, with a view that shows them.
- Parts 3 and 6 (built, final long test still to run): checked spawns, flush exits, bigger maps, car park with a ramp on level 1.
- Visual pass, level 0: own wallpaper, carpet, ceiling and trim; long corridors; glowing panels; corner shading; olive grade; softer torch.
- Light bake fix (all levels): walls lit from two sides no longer show hard-edged patches.
- Visual pass, levels 1 to 10, first round: own colour mood, bounced light, brightness, real skies, stronger torch, water back in level 7, wooded banks on level 10.
- New player model: smooth suit, moulded gloves, helmet with visor, plus a lighter copy for players further away.

- Creature materials redrawn (wet black, muscle, skin); Skin-Stealer, Hound, Clump, Wretch, Faceling and Duller baked again without splatter or noise.

- All monsters for levels 0 to 10 rebuilt or cleaned, pictured in their own levels except level 7.
- Props further away use about a third of the triangles (`tools/lods.mjs`). Heaviest view per eye, headset settings, seed 5: 31k, 187k, 79k, 100k, 133k, 103k, 60k, 45k, 233k, 133k, 238k triangles for levels 0 to 10 (was up to 493k). Measured with `tests/perf.html` on an RTX 5070, which says nothing about a headset's own speed.
- Second picture round done for levels 2, 3, 4, 5, 8 and 10.

## Checked
- 200 layouts per level, every spawn good, on all 11 levels. The last fix (ankle-height check) came after the runs for every level but 8; the others were sampled again with 12 layouts each.
- Every level can be finished (2 layouts each). Server and owner checks pass.
- Not yet checked: frame rate in a real headset, movement test on the new maps, several players at once on the new maps.

## Next, in this order
1. Graphics: second picture round for levels 0, 1, 6, 7 and 9, third round for all; before and after sheets; other players' movement smoothing.
2. Part 4 mimic and copied voice, part 5 creature behaviour, parts 7 to 10 (beta codes, owner panel, server checks, terms), part 11 full test.
3. Money, levels, cosmetics, shop (asked for after the graphics). A cat that sits on the head is on the list for cosmetics.

## Tools
- Blender (bpy) for modelling and baking; `tools/clean_textures.py` draws level 0's surfaces.
- Unreal 5.7 on the owner's PC (`source/repos/LiminalUnreal`) is only used to build and light rooms; the game itself runs in the browser.

## Mimic movement (done)
- It records the real strokes of each player: where a palm lands and leaves, the path through the air, wrist turn, rhythm at each speed, lag between the hands, head movement. It plays those back with the palms locked to the floor.
- Undisguised it crawls and bounds on hands and feet.
- Arms of every player body keep one length (they used to stretch up to 1.7 times).
- It frees itself: new route, step clear, new errand, quiet change of place. `tests/stuck.mjs` tries to trap it on every level.
- Checked by `tests/mimic.mjs`, `tests/stuck.mjs`, `tests/brains.mjs`. `tests/mimic.html` shows player and copy side by side.

## Headset only (done)
- No keyboard, mouse or computer play. Leaving VR leaves the lobby and goes back to the break room.

## Accounts, codes, terms (server done, screens done)
- `server/room.js` Registry: accounts, one-time codes, terms with version and time, bans, mutes, lobby bans, every lobby, action log. `tests/accounts.mjs`.
- `src/door.js` terms and code screens, `src/terms.js` the text. Raise TERMS in both places when the text changes.
## Copied voice (done)
- `src/impostor.js` who and when, `src/voiceworker.js` + `src/voicebox.js` the model, `src/lines.js` the only lines there are.
- After three phrases and four seconds of speech; 1 to 2 seconds a line on a computer. Wiped at the end of the match, on leaving, and on withdrawing.
- Not measured on a stand-alone headset: it stops by itself when the picture stutters, and real clips are used instead.

## Owner panel (done)
- Name tags over every head (`src/tags.js`), the card that opens when the owner clicks one (`src/card.js`), pages CODES, PEOPLE, LOG and every lobby in `src/owner.js`. All buttons pressed by a script, none dead.

# NEXT UPDATE (two lists from the owner, 1 January). Order: A, then B, then money and cosmetics
Backup branch: backup-before-hard-mode
## A. Game update (attachment 0a2dce9c)
1 hitboxes exact (1 cm small, 2 cm large) | 2 nothing floats | 3 puzzles: level 0 five levers, level 1 five fuses, 2-10 one extra step | 4 everything loaded at any distance | 5 monsters per level, normal and hard, one settings file | 6 Unknown Presences faster | 7 mimics on every level | 8 blobs with arms | 9 hard mode | 10 frame rate | 11 tests, pictures, report
## B. Staff system (attachment a1295939)
Trial Mod, Mod, Admin: codes, panels, cheat alerts with replay, reports, limits, log, owner STAFF tab

## Done on 1 January
- Solid shapes follow the drawn mesh: all 782 objects within 1 cm (small) or 2 cm (large), tests/hitboxes.mjs
- New player: the hazmat suit, 15 finger joints a hand, fingers wrap around what they hold, src/fingers.js, tools/player_mesh.py
- The mimic's true form is the Hollow Stalker. It tears out of the suit in 1.25 s (src/main.js torn, CHANGE in src/rules.js), keeps its bent posture (keep in tools/stalker_joints.json) and runs on the tips of its claws
- Staff system: server/staff.js, src/staff.js. tests/staff.mjs, tests/cheats.mjs
- Everything drawn at any distance, all pictures uploaded behind the loading screen

## Money, levels, things to wear, shop (done)
- `src/economy.js`: every price, reward, drop and XP number, shared by game and server. `server/bank.js`: the ledger. Every reward and purchase has a number and counts once. `tests/bank.mjs` (live server), `tests/economy.mjs` (careers against the targets)
- `src/loot.js`: placing, models, drawers, cabinets, ducts, chests, briefcase with two locks. `tests/loot.mjs`. `src/pay.js`: the card at the end
- The way out: the first one through the door starts 25 seconds for the others. Playing alone runs in a lobby of its own (code SOLO...) so that the server can count
- A broken line: the game goes back by itself, what was carried waits for five minutes
- `src/wear.js`: 20 things, hanging parts, glass, flames, screens. Models and pictures from exact shapes: `python3 tools/wear.py [name]` (tools/wear.py, tools/wear2.py, tools/wear_bake.py). `tests/wear.html` shows them
- `src/shop.js`: the room, stands, price cards (buying is a press of one second), locker, outfits, mirror, clerk
- Owner panel, PEOPLE, MONEY: give, take, history, start afresh, switch a thing off for everybody
- Hard: the team shares `chances` (src/rules.js); who is caught after that stays behind. All lost: back to the break room
- `src/squeeze.js`: on a headset every picture is packed again on the graphics chip itself (ASTC 4x4), a quarter of the memory: a level held 370 to 750 MB of pictures before. A strong headset (8 GB) gets the sharp 2K pictures as well. Checked against a decoder that knows nothing of it: 40 to 53 dB for colours, about 35 for bumps. `?pack` does the same on a computer (BC7). `tools/alpha.py` after adding pictures
- Hard: `chances` by level and team size, `seize` (levels 3, 7, 8: a mimic that reaches you has you), `leap`, `few` (small teams are left alone for longer). `tests/match.mjs` plays whole teams through; people there miss a wall now and then and slow down in corners
- three.js only hides what has visible === false. A 0 is drawn. That is how a mimic's spare body came to stand at the start

- Fixes after the first release: everybody arrives inside the break room (`tests/hub.mjs`), a mimic looks like you when you play alone, its true form stands and walks upright and then runs, all creatures see 60 m (`FAR`), Hard is faster, the suit takes your colour, running builds up to 3.4 m/s extra (`stride` in src/locomotion.js, `tests/running.mjs`)

- One of each creature and one mimic on every level, both modes (`mimics`, `others`, CAST in src/rules.js). The Unknown Presence (`b_gaze` in src/ai.js) goes when somebody looks at it. Creatures keep striking while they can reach somebody (`AGAIN`). `tests/gaze.mjs`
- Guests used to get every creature twice when the host's stream came in while their level was still loading (`grow` in src/main.js)
- Levels 2 to 10: `src/beasts.js` moves everything by hand-written performance: planted feet, hanging chains and hair, five states that melt into each other. `tests/beasts.html` films and measures them. New models: `tools/beast_mesh.py` (prep, view, build), skeletons in `tools/beasts/`. Bones for the Smiler, the Thing and the Worm: `tools/beast_rerig.py`
- `Furrow` in src/fx.js: soil and shaking wheat over the worm. What hunts has a loud way out of its own in src/audio.js (`mon`, `roar`, `scare`)

## Waiting for a real headset
Frame rate, comfort of the new speeds, catching money with real hands, loading time with the packed pictures. Everything else on the lists is built and tested by script.

## Full quality models, quiet Level 0, dark maps
- Houses and cars: `tools/hero_props.py` keeps their picture files byte for byte (`_hc` colour, `_hn` relief, `_hm` shine and metal) and up to 800,000 triangles, with two lighter versions for further away. Monsters: `tools/hero_beasts.py` puts the fine body on the old skeleton
- `src/gloom.js`: how dim every level is, and how many parts of it are dark
- Level 0: `b_gaze` in `src/ai.js`. Two to five minutes of nothing, then it stands there and runs. No mimic
- `tests/leaks.mjs`, `tests/escape.mjs`: nobody may get out of a map
- Not tried yet: a real headset. Player suit and mimic still have the lighter body (their pictures are at full size)
