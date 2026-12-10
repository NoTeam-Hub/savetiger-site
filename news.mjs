import { readFile } from "node:fs/promises";
import { isTigerNews } from "./tools/news-filter.mjs";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export async function loadNews(root) {
  let d = { items: [] };
  try { d = JSON.parse(await readFile(`${root}/data/news.json`, "utf8")); } catch {}
  const items = (d.items || []).filter((i) => i.title && i.url && i.date && isTigerNews(i)).slice(0, 6);
  const cards = items.map((i) => `<li><a class="news-card" href="${esc(i.url)}" target="_blank" rel="noopener nofollow"><span class="news-src">${esc(i.source)}</span><span class="news-title">${esc(i.title)}</span><time class="news-date" datetime="${esc(i.date.slice(0, 10))}">${fmt(i.date)}</time></a></li>`).join("");
  const search = "https://news.google.com/search?q=tiger%20India&hl=en-IN&gl=IN&ceid=IN%3Aen";
  const fallback = `<li><a class="news-card" href="${search}" target="_blank" rel="noopener nofollow"><span class="news-src">Google News</span><span class="news-title">Latest tiger news from India</span><span class="news-date">Opens Google News in a new tab</span></a></li>`;
  const note = items.length
    ? `Headlines from news publishers, refreshed daily (last update ${d.updated ? fmt(d.updated) : "n/a"}). Links open the publisher's own site.`
    : "Fresh headlines could not be loaded at the last update. You can follow the latest tiger news on Google News.";
  return { hasNews: true, vars: { NEWS_CARDS: items.length ? cards : fallback, NEWS_NOTE: note } };
}
