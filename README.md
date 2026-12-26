# Zim Bus Simulator, phase 1

Build: GitHub Actions makes the APK; build.mjs arranges the files, so they can all sit at the top level of the repo.

Controls: W A S D or arrows, or the on-screen buttons. Autodrive follows the selected route.

Data: `data/` is the only source for cities, roads and elevation control points. Coordinates are 1:25, heights 1:10.
Positions and elevations are approximate, entered from general geography, not traced pixel by pixel from the maps.

Not yet: lake and river water, smooth junctions, collisions.

## Scenery
- `scenery.js`: soil, grass, noise and normal textures, sky, red verges, dirt tracks, rocks, tufts, shrubs and acacia are all generated in code (no new asset files).
- `zimbabwe_vegetation_config.json`: `zones` (colour, trees, shrubs, species), `spacing`, `roadside` (band, density, accent), and per quality `pixelRatio`, `maxTuft`, `maxRock`, `maxShrub`, `maxShadow`.
- Shadows are soft blobs under trees. Terrain uses albedo and normal maps only (no roughness or AO, to save mobile GPU time).
