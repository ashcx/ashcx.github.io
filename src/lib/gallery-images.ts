import { findBySlug, type PhotographyEntry } from "./content";
import { manifestImages, readManifest, resolveCoverIndex } from "./gallery-manifest.mjs";
import { homepage } from "./site";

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

// The home "portrait card" is a tall frame (~0.59 width:height at its largest
// size). Natural 2:3 (0.667) and 3:4 (0.75) photos crop well in it, so prefer
// portrait images closest to that range and never land a landscape in the frame.
const homePortraitTargetRatio = 0.7;

const galleryImages = new Map<string, GalleryImage[]>();

export function getGalleryImages(slug: string): GalleryImage[] {
  if (!galleryImages.has(slug)) galleryImages.set(slug, manifestImages(slug, readManifest(root, slug)));
  return galleryImages.get(slug)!;
}

export function getGalleryCover(entry: PhotographyEntry, preferredSize: "large" | "medium" = "large") {
  const images = getGalleryImages(entry.id);
  const position = resolveCoverIndex(entry.data.coverImageIndex, images.length);
  const selectedImage = position === undefined ? undefined : images[position];
  if (selectedImage) return selectedImage[preferredSize] || selectedImage.large || selectedImage.thumb || "";
  return images[0]?.large || images[0]?.thumb || "";
}

export function getFirstCover(
  photos: PhotographyEntry[],
  cover: (photo: PhotographyEntry) => string = (photo) => getGalleryCover(photo, "medium")
) {
  return photos[0] ? cover(photos[0]) : "";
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
// coverImageIndex — that is for the gallery page and may be landscape.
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

export interface HomeCarouselSlide {
  portrait: string;
  landscape: string;
}

// Hero carousel slides: portraits alternate between the curated galleries, the walking
// tour's second-to-last photo comes last, and landscape sources are the curated covers.
export function getHomeCarouselSlides(photos: PhotographyEntry[]): HomeCarouselSlide[] {
  const { carouselLandscapeSlugs, carouselPortraitSlugs, walkingTourSlug } = homepage;

  const landscapes = carouselLandscapeSlugs
    .map((slug) => {
      const photo = findBySlug(photos, slug);
      return photo ? getGalleryCover(photo, "medium") : "";
    })
    .filter(Boolean);

  const portraitsBySource = carouselPortraitSlugs.map((slug) => (findBySlug(photos, slug) ? getMediumPortraitImages(slug, 5) : []));
  const hasWalkingTour = Boolean(findBySlug(photos, walkingTourSlug));
  const portraitTarget = hasWalkingTour ? 4 : 5;
  const portraits: GalleryImage[] = [];
  const rounds = Math.max(0, ...portraitsBySource.map((images) => images.length));
  for (let round = 0; round < rounds && portraits.length < portraitTarget; round += 1) {
    for (const images of portraitsBySource) {
      if (images[round]) portraits.push(images[round]);
      if (portraits.length >= portraitTarget) break;
    }
  }

  if (hasWalkingTour) {
    const walkingTourImages = getGalleryImages(walkingTourSlug);
    const secondLast = walkingTourImages[walkingTourImages.length - 2];
    if (secondLast) portraits.push(secondLast);
  }

  return portraits.slice(0, 5).map((image, index) => {
    const portrait = image.medium || image.large || image.thumb || "";
    return { portrait, landscape: landscapes[index % landscapes.length] || portrait };
  });
}
