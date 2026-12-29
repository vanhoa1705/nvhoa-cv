# AGENTS.md

## Project Overview

This is a CV website for desktop and phones built with Next.js, React, TypeScript and Three.js. The CV is an old Vietnamese village in 3D.

## Working Rules

- Keep changes focused and minimal.
- Prefer TypeScript types over `any`.
- Keep components small and under 500 lines when possible.
- Update `src/cv-data.json` for content changes.
- Update `src/village/layout.ts` when landmarks, roads, water or obstacles move.
- All 3D shapes and textures are made in code: no image or model files.
- The village must look the same on every visit: take random numbers from `randomFrom(seed)`, never from `Math.random`.
- Desktop uses `Hud.tsx`; phones (narrow, or held sideways) use `MobileHud.tsx` with the same village. Check both after UI changes.

## UI Notes

- Every CV section and company needs exactly one landmark with the same `id` in `SITES`.
- The CV must stay readable from the menu without the 3D view (no WebGL2). While the village loads, only the loading card shows.
- Work Experience uses the tower street and project popup navigation.
- Use arrow keys for project switching inside Work Experience popups.

## Validation

- Run `npm test` after every change in `src/village` or `src/town-map`.
- Open the page with `?bench` after changes that add geometry; the budget is in `docs/superpowers/plans/2026-12-24-village-3d.md`.
- Run `npm run build` after meaningful UI or type changes.
- Prefer fixing root causes instead of patching symptoms.

