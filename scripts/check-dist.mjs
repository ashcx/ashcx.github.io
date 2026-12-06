// Checks the built site in dist/ for drift that validation cannot see.
// Usage: node scripts/check-dist.mjs [dist-dir]
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { allNavItems, sections } from "../src/lib/site.ts";

const distDir = path.resolve(process.argv[2] ?? fileURLToPath(new URL("../dist/", import.meta.url)));
const files = (await readdir(distDir, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(distDir, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
const fileSet = new Set(files);
const problems = [];
const fail = (where, message) => problems.push(`${where}: ${message}`);

const pageRoute = (file) => "/" + file.replace(/(^|\/)index\.html$/, "$1");
const pages = files.filter((file) => file.endsWith(".html"));

function attributes(tag) {
  const found = {};
  for (const [, name, double, single, bare] of tag.matchAll(/([a-z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gi)) {
    found[name.toLowerCase()] ??= double ?? single ?? bare ?? "";
  }
  return found;
}

function resolves(url, pageFile) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return true;
  const pathname = decodeURI(url.split(/[?#]/)[0]);
  if (!pathname) return true;
  const target = pathname.startsWith("/")
    ? pathname.slice(1)
    : path.posix.join(path.posix.dirname(pageFile), pathname);
  if (target === "" || target.endsWith("/")) return fileSet.has(`${target}index.html`);
  return fileSet.has(target) || fileSet.has(`${target}/index.html`);
}

const urlAttributes = ["href", "src", "poster", "data-src"];
const srcsetAttributes = ["srcset", "data-srcset"];
const pageRoutes = new Set();
const noindex = new Set();

for (const file of pages) {
  const html = await readFile(path.join(distDir, file), "utf8");
  const route = pageRoute(file);
  pageRoutes.add(route);
  const tags = [...html.matchAll(/<(\w+)\b[^>]*>/g)].map((match) => ({ name: match[1].toLowerCase(), attrs: attributes(match[0]) }));

  const h1Count = tags.filter((tag) => tag.name === "h1").length;
  if (h1Count !== 1) fail(route, `expected exactly one <h1>, found ${h1Count}`);
  if (!/<title>[^<]+<\/title>/.test(html)) fail(route, "missing <title>");
  if (!tags.some((tag) => tag.name === "meta" && tag.attrs.name === "description" && tag.attrs.content?.trim())) {
    fail(route, "missing meta description");
  }
  if (!tags.some((tag) => tag.name === "link" && tag.attrs.rel === "canonical" && tag.attrs.href)) {
    fail(route, "missing canonical link");
  }
  if (tags.some((tag) => tag.name === "meta" && tag.attrs.name === "robots" && /noindex/i.test(tag.attrs.content ?? ""))) {
    noindex.add(route);
  }

  for (const { name, attrs } of tags) {
    if (name === "img" && attrs.alt === undefined) fail(route, `<img> without alt: ${attrs.src ?? attrs["data-src"] ?? "(no src)"}`);
    for (const key of urlAttributes) {
      if (attrs[key] && !resolves(attrs[key], file)) fail(route, `${key}="${attrs[key]}" does not resolve to a file in dist`);
    }
    for (const key of srcsetAttributes) {
      for (const candidate of (attrs[key] ?? "").split(",")) {
        const url = candidate.trim().split(/\s+/)[0];
        if (url && !resolves(url, file)) fail(route, `${key} URL "${url}" does not resolve to a file in dist`);
      }
    }
  }
}

const sitemapRoutes = new Set();
if (fileSet.has("sitemap.xml")) {
  const sitemap = await readFile(path.join(distDir, "sitemap.xml"), "utf8");
  for (const [, loc] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const route = new URL(loc).pathname;
    sitemapRoutes.add(route);
    if (!pageRoutes.has(route)) fail("sitemap.xml", `${loc} is not a built page`);
  }
} else {
  fail("sitemap.xml", "missing");
}

const hiddenPrefixes = allNavItems.filter((item) => sections[item.id] === false).map((item) => item.href);
for (const route of pageRoutes) {
  const exempt = noindex.has(route) || hiddenPrefixes.some((prefix) => route.startsWith(prefix));
  if (!exempt && !sitemapRoutes.has(route)) fail(route, "built page is missing from sitemap.xml");
}

const secretPatterns = [/(?<![A-Za-z0-9])sk-(?:[a-z]+-)?[A-Za-z0-9_-]{20,}/, /OPENAI_API_KEY/];
for (const file of files.filter((name) => /\.(html|js|mjs|css|xml|txt|json|map|svg|webmanifest)$/.test(name))) {
  const text = await readFile(path.join(distDir, file), "utf8");
  for (const pattern of secretPatterns) {
    if (pattern.test(text)) fail(file, `matches secret pattern ${pattern}`);
  }
}

if (problems.length) {
  console.error(`Dist check failed (${problems.length}):`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log(`Dist check passed (${pages.length} pages, ${files.length} files).`);
