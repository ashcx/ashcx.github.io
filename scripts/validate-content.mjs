import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { isLive } from "../src/lib/content-values.mjs";
import { manifestImages, readManifest, resolveCoverIndex } from "../src/lib/gallery-manifest.mjs";
import { homepage } from "../src/lib/site.ts";
import { validateCardSummary } from "./lib/card-summary.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const contentDir = path.join(root, "src", "content");
const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

async function existsPublic(publicPath) {
  if (!publicPath || typeof publicPath !== "string") return false;
  if (/^https?:\/\//.test(publicPath)) return true;
  if (!publicPath.startsWith("/")) return false;
  try {
    await access(path.join(publicDir, publicPath.slice(1)));
    return true;
  } catch {
    return false;
  }
}

async function readContentFiles(collection, extensions) {
  const dir = path.join(contentDir, collection);
  const files = (await readdir(dir)).filter((file) => extensions.some((extension) => file.endsWith(extension))).sort();
  return Promise.all(
    files.map(async (file) => {
      const fullPath = path.join(dir, file);
      const parsed = matter(await readFile(fullPath, "utf8"));
      return {
        file,
        slugFromFile: file.replace(/\.(md|mdx)$/, ""),
        data: parsed.data
      };
    })
  );
}

function validateHomepageSlugs(collection, items, slugs) {
  const liveSlugs = new Set(items.filter((item) => isLive(item.data.publishStatus)).map((item) => item.slugFromFile));
  for (const slug of slugs) {
    if (!liveSlugs.has(slug)) fail(`site.ts homepage names "${slug}", but ${collection} has no published entry with that filename.`);
  }
}

async function validatePhotography() {
  const galleries = await readContentFiles("photography", [".md", ".mdx"]);
  validateHomepageSlugs("photography", galleries, [
    ...homepage.carouselLandscapeSlugs,
    ...homepage.carouselPortraitSlugs,
    homepage.walkingTourSlug
  ]);

  for (const gallery of galleries) {
    if (!gallery.data.guidedContext) warn(`Photography gallery "${gallery.file}" has no guidedContext; AI title and summary generation will have little context.`);
    if (gallery.data.cardSummary) {
      const { valid, reason } = validateCardSummary(gallery.data.cardSummary, gallery.data.title || gallery.data.generatedTitle);
      if (!valid) warn(`Photography gallery "${gallery.file}" has a cardSummary that failed: ${reason}.`);
    }

    const images = manifestImages(gallery.slugFromFile, readManifest(root, gallery.slugFromFile));
    if (images.length === 0) {
      fail(`Photography gallery "${gallery.file}" has no usable images in its manifest.json. Run npm run import:magic.`);
      continue;
    }

    const coverImageIndex = gallery.data.coverImageIndex;
    if (coverImageIndex !== undefined && resolveCoverIndex(coverImageIndex, images.length) === undefined) {
      fail(`Photography gallery "${gallery.file}" has coverImageIndex ${coverImageIndex}, outside its ${images.length} images (use 1-${images.length}, or negative from the end).`);
    }

    for (const [index, image] of images.entries()) {
      const displayPath = image.large || image.thumb;
      const thumbPath = image.thumb || image.large;
      if (!(await existsPublic(displayPath))) {
        warn(`Photography gallery "${gallery.file}" image ${index + 1} large path was not found: ${displayPath}`);
      }
      if (!(await existsPublic(thumbPath))) {
        warn(`Photography gallery "${gallery.file}" image ${index + 1} thumb path was not found: ${thumbPath}`);
      }
    }
  }
}

async function validateContentWork() {
  const items = await readContentFiles("content-work", [".md", ".mdx"]);
  validateHomepageSlugs("content-work", items, [homepage.socialLeadSlug, homepage.socialLifestyleSlug]);
  const seenRanks = new Map();
  for (const item of items) {
    if (seenRanks.has(item.data.rank)) {
      warn(`Content items "${seenRanks.get(item.data.rank)}" and "${item.file}" share rank ${item.data.rank}; ties are ordered by filename.`);
    } else {
      seenRanks.set(item.data.rank, item.file);
    }
    if (!item.data.title && !item.data.generatedTitle && !item.data.guidedContext) {
      warn(`Content item "${item.file}" has no title, generatedTitle, or guidedContext; filename fallback will be used.`);
    }
    if (item.data.playback === "local") {
      if (!item.data.videoSrc?.startsWith("/media/social/") || !(await existsPublic(item.data.videoSrc))) {
        fail(`Content item "${item.file}" needs an existing local videoSrc under /media/social/.`);
      }
      if (!item.data.coverImage || !(await existsPublic(item.data.coverImage))) {
        fail(`Content item "${item.file}" needs an existing coverImage for local playback.`);
      }
      if (!item.data.externalUrl) fail(`Content item "${item.file}" needs an externalUrl to its original post.`);
    }
    if (item.data.playback !== "local" && !item.data.embedHtml) {
      fail(`Content item "${item.file}" needs embedHtml or playback: local; the player has nothing else to show.`);
    }
    if (item.data.coverImage && !(await existsPublic(item.data.coverImage))) {
      warn(`Content item "${item.file}" coverImage was not found: ${item.data.coverImage}`);
    }
  }
}

async function validateYouTubeEmbeds() {
  const srcDir = path.join(root, "src");
  const allowed = new Set(["lib/youtube.ts", "lib/youtube-player.ts"]);
  const entries = await readdir(srcDir, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(astro|ts|js|md|mdx)$/.test(entry.name)) continue;
    const fullPath = path.join(entry.parentPath ?? entry.path, entry.name);
    const relative = path.relative(srcDir, fullPath).split(path.sep).join("/");
    if (allowed.has(relative)) continue;
    if (/youtube(?:-nocookie)?\.com\/(?:embed|iframe_api)/.test(await readFile(fullPath, "utf8"))) {
      fail(`src/${relative} builds a YouTube embed directly; use youtubeEmbedUrl() and playYouTubeFrame() so player defaults apply.`);
    }
  }
}

await validateYouTubeEmbeds();
await validatePhotography();
await validateContentWork();

for (const warning of warnings) console.warn(`Warning: ${warning}`);

if (errors.length) {
  console.error(`Content validation failed with ${errors.length} issue${errors.length === 1 ? "" : "s"}:`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("Content validation passed.");
