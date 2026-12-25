# Zim Bus Simulator, phase 1

Build: GitHub Actions makes the APK; build.mjs arranges the files, so they can all sit at the top level of the repo.

Controls: W A S D or arrows, or the on-screen buttons. Autodrive follows the selected route.

Data: `data/` is the only source for cities, roads and elevation control points. Coordinates are 1:25, heights 1:10.
Positions and elevations are approximate, entered from general geography, not traced pixel by pixel from the maps.

Not yet: lake and river water, smooth junctions, collisions.
