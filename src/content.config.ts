import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import { photographyTypes, platforms, playbacks, publishStatuses, socialCategories } from "./lib/content-values.mjs";

const optionalString = z.preprocess((value) => (value === null ? undefined : value), z.string().optional());
const publishStatus = z.enum(publishStatuses).default("published");
const rank = z.number().int().positive();
const coverImageIndex = z.number().int().refine((index) => index !== 0).optional();
const stringArray = z.array(z.string()).default([]);

const photography = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/photography" }),
  schema: z.object({
    title: optionalString,
    generatedTitle: optionalString,
    date: z.coerce.date(),
    photographyType: z.enum(photographyTypes),
    client: optionalString,
    featuredRank: rank,
    categoryRank: rank,
    publishStatus,
    coverImageIndex,
    googlePhotosUrl: optionalString,
    summary: optionalString,
    cardSummary: optionalString,
    guidedContext: optionalString,
    autoSummary: z.boolean().default(true)
  }).strict()
});

const testimonials = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/testimonials" }),
  schema: z.object({
    name: z.string(),
    role: optionalString,
    quote: z.string(),
    highlight: optionalString,
    rank,
    publishStatus
  }).strict()
});

const contentWork = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/content-work" }),
  schema: z.object({
    title: optionalString,
    generatedTitle: optionalString,
    rank,
    platform: z.enum(platforms),
    socialCategory: z.enum(socialCategories),
    publishStatus,
    summary: optionalString,
    guidedContext: optionalString,
    platformCaption: optionalString,
    autoSummary: z.boolean().default(true),
    playback: z.enum(playbacks).default("embed"),
    videoSrc: optionalString,
    embedHtml: optionalString,
    externalUrl: optionalString,
    coverImage: optionalString,
    services: stringArray,
    metrics: z.array(z.object({ value: z.string(), label: z.string() })).default([])
  }).strict()
});

export const collections = {
  photography,
  "content-work": contentWork,
  testimonials
};
