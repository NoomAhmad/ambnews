// Fetches Somali-language news AND videos from RSS/Atom feeds.
// Writes data/news.js (+ .json) and data/videos.js (+ .json).
// Zero dependencies — needs Node 18+ (built-in fetch).
//   node scripts/fetch-news.mjs [config.json]     fetch enabled feeds and write data/news.js
//   node scripts/fetch-news.mjs --check           test ALL feeds (also disabled), write nothing
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const configPath = args.find((a) => !a.startsWith("--")) || resolve(root, "news.config.json");
const config = JSON.parse(await readFile(configPath, "utf8"));

const decode = (s) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
   .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
   .replace(/&apos;|&#39;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
   .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&");
const stripTags = (s) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? stripTags(decode(m[1])) : "";
};
const clip = (s, max) => {
  if (s.length <= max) return s;
  return s.slice(0, max).replace(/\s+\S*$/, "").replace(/[.,;:!?\-–]+$/, "") + "…";
};
const cleanUrl = (u) => u.replace(/[?#].*$/, "");           // drop tracking params
const excluded = (url) => (config.excludeUrlPatterns || []).some((p) => url.includes(p));

// keyword -> category (Somali + English keywords live in news.config.json)
function classify(text) {
  const hay = text.toLowerCase();
  let best = "news", bestScore = 0;
  for (const [key, words] of Object.entries(config.classify || {})) {
    const score = words.reduce((n, w) => n + (hay.includes(w.toLowerCase()) ? 1 : 0), 0);
    if (score > bestScore) { best = key; bestScore = score; }
  }
  return best;
}

async function readFeed(feed) {
  const res = await fetch(feed.url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; news-template/1.0)", Accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const blocks = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map((m) => m[0]);
  return blocks.map((it) => {
    const date = new Date(tag(it, "pubDate") || tag(it, "dc:date"));
    const title = tag(it, "title");
    const summary = clip(tag(it, "description") || tag(it, "content:encoded"), config.summaryMaxChars || 220);
    const key = feed.key && feed.key !== "auto" ? feed.key : classify(`${title} ${summary}`);
    return {
      key, label: (config.labels || {})[key] || key, place: feed.source,
      title, summary,
      url: cleanUrl(tag(it, "link") || tag(it, "guid")),
      published: isNaN(date) ? new Date().toISOString() : date.toISOString(),
      source: feed.source, lang: "so",
    };
  }).filter((x) => x.title && x.url && !excluded(x.url));
}


/* ------------------------------ videos ------------------------------ */
const attr = (xml, tagName, name) => {
  const m = xml.match(new RegExp(`<${tagName}\\b[^>]*\\s${name}="([^"]+)"`, "i"));
  return m ? decode(m[1]) : "";
};
async function readVideoFeed(feed) {
  const res = await fetch(feed.url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; news-template/1.0)", Accept: "application/atom+xml, application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const vconf = config.videos || {};
  const blocks = [...xml.matchAll(/<(entry|item)[\s>][\s\S]*?<\/\1>/gi)].map((m) => m[0]);
  return blocks.map((b) => {
    const videoId = tag(b, "yt:videoId");
    const link = attr(b, "link", "href") ? (b.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1] || attr(b, "link", "href")) : tag(b, "link");
    const url = cleanUrl(decode(link || ""));
    const date = new Date(tag(b, "published") || tag(b, "pubDate") || tag(b, "updated"));
    const thumb = attr(b, "media:thumbnail", "url") || (/image/.test(attr(b, "enclosure", "type")) ? attr(b, "enclosure", "url") : "");
    return {
      id: videoId || url, videoId: videoId || "",
      title: tag(b, "title"),
      description: clip(tag(b, "media:description") || tag(b, "description"), 200),
      url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : url,
      thumbnail: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : thumb,
      published: isNaN(date) ? new Date().toISOString() : date.toISOString(),
      source: feed.source,
      short: url.includes("/shorts/"),
    };
  }).filter((v) => v.title && v.url && !(vconf.excludeShorts && v.short)).map(({ short, ...v }) => v);
}

const vfeeds = ((config.videos && config.videos.feeds) || []).filter((f) => checkOnly || f.enabled);
const vall = [];
for (const feed of vfeeds) {
  try {
    const items = (await readVideoFeed(feed)).sort((a, b) => b.published.localeCompare(a.published)).slice(0, feed.limit || 8);
    console.log(`🎬 ${feed.source.padEnd(20)} ${String(items.length).padStart(3)} videos${feed.enabled ? "" : "  (disabled)"}`);
    if (feed.enabled) vall.push(...items);
  } catch (e) {
    console.warn(`✖ ${feed.source.padEnd(22)} ${e.message}${feed.enabled ? "" : "  (disabled)"}`);
  }
}

const feeds = config.feeds.filter((f) => checkOnly || f.enabled);
const all = [];
for (const feed of feeds) {
  try {
    const items = (await readFeed(feed)).sort((a, b) => b.published.localeCompare(a.published)).slice(0, feed.limit || 30);
    console.log(`✔ ${feed.source.padEnd(22)} ${String(items.length).padStart(3)} items${feed.enabled ? "" : "  (disabled)"}`);
    if (feed.enabled) all.push(...items);
  } catch (e) {
    console.warn(`✖ ${feed.source.padEnd(22)} ${e.message}${feed.enabled ? "" : "  (disabled)"}`);
  }
}
if (checkOnly) process.exit(0);

// ---- write videos (newest first, de-duplicated)
{
  const seenV = new Set();
  const vitems = vall.sort((a, b) => b.published.localeCompare(a.published))
    .filter((v) => !seenV.has(v.id) && seenV.add(v.id))
    .slice(0, (config.videos && config.videos.maxItems) || 12);
  if (vitems.length) {
    const vp = { generatedAt: new Date().toISOString(), items: vitems };
    await mkdir(resolve(root, "data"), { recursive: true });
    await writeFile(resolve(root, "data", "videos.json"), JSON.stringify(vp, null, 2) + "\n");
    await writeFile(resolve(root, "data", "videos.js"), "/* generated by scripts/fetch-news.mjs — do not edit */\nwindow.__VIDEOS__ = " + JSON.stringify(vp, null, 2) + ";\n");
    console.log(`Wrote ${vitems.length} videos to data/videos.js`);
  } else console.warn("No videos fetched — data/videos.js left unchanged.");
}

// de-duplicate, newest first
const seen = new Set();
const pool = all.sort((a, b) => b.published.localeCompare(a.published)).filter((x) => !seen.has(x.url) && seen.add(x.url));

// hero = newest story; then round-robin across categories so every tab has content
const max = config.maxItems || 18;
const out = pool.length ? [pool[0]] : [];
const byKey = {};
for (const it of pool.slice(1)) (byKey[it.key] ||= []).push(it);
const order = Object.keys(config.labels || {});
for (let round = 0; out.length < max; round++) {
  let added = false;
  for (const k of order) {
    const it = (byKey[k] || [])[round];
    if (it) { out.push(it); added = true; if (out.length >= max) break; }
  }
  if (!added) break;
}

if (!out.length) {
  console.error("No items fetched from any enabled feed — keeping the previous data/news.js.");
  process.exit(1);
}

const payload = { generatedAt: new Date().toISOString(), language: "so", source: [...new Set(out.map((x) => x.source))].join(", "), items: out };
const dataDir = resolve(root, "data");
await mkdir(dataDir, { recursive: true });
await writeFile(resolve(dataDir, "news.json"), JSON.stringify(payload, null, 2) + "\n");
await writeFile(resolve(dataDir, "news.js"), "/* generated by scripts/fetch-news.mjs — do not edit */\nwindow.__NEWS__ = " + JSON.stringify(payload, null, 2) + ";\n");
console.log(`Wrote ${out.length} items to data/news.js`);
