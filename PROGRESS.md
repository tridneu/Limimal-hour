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

## Checked
- 200 layouts per level, every spawn good, on all 11 levels. The last fix (ankle-height check) came after the runs for every level but 8; the others were sampled again with 12 layouts each.
- Every level can be finished (2 layouts each). Server and owner checks pass.
- Not yet checked: frame rate in a real headset, movement test on the new maps, several players at once on the new maps.

## Next, in this order
1. Graphics: remaining monsters (level 5 host, level 7, level 8 spider, level 10 worm teeth), checked in their own levels; rounds two and three of the level pictures, triangle counts on levels 8 and 9 (about 540,000 and 690,000 drawn, far too many for a headset).
2. Part 4 mimic and copied voice, part 5 creature behaviour, parts 7 to 10 (beta codes, owner panel, server checks, terms), part 11 full test.
3. Money, levels, cosmetics, shop (asked for after the graphics). A cat that sits on the head is on the list for cosmetics.

## Tools
- Blender (bpy) for modelling and baking; `tools/clean_textures.py` draws level 0's surfaces.
- Unreal 5.7 on the owner's PC (`source/repos/LiminalUnreal`) is only used to build and light rooms; the game itself runs in the browser.
