# First Island

A fixed 96 × 96 tile world for EMERGENCE. Each tile is 32 × 32 pixels, giving a 3072 × 3072 px world when rendered at native tile size.

- 8 terrain categories: water, grass, dirt, sand, stone, mountain, snow and mud.
- Irregular coastline, western highlands, inland lake, winding river and southern estuary.
- A 20 × 17 tile meadow is reserved as a possible town site for eight inhabitants.
- The town site is deliberately empty; inhabitants can decide how to use it later.
- `first_island.json` stores the permanent terrain and per-tile variation choices. Do not regenerate on each launch.
- Save changing simulation state separately on the user's device. Load the existing local save before creating a new world.

The SVG is a lightweight map preview. The JSON is the authoritative tile map and references the existing 15-variant PNG folders under `assets/terrain/`.
