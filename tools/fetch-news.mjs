// Fetches recent tiger-in-India headlines from public Google News RSS searches
// and writes data/news.json. Headline, source name, date and link only.
// If anything fails, the existing data/news.json is left untouched.
import { writeFile, appendFile } from "node:fs/promises";
import { isTigerNews } from "./news-filter.mjs";

const OUT = new URL("../data/news.json", import.meta.url);
const QUERIES = [
  "tiger India when:14d",
  "tiger reserve India when:14d",
  "Project Tiger NTCA when:30d",
];
const MAX = 6;

const dec = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? dec(m[1]) : ""; };

async function one(q) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const r = await fetch(url, { headers: { "user-agent": "savethetiger-site-news/1.0" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`"${q}": HTTP ${r.status}`);
  const xml = await r.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const x = m[1];
    let title = tag(x, "title");
    let source = tag(x, "source");
    if (source && title.endsWith(" - " + source)) title = title.slice(0, -(source.length + 3));
    const d = new Date(tag(x, "pubDate"));
    return { title, source, url: tag(x, "link"), date: isNaN(d) ? null : d.toISOString() };
  });
}

const log = async (msg) => {
  console.log(msg);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Tiger news fetch\n${msg}\n`).catch(() => {});
};
try {
  const res = await Promise.allSettled(QUERIES.map(one));
  const errs = res.filter((r) => r.status === "rejected").map((r) => String(r.reason?.message || r.reason));
  const raw = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const all = raw.filter((i) => i.title && i.url && i.date && i.source && isTigerNews(i));
  const seen = new Set();
  const items = all.sort((a, b) => b.date.localeCompare(a.date)).filter((i) => {
    const k = i.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").slice(0, 60);
    if (seen.has(k)) return false; seen.add(k); return true;
  }).slice(0, MAX);
  await log(`fetched ${raw.length} headlines, ${all.length} passed the tiger filter, ${items.length} kept.${errs.length ? " Errors: " + errs.join("; ") : ""}`);
  if (!items.length) throw new Error("no items to save");
  await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), items }, null, 2) + "\n");
} catch (e) {
  await log(`news: keeping existing data/news.json (${e.message})`);
}
