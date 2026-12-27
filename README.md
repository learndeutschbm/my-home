# My home

An installable web app showing our house as it is now, the planned upper floor, parking and garden in 3D, plus a board to draw the ground plan.

Every push to `main` is deployed by Vercel, and installed apps pick up the new version the next time they open with internet.

| File | What it holds |
| --- | --- |
| `page.js` | Sizes, rooms, walls, windows, plans and cost figures |
| `view.js` | The 3D house |
| `index.html` | The House page |
| `draw.html` | The drawing board |
| `app.js`, `app.css` | Bottom bar, share, install |
| `sw.js`, `manifest.webmanifest` | Offline use and installing |

There is no build step. To run it locally: `npx serve`.

This is a concept, not a construction drawing. A structural engineer must check everything before building.

This repository is public. Do not add the address, map location, camera positions or family photos.
