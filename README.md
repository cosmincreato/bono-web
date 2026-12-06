# bono-web

The download page for Bono. Static files only: no build step, no tracking, no external requests.

## Run locally
```
python -m http.server 8090
```
Then open http://127.0.0.1:8090. Opening `index.html` straight from disk won't work, because ES modules and the 3D model need http.

## Before publishing
1. Copy the installer to `downloads/bono-setup.exe`, or host it elsewhere (for example a GitHub Release).
2. Edit the `DOWNLOAD` block at the top of `js/main.js`: `url`, `file` (the name shown on the page) and `version`.
3. Upload the whole folder to any static host (GitHub Pages, Netlify, Cloudflare Pages). Serve `.glb` as `model/gltf-binary`; most hosts already do.

## How it works
- `js/main.js` builds the tunnel from the page layout. It is an SVG path that passes beside each section's card (`data-bono="left|right|center|end"`). It also moves the 3D Bono (`assets/bono-mole.glb`, three.js r181 vendored in `vendor/three`) along that path as you scroll. The tunnel is drawn up to where he has dug, he kicks up dirt and turns toward the direction he's going, and at rest he looks at your pointer.
- With reduced motion turned on, Bono follows the scroll directly, with no easing or dirt.
- `assets/surface.webp` (grass, molehill, sign) and `assets/rocks/*.webp` are rendered in Blender from `art/` and the `Web` scene of `RSH-ByteACTZ/art/bono-house.blend`. Rock shapes come from Poly Haven's *Rock Moss Set 02* (CC0), re-shaded as clay. If you re-render the surface, update `HOLE` in `js/main.js` (the hole's position as fractions of the image).

## Credits
Atkinson Hyperlegible font (SIL OFL, `fonts/OFL.txt`) · three.js (MIT, `vendor/three/LICENSE`) · Poly Haven rocks (CC0).
