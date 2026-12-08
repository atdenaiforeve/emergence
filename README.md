# EMERGENCE

A self-contained 2D island-world simulation.

Initial visual asset experiments are stored in `assets/terrain/`.

## Start the simulation
Open the repository on GitHub Pages and press **Start simulation** beneath the island map. The eight inhabitants take turns receiving AI-generated decisions from the Cloudflare Workers AI service. Their movement, food gathering, tree work, mining, conversations, building plans, needs, traits and memories are saved with the local world in IndexedDB.

- **Advance one turn** runs a single inhabitant decision.
- **Pause** stops autonomous turns without deleting the world.
- The world save remains local to the browser and device.
- The AI endpoint accepts requests from the project's GitHub Pages origin only. If the AI service is unavailable, inhabitants use a small local fallback decision system.
