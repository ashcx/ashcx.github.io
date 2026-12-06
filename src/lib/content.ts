import type { CollectionEntry } from "astro:content";
import { isLive, photographyTypeLabels } from "./content-values.mjs";

export type PhotographyEntry = CollectionEntry<"photography">;
export type ContentWorkEntry = CollectionEntry<"content-work">;

export function published<T extends { data: { publishStatus?: string; date?: Date } }>(items: T[]) {
  return isPublished(items).sort((a, b) => safeDate(b.data.date).getTime() - safeDate(a.data.date).getTime());
}

// Social content is ordered by its `rank` (lower first), like the photography galleries.
export function rankContentWork(items: ContentWorkEntry[]) {
  return sortByRank(isPublished(items), "rank");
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
  return `/photography/gallery/${entrySlug(item)}/`;
}

export function photographyTypeLabel(item: PhotographyEntry) {
  return photographyTypeLabels[item.data.photographyType];
}

export function entrySlug(item: PhotographyEntry | ContentWorkEntry) {
  return item.id.replace(/\.(md|mdx)$/, "");
}

export function displayTitle(item: PhotographyEntry | ContentWorkEntry, fallback = "Untitled") {
  const data = item.data as { title?: string; generatedTitle?: string };
  return cleanTitle(data.title) || cleanTitle(data.generatedTitle) || humanizeSlug(entrySlug(item)) || fallback;
}

function safeDate(value: unknown) {
  const date = value instanceof Date ? value : new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function cleanTitle(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function sortByRank<K extends string, T extends { data: Record<K, number> }>(items: T[], rankKey: K) {
  return items
    .map((item, originalIndex) => ({ item, originalIndex }))
    .sort((a, b) => {
      const rankDifference = a.item.data[rankKey] - b.item.data[rankKey];
      return rankDifference || a.originalIndex - b.originalIndex;
    })
    .map(({ item }) => item);
}

function humanizeSlug(slug: string) {
  return slug
    .replace(/\.(md|mdx)$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
