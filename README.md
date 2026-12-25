# lucienpannatier.ch

Personal site - Head of IT & Information Security / Blue Team, with a photography gallery.
Built with Astro (static output). Terminal / Blue Team aesthetic.

## Develop
```bash
npm install
npm run dev        # http://localhost:4321
```

## Build
```bash
npm run build      # -> dist/
```

## Deploy on Cloudflare Pages
1. Push this repo to GitHub.
2. Cloudflare Pages -> Create project -> connect the repo.
3. Framework preset: **Astro**. Build command `npm run build`, output dir `dist`.
4. Add custom domain `lucienpannatier.ch` (repoint DNS from Adobe to Cloudflare).

## Structure
- `src/albums/<slug>/*.jpg` - source photos (one folder per album). EXIF already stripped.
- `src/data/albums.js` - album slugs + display titles.
- `src/pages/index.astro` - the one-pager (hero, about, skills, career, credentials, watch, projects, photography, contact).
- Look: as on [swisscyberwat.ch](https://swisscyberwat.ch): one light recipe in `global.css`, lit for what is true now (current job, live line, an incident of the last 24 hours); in *What I do now*, one colour a field. The hero's ridge is the real skyline from the Gornergrat (NASA SRTM elevations, heights in `index.astro`), drawn on a canvas by `site.js`. The line under the hero's title bar is the day in Valais.
- `src/pages/albums/[slug].astro` - per-album gallery with lightbox.
- Images are optimised at build (AVIF/WebP, responsive) by Astro's asset pipeline.

## Add / change photos
Drop images into `src/albums/<slug>/`, add the album to `src/data/albums.js` if new, rebuild.
