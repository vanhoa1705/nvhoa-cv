# Mini Town CV

A desktop-first CV website built with **Next.js**, **React**, **TypeScript**, and **Three.js-inspired pixel town UI**.

## What it does

- Renders a small pixel town inspired by the reference map.
- Lets users move a cute character with mouse clicks and arrow keys.
- Opens CV popups when the character reaches a house.
- Shows work experience as a company district with multiple projects.
- Shows a mobile unsupported message on small screens.

## Tech Stack

- Next.js 14
- React 18
- TypeScript
- Three.js

## Getting Started

Install dependencies:

```bash
npm install
```

Run the dev server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

## Configuring the CV content

Most CV content is editable from:

- `src/cv-data.json` — hero copy, locations, companies, skills, contact info, and project content
- `src/town-map-layout.ts` — sign positions, anchors, and zone boxes on the map

If you want to add a new company or update existing sections, edit `src/cv-data.json` first, then adjust the matching map positions if needed.

## Notes

- The experience is optimized for desktop screens.
- Mobile users will see a “Mobile not supported” message.
- Keep the map layout and sign anchors in sync when you update positions.

