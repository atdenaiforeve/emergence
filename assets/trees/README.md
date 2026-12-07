# EMERGENCE trees

The first island has 58 persistent trees placed from its woodland features. The tree locations are fixed; loading the world does not randomly regenerate the forest.

## Tree data
- `world/trees.json` is the canonical starting forest.
- Each tree has an ID, tile position, species, health, chop progress, state and wood yield.
- Three tree appearances: oak, pine and birch.
- A felled tree becomes a stump and awards wood to the world resource store.
- Trees do not respawn automatically.

## Human-only chopping
`EmergenceTrees.chop(world, treeId, workerId, effort)` only accepts a worker ID belonging to a registered human in `world.simulation.inhabitants`. The AI job system can use `EmergenceTrees.getWorkTarget(world)` to find a standing tree.

This establishes the tree resource and work rules. Autonomous human decision-making, tool use, carrying logs, and construction jobs are later simulation systems; they are not claimed to be implemented yet.
