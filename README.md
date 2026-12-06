# Portfolio site

A static portfolio for event photography, event video and social media content, built with [Astro](https://astro.build) and published to GitHub Pages at [ashcx.github.io](https://ashcx.github.io/). There is no backend or database. Content and images are files in this repository.

Conventions, file layout and rules for contributors (human or agent) are in [AGENTS.md](AGENTS.md).

## Run it locally

Use the Node version in `.nvmrc`.

```bash
npm install
npm run dev        # local preview
npm run validate   # type and content checks
npm run build      # full production build into dist/
```

## Add a gallery

1. Make a folder in `inbox/galleries/` (local only, never committed) and put the source photos in it.
2. Add a `gallery.md` next to them:

   ```yaml
   ---
   title: Company Retreat 2026
   photographyType: corporate-private-events
   guidedContext: >-
     At least 100 characters on what happened, who it was for and why the photos matter.
   featuredRank: 10
   categoryRank: 10
   coverImageIndex: 1
   ---
   ```

   Lower ranks appear first. `coverImageIndex` picks the cover photo (1 is the first, `-1` the last).
3. Run `npm run import:magic`. It writes the optimised images to `public/images/galleries/<slug>/` and the gallery entry to `src/content/photography/<slug>.md`.
4. Check the result with `npm run dev`.
5. Commit the generated files. Do not commit `inbox/`.

If `OPENAI_API_KEY` is set in `.env`, the build also writes titles and summaries for new galleries and social posts. Without a key the build still works.

## Deploy

Push to `main`. GitHub Actions installs dependencies, runs the asset tests and the build, and publishes `dist/` to GitHub Pages. Pull requests run the same build without publishing.
