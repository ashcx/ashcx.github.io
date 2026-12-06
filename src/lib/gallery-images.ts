import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

export interface GalleryImage {
  thumb: string;
  medium?: string;
  large: string;
  width?: number;
  height?: number;
  aspectRatio?: number;
  alt?: string;
}

interface ManifestSourceFile {
  name?: string;
  outputThumb?: string;
  outputMedium?: string;
  outputLarge?: string;
  width?: number;
  height?: number;
  aspectRatio?: number;
}

// The home "portrait card" is a tall frame (~0.59 width:height at its largest
// size). Natural 2:3 (0.667) and 3:4 (0.75) photos crop well in it, so prefer
// portrait images closest to that range and never land a landscape in the frame.
const homePortraitTargetRatio = 0.7;

function publicPath(slug: string, filename?: string) {
  return filename ? `/images/galleries/${slug}/${filename}` : "";
}

function fromManifest(slug: string): GalleryImage[] {
  const manifestPath = path.join(root, "public", "images", "galleries", slug, "manifest.json");
  if (!existsSync(manifestPath)) return [];

  try {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    return (manifest.sourceFiles || [])
      .map((file: ManifestSourceFile) => ({
        thumb: publicPath(slug, file.outputThumb),
        medium: file.outputMedium ? publicPath(slug, file.outputMedium) : undefined,
        large: publicPath(slug, file.outputLarge),
        width: file.width,
        height: file.height,
        aspectRatio: file.aspectRatio || (file.width && file.height ? file.width / file.height : undefined),
        alt: ""
      }))
      .filter((image: GalleryImage) => image.thumb || image.large);
  } catch {
    return [];
  }
}

export function getGalleryImages(slug: string) {
  return fromManifest(slug);
}

export function getGalleryCover(
  slug: string,
  coverImage?: string,
  coverImageIndex?: number,
  preferredSize: "large" | "medium" = "large"
) {
  const images = getGalleryImages(slug);
  const selectedImage = Number.isInteger(coverImageIndex) && coverImageIndex !== 0 && coverImageIndex !== undefined
    ? images[coverImageIndex < 0 ? images.length + coverImageIndex : coverImageIndex - 1]
    : undefined;
  if (selectedImage) return selectedImage[preferredSize] || selectedImage.large || selectedImage.thumb || "";
  return coverImage || images[0]?.large || images[0]?.thumb || "";
}

function imageAspectRatio(image: GalleryImage): number | undefined {
  if (typeof image.aspectRatio === "number" && image.aspectRatio > 0) return image.aspectRatio;
  if (typeof image.width === "number" && typeof image.height === "number" && image.height > 0) {
    return image.width / image.height;
  }
  return undefined;
}

// Picks the best image for the tall home portrait card: prefers portrait images
// (ratio < 1) closest to the frame's ratio, then falls back to whichever image
// crops least badly when a gallery has no portrait shots. Never uses the manual
// coverImage/coverImageIndex — those are for the gallery page and may be landscape.
function getHomePortraitImage(slug: string) {
  const images = getGalleryImages(slug);
  if (images.length === 0) return undefined;

  const scored = images.map((image, index) => {
    const ratio = imageAspectRatio(image);
    return {
      image,
      index,
      score: ratio === undefined ? Number.POSITIVE_INFINITY : Math.abs(ratio - homePortraitTargetRatio)
    };
  });

  const portraits = scored.filter((entry) => entry.score !== Number.POSITIVE_INFINITY && imageAspectRatio(entry.image)! < 1);
  const pool = portraits.length > 0 ? portraits : scored;
  return [...pool].sort((a, b) => a.score - b.score || a.index - b.index)[0]?.image;
}

export function getHomePortraitCover(slug: string) {
  const image = getHomePortraitImage(slug);
  return image ? image.large || image.thumb || "" : "";
}

// Up to `limit` portrait-orientation images from a gallery, best-fit first
// (closest to the tall home card's ratio). Used by the home hero carousel.
function getPortraitImages(slug: string, limit = 5): GalleryImage[] {
  return getGalleryImages(slug)
    .map((image, index) => ({ image, index, ratio: imageAspectRatio(image) }))
    .filter((entry): entry is { image: GalleryImage; index: number; ratio: number } =>
      entry.ratio !== undefined && entry.ratio < 1)
    .sort((a, b) => Math.abs(a.ratio - homePortraitTargetRatio) - Math.abs(b.ratio - homePortraitTargetRatio) || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.image);
}

// Like getPortraitImages, but only images that have an optimized medium
// derivative — so the home carousel never silently falls back to a heavy
// 2800px large. Falls back to all portraits (large) if none have a medium.
export function getMediumPortraitImages(slug: string, limit = 5): GalleryImage[] {
  const portraits = getPortraitImages(slug, limit * 2);
  const withMedium = portraits.filter((image) => image.medium);
  const pool = withMedium.length > 0 ? withMedium : portraits;
  return pool.slice(0, limit);
}
