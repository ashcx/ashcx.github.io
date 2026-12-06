# AGENTS.md

Astro 5 static portfolio for photography, event video and social-content work, deployed to GitHub Pages. No backend or database. Content, images and generated gallery metadata are files in this repo. README.md is the human intro; this file is the only agent guide.

## Names

The code and the public site use different words. `video`, `videography` and "Event video" are the same thing (`/videography/`). `content`, `content-work` and "Social media" are the same thing (`/content/`). Photography is `photography` everywhere.

## Where things live

- `src/pages/` routes, including the dynamic gallery page and `404.astro`.
- `src/components/`, `src/layouts/BaseLayout.astro` UI. A component's own CSS goes in its `<style>`; `src/styles/global.css` holds what several components share.
- `src/lib/site.ts` site name, phone, pricing, `terms`, `sections` switches, `navItems`, the featured and listed event films, and `homepage` (hand-picked slugs). Change shared facts here, not in pages.
- `src/lib/content-values.mjs` allowed content values and labels. `src/content.config.ts` the collection schemas.
- `src/lib/content.ts` and `gallery-images.ts` filtering, ranking and image helpers. Use them instead of repeating that logic in pages.
- `src/content/photography/`, `content-work/`, `testimonials/` content. The file name is the slug; there is no `slug` override.
- `public/images/galleries/<slug>/` generated gallery images and `manifest.json`. `public/media/` hand-placed service images, social clips (`social/<slug>/video.mp4` and `poster.webp`) and film posters.
- `scripts/` importer, AI copy scripts, `validate-content.mjs`, `check-dist.mjs`, asset tests.
- `inbox/galleries/` local importer input. Untracked on purpose.

## Commands

Run from the repo root. Node version is in `.nvmrc`.

```bash
npm install            # CI uses npm ci
npm run dev
npm run validate       # public-asset check, astro check, content validation (alias: npm run check)
npm run test:assets
npm run build          # import galleries, AI copy, validate, astro build, check-dist
npm run preview
npm run import:magic   # importer only
```

## Conventions

- Ranks are positive integers, lower first. Ties keep the incoming order (galleries newest first, social content by file name). Section visibility lives in `sections`; a hidden section still builds but leaves the nav and `sitemap.xml`.
- Content statuses are `draft`, `published`, `archived`; only `published` entries are listed.
- Keep client JavaScript small and scoped to the component that needs it. Scripts go inside the layout, not after it.
- Interactive toggles are plain `<button aria-pressed>`; do not use tab roles without arrow-key support.
- Keep changes scoped. No drive-by refactors, formatting sweeps or schema changes.
- Do not add or upgrade dependencies unless asked. CI installs from the lockfile.

## Fences

- Never commit `.env`, `inbox/`, `node_modules/`, `.astro/`, `dist/`, `output/` or cache directories. Never put API keys in content, scripts, logs or commits.
- Gallery output is generated. Do not rename or delete derivatives or manifests by hand; change the source photos or `gallery.md` and rerun the importer, then review the diff. Removing or renaming source photos deletes stale outputs.
- Everything in `public/` is published. Keep originals and notes out of it.

## Add a gallery

1. Create `inbox/galleries/<folder>/` (the slugified folder name becomes the slug) and add `.jpg`, `.jpeg`, `.png` or `.webp` photos. Photos are used in natural file-name order.
2. Add `gallery.md` with `guidedContext` (100+ characters), `featuredRank`, `categoryRank` and `coverImageIndex`. `coverImageIndex` is 1-based, or negative to count from the end (`-1` is the last photo); `0` is invalid. Optional keys: `title`, `date`, `photographyType`, `publishStatus`, `client`, `googlePhotosUrl`, `autoSummary`, and `mediumImages`, a list of 1-based photo numbers that also get a medium-size derivative besides the cover.
3. Run `npm run import:magic` (or `npm run build`). Interactive terminals prompt for missing keys; non-interactive runs fail on missing ones except `coverImageIndex`, which is added as `1`.
4. Review and commit the changes to `src/content/photography/<slug>.md` and `public/images/galleries/<slug>/`.

Encoding sizes and quality are in the `encoding` table in `scripts/import-magic-directory.mjs`; changing it re-encodes the affected derivatives.

## AI copy scripts

`npm run social-copy` and `npm run card-summaries` read `.env`, call the OpenAI Responses API only when `OPENAI_API_KEY` is set, and otherwise exit without changes. Model and effort come from `OPENAI_MODEL` and `OPENAI_REASONING_EFFORT` (defaults in `scripts/lib/openai.mjs`). Both skip `autoSummary: false` entries and entries that are not live. A human `title` is never replaced. Without `-- --regenerate` they fill only what is missing; with it they refresh generated copy. Word limits and the AI-summary markers are in `content-values.mjs`.

## Validation and delivery

- Run `npm run validate` and `npm run test:assets` for every change, and `npm run build` for changes to content, gallery inputs, scripts or site config. `check-dist.mjs` runs after the Astro build and fails on a page without one h1, title, description or canonical link, an `<img>` without `alt`, a broken internal link or asset, a sitemap that disagrees with the built pages, or anything that looks like a secret.
- For visual changes, check the affected page with `npm run dev` or `npm run preview`.
- CI (`.github/workflows/deploy-pages.yml`) runs `npm ci`, the asset tests and the build on pull requests and pushes to `main`, and deploys `dist/` from `main`.

Before finishing: changes match the request, content matches its schema, referenced assets exist, no secrets or ignored files are staged, and the commands above pass.
