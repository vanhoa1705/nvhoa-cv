# AGENTS.md

## Project Overview

This is a desktop-first CV website built with Next.js, React, TypeScript, and a pixel-town layout.

## Working Rules

- Keep changes focused and minimal.
- Prefer TypeScript types over `any`.
- Keep components small and under 500 lines when possible.
- Update `src/cv-data.json` for content changes.
- Update `src/town-map-layout.ts` when map positions, signs, or anchors change.
- Keep the desktop experience as the priority.
- Show the mobile unsupported screen instead of forcing a broken mobile layout.

## UI Notes

- The map image and sign anchors must stay aligned.
- Work Experience uses the company district and project popup navigation.
- Use arrow keys for project switching inside Work Experience popups.

## Validation

- Run `npm run build` after meaningful UI or type changes.
- Prefer fixing root causes instead of patching symptoms.

