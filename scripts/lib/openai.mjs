import { readFile } from "node:fs/promises";
import path from "node:path";

export async function loadOpenAIConfig(root) {
  await loadEnv(path.join(root, ".env"));
  return {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || "gpt-6.1-terra",
    reasoningEffort: process.env.OPENAI_REASONING_EFFORT || "low"
  };
}

async function loadEnv(envPath) {
  let raw = "";
  try {
    raw = await readFile(envPath, "utf8");
  } catch {
    return;
  }

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex === -1) continue;

    const key = trimmed.slice(0, equalsIndex).trim();
    let value = trimmed.slice(equalsIndex + 1).trim();
    if (!key || process.env[key] !== undefined) continue;

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

/** Calls the Responses API and returns the reply text, or "" after warning with `label` when the request fails. */
export async function requestOpenAIText({ apiKey, model, reasoningEffort }, { system, prompt, maxOutputTokens, label }) {
  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        input: [
          { role: "system", content: [{ type: "input_text", text: system }] },
          { role: "user", content: [{ type: "input_text", text: prompt }] }
        ],
        reasoning: { effort: reasoningEffort },
        text: { verbosity: "low" },
        max_output_tokens: maxOutputTokens
      })
    });
  } catch (error) {
    console.warn(`${label} skipped using ${model}: ${error.message}`);
    return "";
  }

  if (!response.ok) {
    console.warn(`${label} failed using ${model}: ${response.status} ${summarizeApiError(await response.text())}`);
    return "";
  }

  const json = await response.json();
  if (json.status && json.status !== "completed") {
    const reason = json.incomplete_details?.reason;
    console.warn(`${label} warning: OpenAI status was ${json.status}${reason ? ` (${reason})` : ""}.`);
  }
  return responseText(json);
}

function summarizeApiError(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed.error?.message || text;
  } catch {
    return String(text).replace(/\s+/g, " ").slice(0, 240);
  }
}

function responseText(json) {
  const chunks = [];
  if (typeof json.output_text === "string" && json.output_text.trim()) {
    chunks.push(json.output_text);
  } else {
    for (const item of json.output || []) {
      for (const content of item.content || []) {
        if (content.type === "output_text" && content.text) chunks.push(content.text);
        else if (typeof content.text === "string") chunks.push(content.text);
      }
    }
  }
  return chunks.join(" ").replace(/\s+/g, " ").trim();
}

export function cleanString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

export function displayLogTitle(data, file = "untitled") {
  return cleanString(data.title) || cleanString(data.generatedTitle) || file;
}

export function isExplicitlyDisabled(value) {
  return value === false || value === "false";
}

export function normalizeForComparison(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
