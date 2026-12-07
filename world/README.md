# EMERGENCE

A self-contained 2D island-world simulation.

## The permanent world
EMERGENCE has exactly one world: **World 001 — The Island**. The canonical starting terrain is stored in `world/first_island.json`. The application must never generate a replacement island or offer world selection.

## Run the prototype
Open the repository through a static web host (for example, GitHub Pages). The root `index.html` loads the fixed island and stores a local copy in IndexedDB on first launch.

## Save behaviour
- The browser creates one IndexedDB database: `emergence-permanent-world`.
- The only world key is `world-001`.
- First launch copies the canonical island into the local save.
- Later launches load the local saved copy; they do not fetch or regenerate a replacement.
- Simulation state is stored alongside the map so future inhabitants, buildings, events and world changes can persist.
- The save is local to this browser profile on this device. Clearing site data or changing browsers can remove or separate that save. Add an export/import backup before relying on long-term progress.

GitHub contains the initial canonical map and application code. It does not receive the user's local simulation progress.
