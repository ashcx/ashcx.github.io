import { readFileSync } from "node:fs";
import path from "node:path";

export const galleriesDir = (root) => path.join(root, "public", "images", "galleries");

export const manifestPath = (root, slug) => path.join(galleriesDir(root), slug, "manifest.json");

export function readManifest(root, slug) {
  try {
    const manifest = JSON.parse(readFileSync(manifestPath(root, slug), "utf8"));
    return { ...manifest, sourceFiles: manifest.sourceFiles || [] };
  } catch {
    return { sourceFiles: [] };
  }
}

export function manifestImages(slug, manifest) {
  const publicPath = (filename) => (filename ? `/images/galleries/${slug}/${filename}` : "");
  return manifest.sourceFiles
    .map((file) => ({
      thumb: publicPath(file.outputThumb),
      medium: file.outputMedium ? publicPath(file.outputMedium) : undefined,
      large: publicPath(file.outputLarge),
      width: file.width,
      height: file.height,
      aspectRatio: file.aspectRatio || (file.width && file.height ? file.width / file.height : undefined),
      alt: ""
    }))
    .filter((image) => image.thumb || image.large);
}

/** Zero-based position of a 1-based (or negative, from the end) cover index, or undefined when it points outside the gallery. */
export function resolveCoverIndex(index, length) {
  if (!Number.isInteger(index) || index === 0 || Math.abs(index) > length) return undefined;
  return index < 0 ? length + index : index - 1;
}
