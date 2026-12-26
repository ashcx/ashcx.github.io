import { aiWordLimits } from "../../src/lib/content-values.mjs";
import { cleanString, normalizeForComparison } from "./openai.mjs";

const { min: minWords, max: maxWords } = aiWordLimits.cardSummary;
const stopWords = new Set([
  "a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"
]);

export function sanitizeCardSummary(value) {
  return cleanString(value)
    .replace(/^[-*•]+\s*/, "")
    .replace(/^["“”'‘’]+|["“”'‘’]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateCardSummary(value, title) {
  const summary = String(value || "").replace(/\s+/g, " ").trim();
  if (!summary) return { valid: false, reason: "output was empty" };

  const words = summary.split(/\s+/).filter(Boolean);
  if (words.length < minWords || words.length > maxWords) {
    return { valid: false, reason: `it had ${words.length} words; expected ${minWords}-${maxWords}` };
  }

  if (/www\./i.test(summary)) return { valid: false, reason: "it contained a URL" };

  if (/[^\p{L}\p{N}\s,'’".-]/u.test(summary) || /[\p{Extended_Pictographic}]/u.test(summary)) {
    return { valid: false, reason: "it contained punctuation outside the allowed comma, apostrophe, quotation mark, hyphen, and period set" };
  }

  if (/\b(?:captured|documented|showcasing|featuring|highlighting)\s+(?:for|the|a|an)\b/i.test(summary)) {
    return { valid: false, reason: "it used a repetitive promotional construction" };
  }

  if (isTooSimilarToTitle(summary, cleanString(title))) {
    return { valid: false, reason: "it repeated too much of the gallery title" };
  }

  return { valid: true, reason: "" };
}

function isTooSimilarToTitle(summary, title) {
  if (!title) return false;

  const titleWords = tokenize(title);
  const summaryWords = tokenize(summary);
  const titleSet = new Set(titleWords);
  const meaningfulSummaryWords = summaryWords.filter((word) => word.length > 2 && !stopWords.has(word));
  const novelWords = meaningfulSummaryWords.filter((word) => !titleSet.has(word));

  if (meaningfulSummaryWords.length > 0 && novelWords.length < 2) return true;

  for (let index = 0; index <= summaryWords.length - 3; index += 1) {
    const phrase = summaryWords.slice(index, index + 3).join(" ");
    if (phrase && titleWords.join(" ").includes(phrase)) return true;
  }

  return false;
}

function tokenize(value) {
  return normalizeForComparison(value).split(/\s+/).filter(Boolean);
}
