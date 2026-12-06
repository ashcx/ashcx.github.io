export const publishStatuses = /** @type {const} */ (["draft", "published", "archived"]);
export const photographyTypes = /** @type {const} */ (["corporate-private-events", "stage-work", "photoshoot", "wedding-rom"]);
export const platforms = /** @type {const} */ (["instagram", "tiktok"]);
export const socialCategories = /** @type {const} */ (["corporate", "real-estate", "lifestyle"]);
export const playbacks = /** @type {const} */ (["embed", "local"]);

/** @type {Record<(typeof photographyTypes)[number], string>} */
export const photographyTypeLabels = {
  "corporate-private-events": "Corporate & private events",
  "stage-work": "Stage work",
  photoshoot: "Photoshoot",
  "wedding-rom": "Wedding & ROM"
};

/** @type {Record<(typeof platforms)[number], string>} */
export const platformLabels = {
  instagram: "Instagram",
  tiktok: "TikTok"
};

export const defaultRank = 10;
export const defaultPublishStatus = "published";
export const defaultPhotographyType = "corporate-private-events";

export const aiWordLimits = {
  photographySummary: { min: 30, max: 55 },
  socialSummary: { min: 30, max: 60 },
  cardSummary: { min: 6, max: 15 }
};

export const aiSummaryMarkers = {
  start: "{/* ai-summary:start */}",
  end: "{/* ai-summary:end */}"
};

/** @param {string | undefined} status */
export const isLive = (status) => status !== "draft" && status !== "archived";
