import { defineCollection, z } from "astro:content";
import { defaultRank, photographyTypes, platforms, playbacks, publishStatuses, socialCategories } from "./lib/content-values.mjs";

const oneOf = (list: readonly string[], value: unknown) => list.includes(String(value));
const stringOrDefault = (fallback: string) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() ? value : fallback), z.string());

const optionalString = z.preprocess((value) => (value === null || value === undefined ? "" : String(value)), z.string()).optional();
const publishStatus = z.preprocess(
  (value) => (oneOf(publishStatuses, value) ? value : "published"),
  z.enum(publishStatuses)
);
const photographyType = z.preprocess(
  (value) => (oneOf(photographyTypes, value) ? value : photographyTypes[0]),
  z.enum(photographyTypes)
);
const contentPlatform = z.preprocess(
  (value) => (oneOf(platforms, value) ? value : "instagram"),
  z.enum(platforms)
);
const socialCategory = z.preprocess(
  (value) => {
    if (String(value) === "adult-education") return "corporate";
    return oneOf(socialCategories, value) ? value : "lifestyle";
  },
  z.enum(socialCategories)
);
const looseDate = z.preprocess((value) => {
  const date = value instanceof Date ? value : new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}, z.date());
const looseBoolean = z.preprocess((value) => value === true || value === "true", z.boolean());
const stringArray = z.preprocess((value) => (Array.isArray(value) ? value.map(String) : []), z.array(z.string()));
const positiveIntegerOptional = z.preprocess((value) => {
  const number = Number(value);
  return Number.isInteger(number) && number !== 0 ? number : undefined;
}, z.number().int().refine((number) => number !== 0).optional());
const rankNumber = z.preprocess((value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : defaultRank;
}, z.number().positive().default(defaultRank));
// Social-content order: lower numbers appear first; unranked entries sort last.
const socialRank = z.preprocess((value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 1000;
}, z.number().positive().default(1000));

const photography = defineCollection({
  type: "content",
  schema: z.object({
    title: optionalString,
    generatedTitle: optionalString,
    date: looseDate.default(new Date(0)),
    photographyType,
    client: optionalString,
    featuredRank: rankNumber,
    categoryRank: rankNumber,
    publishStatus,
    coverImageIndex: positiveIntegerOptional,
    googlePhotosUrl: optionalString,
    summary: optionalString,
    cardSummary: optionalString,
    guidedContext: optionalString,
    autoSummary: looseBoolean.default(true)
  })
});

const testimonials = defineCollection({
  type: "content",
  schema: z.object({
    name: stringOrDefault("Anonymous"),
    role: optionalString,
    quote: stringOrDefault(""),
    highlight: optionalString,
    rank: rankNumber,
    publishStatus
  })
});

const contentWork = defineCollection({
  type: "content",
  schema: z.object({
    title: optionalString,
    generatedTitle: optionalString,
    rank: socialRank,
    platform: contentPlatform,
    socialCategory,
    publishStatus,
    summary: optionalString,
    guidedContext: optionalString,
    platformCaption: optionalString,
    autoSummary: looseBoolean.default(true),
    playback: z.enum(playbacks).default("embed"),
    videoSrc: optionalString,
    embedHtml: optionalString,
    externalUrl: optionalString,
    coverImage: optionalString,
    services: stringArray.default([]),
    metrics: z.array(z.object({ value: z.string(), label: z.string() })).default([])
  })
});

export const collections = {
  photography,
  "content-work": contentWork,
  testimonials
};
