# Village CV

A CV website for desktop and phones: an old Vietnamese village in 3D, where every landmark holds a chapter of the CV.

## What it does

- Opens on a view of the whole village, then follows a small figure in áo dài and turban.
- Walk by clicking a landmark or the ground, or with WASD / the arrow keys. Drag to look around, scroll to zoom.
- Each CV section has its own building: communal house (Summary), village school (Education), smithy and carpentry (Skills), messenger post (Contact), and one tower per company.
- The menu opens every section at once, without walking.
- Without WebGL2 the menu and popups still show the full CV.
- Phones get the same village with their own controls: tap to walk, drag to look, pinch to zoom, and a bar at the bottom for the menu and the map.

Every shape and texture is generated in code; there are no image or model files.

## Tech Stack

Next.js 14, React 18, TypeScript, Three.js, Vitest.

## Getting Started

```bash
npm install
npm run dev      # development server
npm test         # unit tests: layout, path finding, shapes, popup flow
npm run build    # production build
npm run start    # production server
```

## Changing the CV

- `src/cv-data.json`: all CV text.
- `src/village/layout.ts`: where landmarks, roads, water and fences stand.

To add a company:

1. Add it to `companies` in `src/cv-data.json`.
2. Add a site with the same `id` to `SITES` in `src/village/layout.ts`, and a road to its door in `ROADS`.
3. Add its tower (floors and colour) to `LANDMARKS` in `src/village/landmarks.ts`.
4. Keep trees away from it in `KEEP_OPEN` in `src/village/scatter.ts`.

`npm test` fails when a company has no landmark, or when its door cannot be reached on foot.

## Performance

The **Graphics** button switches between High, Medium and Low. Until someone chooses, the scene lowers the level by itself when the frame rate stays under 40.

Open the page with `?bench` to measure all levels; the result is one `BENCH` line in the browser console.
