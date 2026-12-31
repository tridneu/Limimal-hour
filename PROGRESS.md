# Progress: levels 0 to 10, closed beta

Work happens on the `closed-beta` branch. `main` is the live game and is not touched until it is approved.

## Done
- Part 1: levels 11 to 100 removed, the game ends properly after level 10. The old game is kept on the `backup-100-levels` branch.
- Part 2: solid shapes match what is drawn, with a view that shows them.
- Parts 3 and 6 (built, final long test still to run): checked spawns, flush exits, bigger maps, car park with a ramp on level 1.
- Visual pass, level 0: own wallpaper, carpet, ceiling and trim; long corridors; glowing panels; corner shading; olive grade; softer torch.
- Light bake fix (all levels): walls lit from two sides no longer show hard-edged patches.

## Next
- Visual pass for levels 1 to 10, monsters, player model and hands, using level 0 as the standard.
- Run every level 200 times through the spawn test.
- Part 4: mimic behaviour and copied voice. Part 5: monsters. Parts 7 to 10: beta codes, owner panel, server checks, terms.
- Part 11: full test with several players.

## Tools
- Blender (bpy) for modelling and baking; `tools/clean_textures.py` draws level 0's surfaces.
- Unreal 5.7 on the owner's PC (`source/repos/LiminalUnreal`) is only used to build and light rooms; the game itself runs in the browser.
