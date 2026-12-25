# Zim Bus Simulator, phase 1

Run: `python3 -m http.server` then open http://localhost:8000 (or enable GitHub Pages). Opening index.html as a file will not work. Three.js loads from jsDelivr, so you need a connection.

Controls: W A S D or arrows, or the on-screen buttons. Autodrive follows the selected route.

Data: `data/` is the only source for cities, roads and elevation control points. Coordinates are 1:25, heights 1:10.
Positions and elevations are approximate, entered from general geography, not traced pixel by pixel from the maps.

Not yet: lake and river water, smooth junctions, collisions.
