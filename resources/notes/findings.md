# Design & Architecture Findings (`mansion_hall`)

1. **In-place switchable room layers:** One geometry + layers (`day` / `horror` / `escape` / `zelda` / `stealth` / `pattern`) switchable even via an in-room trigger.
2. **Reusing minigames via skin & parameters:** Isolated mechanics (`timing_bar`, `ring_dial`) adapt across lockpicking, fuse stabilization, clock winding, and chimes via `minigame_requested` parameters.
3. **3–5 minute vertical slices:** Every new idea ships as a compact, self-contained playable scenario.
4. **Two-tier inspection (`Inspect`):** Quick Tier-1 world glance + closer Tier-2 examination revealing clues, items, or minigames.
5. **Single-layout reuse matrix:** Every scenario maps cleanly onto the 6 fixed `mansion_hall` slots (`door_north`, `center_piece`, `west_corner`, `east_corner`, `south_wall`, `floor_grid`).
6. **Patterns as a universal format:** Directional sequences (`["north", "east", "south", "west"]`) drive floor seals, chimes, and telegraphs.
7. **Fair timing-based stealth:** Waypoint routes, readable vision cones, noisy tiles, and 1–2 decoy tools instead of opaque AI.
8. **Separating "Rule" and "Value":** Fair puzzles pair two distinct clues—one giving order/rule, the other giving exact values.
9. **Contextual inspection instead of static lines:** Clues react dynamically across `before` → `after` → `resolved` states driven by `GameState`.
10. **One concrete micro-step on session exit:** Track an actionable 15–20 minute return checkpoint in `STATUS.md`.
11. **Four prototype statuses:** `IDEA` → `SANDBOX` → `IN_ROOM` → `SHELVED`.
12. **`resources/` as single source of truth:** Scenarios, items, clues, palettes, and notes live in `/resources/`.

---

## 13. Grid-Aligned 3/4 Pixel Volume with Clear Silhouettes
A visual benchmark inspired by GBA adventures and classic tile-based RPGs: scenes and objects follow a strict grid with readable "height" and volume (3/4 top-down perspective, visible front faces on ledges/furniture, ground shadows), bold readable silhouettes, and calm backgrounds that never compete with interactive elements.

* **Volume & depth:** Walls, steps, cliffs, and major props show vertical faces and grounding shadows so elevation and walkability read at a glance.
* **Grid & modularity:** Elements align cleanly to tiles with consistent proportions and crisp edges, avoiding floating props or visual noise.
* **Background vs. interactive contrast:** Floors and walls stay restrained, while doors, keys, mechanisms, puzzle pieces, and characters stand out through shape and color contrast.
