import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { aiWordLimits, isLive } from "../src/lib/content-values.mjs";
import { sanitizeCardSummary, validateCardSummary } from "./lib/card-summary.mjs";
import { cleanString, displayLogTitle, isExplicitlyDisabled, loadOpenAIConfig, requestOpenAIText } from "./lib/openai.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = await loadOpenAIConfig(root);
const { apiKey, model, reasoningEffort } = config;
const regenerate = process.argv.includes("--regenerate");
const photographyDir = path.join(root, "src", "content", "photography");
const { min: minWords, max: maxWords } = aiWordLimits.cardSummary;

if (!apiKey) {
  console.log("AI card-summary generation skipped: OPENAI_API_KEY is not set.");
  process.exit(0);
}

console.log(`AI card-summary generation using model: ${model}; reasoning effort: ${reasoningEffort}.`);

let updated = 0;

const files = (await readdir(photographyDir))
  .filter((file) => file.endsWith(".md") || file.endsWith(".mdx"))
  .sort();

for (const file of files) {
  const filePath = path.join(photographyDir, file);
  const raw = await readFile(filePath, "utf8");
  const parsed = matter(raw);
  const data = parsed.data || {};

  if (isExplicitlyDisabled(data.autoSummary) || !isLive(data.publishStatus)) continue;
  if (!regenerate && cleanString(data.cardSummary)) continue;

  const cardSummary = await generateCardSummary(data, file);
  if (!cardSummary) continue;

  const nextData = { ...data, cardSummary };
  const nextFile = matter.stringify(parsed.content.trim(), nextData);

  if (nextFile === raw) continue;

  await writeFile(filePath, nextFile);
  updated += 1;
  console.log(`Generated photography card summary: ${file}`);
}

console.log(`AI card-summary generation complete. Updated ${updated} file${updated === 1 ? "" : "s"}.`);

async function generateCardSummary(data, file) {
  const prompt = buildPrompt(data);
  let attemptPrompt = prompt;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const rawSummary = await requestOpenAIText(config, {
      system: "Write only the requested compact gallery context line. Do not explain.",
      prompt: attemptPrompt,
      maxOutputTokens: 80,
      label: `AI card summary generation for "${displayLogTitle(data)}"`
    });
    const summary = sanitizeCardSummary(rawSummary);
    const validation = validateCardSummary(summary, cleanString(data.title) || cleanString(data.generatedTitle));

    if (validation.valid) return summary;

    console.warn(
      `AI card summary retrying for "${displayLogTitle(data, file)}" `
      + `(attempt ${attempt}/3): ${validation.reason}.`
    );
    console.warn(`Output: ${rawSummary || "[empty]"}`);

    attemptPrompt = `${prompt}\n\nThe previous output failed because ${validation.reason}. Rewrite it and obey every limit. Return only the revised context line.`;
  }

  console.warn(`AI card summary generation gave up for "${displayLogTitle(data, file)}" after 3 attempts.`);
  return "";
}

function buildPrompt(data) {
  const contextLines = [
    `Title: ${cleanString(data.title) || cleanString(data.generatedTitle) || "Untitled"}`,
    data.photographyType ? `Photography type: ${data.photographyType}` : "",
    data.client ? `Client: ${data.client}` : "",
    data.guidedContext ? `guidedContext, primary source of facts: ${data.guidedContext}` : "",
    data.summary ? `Existing full description, secondary context only: ${data.summary}` : ""
  ].filter(Boolean);

  return [
    "Write a very short context line for a photography portfolio card.",
    "This is not a full description, sales paragraph, or emotional story.",
    "Return one compact phrase or fragment; a complete sentence is not required.",
    `Aim for ${minWords} to 12 words; never exceed ${maxWords} words.`,
    "Add one specific detail that the title does not already communicate: an activity, object, audience, setting, format, or purpose.",
    "Use guidedContext as the primary source of facts and never invent details.",
    "If you use an activity, specify what happened: say what was performed, discussed, explored, or celebrated.",
    "Use a neutral, caption-like perspective from the portfolio, not the voice of an attendee.",
    "Prefer simple, concise words found in natural writing and speech.",
    "Relevant industry terms are welcome when they add clarity, but minimize inflated vocabulary and corporate filler.",
    "Do not repeat the title or simply paraphrase it.",
    "Do not force the client name or programme theme when the title already makes it clear.",
    "Avoid generic or repetitive constructions such as captured for, documented for, featuring, showcasing, or highlighting.",
    "Use only commas, apostrophes, double quotation marks, and periods as punctuation. Do not use semicolons, dashes, hyphens, colons, parentheses, slashes, ampersands, exclamation marks, question marks, or any other punctuation.",
    "No first person, hype, emojis, hashtags, markdown, or explanation.",
    "Style examples only; do not copy their facts:",
    "Senior Visa executives networking during a private wildlife discovery trip",
    "Credible industry voices and a well-attended room",
    "Young pianists performing solos and duets on a grand piano",
    "",
    ...contextLines
  ].join("\n");
}
