import { getCollection, type CollectionEntry } from "astro:content";
import { isLive, photographyTypeLabels } from "./content-values.mjs";

export type PhotographyEntry = CollectionEntry<"photography">;
export type ContentWorkEntry = CollectionEntry<"content-work">;

export function published<T extends { id: string; data: { publishStatus?: string; date?: Date } }>(items: T[]) {
  return isPublished(items).sort(
    (a, b) => safeDate(b.data.date).getTime() - safeDate(a.data.date).getTime() || a.id.localeCompare(b.id)
  );
}

let publishedPhotos: Promise<PhotographyEntry[]> | undefined;

export function getPublishedPhotos() {
  publishedPhotos ??= getCollection("photography").then(published);
  return publishedPhotos;
}

export function findBySlug<T extends { id: string }>(items: T[], id: string) {
  return items.find((item) => item.id === id);
}

// Social content is ordered by its `rank` (lower first), like the photography galleries.
export function rankContentWork(items: ContentWorkEntry[]) {
  return sortByRank(isPublished(items).sort((a, b) => a.id.localeCompare(b.id)), "rank");
}

function isPublished<T extends { data: { publishStatus?: string } }>(items: T[]) {
  return items.filter((item) => isLive(item.data.publishStatus));
}

export function rankPhotographyForAll(items: PhotographyEntry[]) {
  return sortByRank(items, "featuredRank");
}

export function rankPhotographyForCategory(items: PhotographyEntry[]) {
  return sortByRank(items, "categoryRank");
}

export function galleryUrl(item: PhotographyEntry) {
  return `/photography/gallery/${item.id}/`;
}

export function photographyTypeLabel(item: PhotographyEntry) {
  return photographyTypeLabels[item.data.photographyType];
}

export function displayTitle(item: PhotographyEntry | ContentWorkEntry, fallback = "Untitled") {
  const data = item.data as { title?: string; generatedTitle?: string };
  return cleanTitle(data.title) || cleanTitle(data.generatedTitle) || humanizeSlug(item.id) || fallback;
}

function safeDate(value: unknown) {
  const date = value instanceof Date ? value : new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function cleanTitle(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

// Stable sort: equal ranks keep the incoming order (newest first for galleries, via published()).
function sortByRank<K extends string, T extends { data: Record<K, number> }>(items: T[], rankKey: K) {
  return [...items].sort((a, b) => a.data[rankKey] - b.data[rankKey]);
}

function humanizeSlug(slug: string) {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
