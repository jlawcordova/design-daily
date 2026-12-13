#!/usr/bin/env bun
/**
 * Builds the GitHub Pages site for design-daily.
 *
 * 1. Finds every `YYYY-MM-DD-name/` folder at the repo root that has a
 *    package.json (no hardcoded list, so a merged day shows up on its own).
 * 2. Runs `bun install` + `bun run build` in each and copies its `dist/`
 *    to `<out>/<folder>/`, plus its `preview.png` for the index.
 * 3. Reads title, description and concepts from the entry's README and the
 *    top-level README table, and writes a searchable `<out>/index.html`.
 *
 * Usage: bun site/build.ts [outDir=_site] [--no-build]
 *   --no-build  skip the per-entry builds; writes only the index and previews
 *
 * Every build must use relative asset paths (`bun build` does by default) and
 * links between an entry's pages must be relative (`./other`, not `/other`),
 * because each entry is served from a subfolder.
 */
import { $ } from "bun";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const args = process.argv.slice(2);
const OUT = resolve(ROOT, args.find((a) => !a.startsWith("--")) ?? "_site");
const BUILD = !args.includes("--no-build");
const REPO_URL = "https://github.com/jlawcordova/design-daily";
const ENTRY_DIR = /^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)$/;

type Page = { file: string; title: string };
type Entry = {
  folder: string;
  date: string;
  number: number;
  title: string;
  description: string;
  concepts: string[];
  pages: Page[];
  hasPreview: boolean;
};

const read = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Markdown inline → plain text. */
function plain(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/(\*\*|__|\*|_|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function titleFromSlug(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "Voxel Island · design-daily 2026-12-09" → "Voxel Island" */
function pageTitle(html: string, fallback: string) {
  const t = html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
  return t ? t.split(" · ")[0]!.trim() : fallback;
}

/** First prose paragraph of a README, skipping the Observe section, images, tables, code and reference notes. */
function readmeDescription(md: string): string {
  const lines = md.split("\n");
  let section = "";
  let inCode = false;
  let para: string[] = [];
  const candidates: string[] = [];
  const flush = () => {
    if (para.length) candidates.push(para.join(" "));
    para = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      inCode = !inCode;
      flush();
      continue;
    }
    if (inCode) continue;
    if (/^#{1,6}\s/.test(line)) {
      flush();
      section = line.replace(/^#+\s*/, "").toLowerCase();
      continue;
    }
    if (!line) {
      flush();
      continue;
    }
    if (section === "observe") continue;
    if (/^(!\[|\||<|>|[-*+] |\d+\. |\*\*Reference)/.test(line) && !para.length) continue;
    para.push(line);
    if (candidates.length) break;
  }
  flush();
  const text = plain(candidates[0] ?? "");
  if (text.length <= 240) return text;
  // Cut at the last sentence end that fits, else at a word boundary.
  const cut = text.slice(0, 240);
  const dot = cut.lastIndexOf(". ");
  return dot > 80 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, "") + "…";
}

/** Split "a, b (c, d), e" on top-level commas and semicolons. */
function splitConcepts(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === ";") && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => plain(c)).filter(Boolean);
}

/** Concepts column of the top-level README's entries table, keyed by folder. */
function readmeConcepts(): Map<string, { title: string; concepts: string[] }> {
  const map = new Map<string, { title: string; concepts: string[] }>();
  for (const line of read(join(ROOT, "README.md")).split("\n")) {
    const m = line.match(/^\|\s*[\d-]+\s*\|\s*\[([^\]]+)\]\(\.\/([^)/]+)\/?\)\s*\|(.*)\|\s*$/);
    if (m) map.set(m[2]!, { title: m[1]!.trim(), concepts: splitConcepts(m[3]!) });
  }
  return map;
}

async function buildEntry(folder: string): Promise<boolean> {
  const dir = join(ROOT, folder);
  console.log(`\n▸ ${folder}`);
  try {
    const frozen = existsSync(join(dir, "bun.lock")) ? ["--frozen-lockfile"] : [];
    await $`bun install ${frozen}`.cwd(dir);
    rmSync(join(dir, "dist"), { recursive: true, force: true });
    await $`bun run build`.cwd(dir);
    if (!existsSync(join(dir, "dist", "index.html"))) throw new Error("build did not write dist/index.html");
    cpSync(join(dir, "dist"), join(OUT, folder), { recursive: true });
    return true;
  } catch (err) {
    // One broken day shouldn't take the whole site down: flag it and move on.
    console.log(`::warning title=${folder} skipped::${String(err).split("\n")[0]}`);
    return false;
  }
}

const tableInfo = readmeConcepts();
const folders = readdirSync(ROOT)
  .filter((f) => ENTRY_DIR.test(f) && statSync(join(ROOT, f)).isDirectory() && existsSync(join(ROOT, f, "package.json")))
  .sort();

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const entries: Entry[] = [];
for (const folder of folders) {
  if (BUILD && !(await buildEntry(folder))) continue;
  const dir = join(ROOT, folder);
  const [, date, slug] = folder.match(ENTRY_DIR)!;
  const readme = read(join(dir, "README.md"));
  const h1 = readme.match(/^#\s+(.+)$/m)?.[1] ?? "";
  const info = tableInfo.get(folder);
  const title = info?.title ?? (h1.split(" · ").pop()?.trim() || titleFromSlug(slug!));

  const pages = readdirSync(dir)
    .filter((f) => f.endsWith(".html") && f !== "index.html")
    .sort()
    .map((f) => ({ file: f.replace(/\.html$/, ""), title: pageTitle(read(join(dir, f)), titleFromSlug(f.replace(/\.html$/, ""))) }));

  const hasPreview = existsSync(join(dir, "preview.png"));
  mkdirSync(join(OUT, folder), { recursive: true });
  if (hasPreview) cpSync(join(dir, "preview.png"), join(OUT, folder, "preview.png"));

  entries.push({
    folder,
    date: date!,
    number: 0,
    title,
    description: readmeDescription(readme),
    concepts: info?.concepts ?? [],
    pages,
    hasPreview,
  });
}
entries.forEach((e, i) => (e.number = i + 1));
entries.reverse(); // newest first

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function card(e: Entry): string {
  const nice = fmtDate(e.date);
  const search = [e.title, e.date, nice, e.description, ...e.concepts, ...e.pages.map((p) => p.title), `no. ${e.number}`]
    .join(" ")
    .toLowerCase();
  const thumb = e.hasPreview
    ? `<img src="./${e.folder}/preview.png" alt="" loading="lazy" decoding="async">`
    : `<span class="noimg">${esc(e.title)}</span>`;
  const tags = e.concepts.map((c) => `<li><button type="button" class="tag" data-tag="${esc(c)}">${esc(c)}</button></li>`).join("");
  const pages = e.pages
    .map((p) => `<a href="./${e.folder}/${esc(p.file)}">${esc(p.title)} →</a>`)
    .join("");
  return `
    <article class="card" data-search="${esc(search)}">
      <a class="thumb" href="./${e.folder}/" tabindex="-1" aria-hidden="true">${thumb}</a>
      <div class="body">
        <p class="meta"><span class="no">No. ${String(e.number).padStart(2, "0")}</span><time datetime="${e.date}">${nice}</time></p>
        <h2><a href="./${e.folder}/">${esc(e.title)}</a></h2>
        ${e.description ? `<p class="desc">${esc(e.description)}</p>` : ""}
        ${tags ? `<ul class="tags" aria-label="Concepts">${tags}</ul>` : ""}
        <p class="links">${pages}<a class="notes" href="${REPO_URL}/tree/main/${e.folder}#readme">Notes &amp; code ↗</a></p>
      </div>
    </article>`;
}

const first = entries.at(-1)?.date;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Design Daily</title>
<meta name="description" content="A daily practice log for creative coding on the web: shaders, WebGL / Three.js, 3D and CSS.">
<meta name="color-scheme" content="light dark">
${entries[0]?.hasPreview ? `<meta property="og:image" content="./${entries[0].folder}/preview.png">` : ""}
<style>
  :root {
    --paper: #f3efe6; --card: #fbf9f4; --ink: #1b1a17; --muted: #6d675c; --line: #dcd5c6;
    --accent: #d9482b; --tag: #ebe5d7; --shadow: 0 1px 0 rgba(27,26,23,.04), 0 8px 24px -12px rgba(27,26,23,.18);
    --mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
    --sans: ui-sans-serif, -apple-system, "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif;
    --serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  }
  @media (prefers-color-scheme: dark) {
    :root { --paper: #15140f; --card: #1d1c17; --ink: #efeadf; --muted: #9c9584; --line: #34322a;
      --accent: #ff7a57; --tag: #29271f; --shadow: 0 1px 0 rgba(0,0,0,.3), 0 10px 30px -14px rgba(0,0,0,.7); }
  }
  * { box-sizing: border-box; }
  html { background: var(--paper); color: var(--ink); font: 16px/1.5 var(--sans); -webkit-font-smoothing: antialiased; }
  body { margin: 0; }
  a { color: inherit; }
  .wrap { max-width: 1240px; margin: 0 auto; padding: 0 clamp(16px, 4vw, 40px); }

  header { padding: clamp(40px, 8vw, 88px) 0 28px; border-bottom: 1px solid var(--line); }
  .kicker { font: 500 12px/1 var(--mono); letter-spacing: .14em; text-transform: uppercase; color: var(--accent); margin: 0 0 18px; }
  h1 { font: 400 clamp(44px, 8vw, 96px)/.92 var(--serif); letter-spacing: -.02em; margin: 0; }
  h1 em { color: var(--accent); }
  .lede { max-width: 46ch; color: var(--muted); font-size: 17px; margin: 18px 0 0; }

  .bar { position: sticky; top: 0; z-index: 2; background: color-mix(in srgb, var(--paper) 88%, transparent);
    backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }
  .bar .wrap { display: flex; gap: 16px; align-items: center; padding-top: 12px; padding-bottom: 12px; }
  .search { position: relative; flex: 1; max-width: 520px; }
  .search input { width: 100%; font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line);
    border-radius: 999px; padding: 10px 44px 10px 40px; outline: none; transition: border-color .15s, box-shadow .15s; }
  .search input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
  .search svg { position: absolute; left: 14px; top: 50%; translate: 0 -50%; width: 16px; height: 16px; color: var(--muted); pointer-events: none; }
  .search kbd { position: absolute; right: 12px; top: 50%; translate: 0 -50%; font: 12px/1 var(--mono); color: var(--muted);
    border: 1px solid var(--line); border-radius: 5px; padding: 3px 6px; pointer-events: none; }
  .search input:not(:placeholder-shown) ~ kbd { display: none; }
  @media (hover: none) { .search kbd { display: none; } .search input { padding-right: 16px; } }
  .count { font: 13px/1 var(--mono); color: var(--muted); white-space: nowrap; margin-left: auto; }

  main { padding: 32px 0 72px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 28px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; box-shadow: var(--shadow);
    display: flex; flex-direction: column; transition: transform .2s ease, box-shadow .2s ease; }
  .card:hover { transform: translateY(-2px); }
  .card[hidden] { display: none; }
  .thumb { display: block; aspect-ratio: 16 / 10; background: var(--tag); overflow: hidden; border-bottom: 1px solid var(--line); }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .5s ease; }
  .card:hover .thumb img { transform: scale(1.03); }
  .noimg { display: grid; place-items: center; height: 100%; font: 28px var(--serif); color: var(--muted); }
  .body { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 10px; flex: 1; }
  .meta { display: flex; gap: 12px; margin: 0; font: 12px/1 var(--mono); color: var(--muted); letter-spacing: .04em; }
  .no { color: var(--accent); }
  h2 { font: 400 28px/1.1 var(--serif); margin: 0; letter-spacing: -.01em; }
  h2 a { text-decoration: none; }
  h2 a:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
  .desc { margin: 0; color: var(--muted); font-size: 15px; }
  .tags { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 0; padding: 0; }
  .tag { font: 12px/1.2 var(--sans); color: var(--ink); background: var(--tag); border: 0; border-radius: 999px; padding: 5px 10px; cursor: pointer; text-align: left; }
  .tag:hover, .tag:focus-visible { background: var(--accent); color: #fff; outline: none; }
  .links { margin: auto 0 0; padding-top: 6px; display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 14px; }
  .links a { text-decoration: none; font-weight: 500; }
  .links a:hover { color: var(--accent); }
  .links .notes { color: var(--muted); margin-left: auto; }

  .empty { text-align: center; color: var(--muted); padding: 64px 0; }
  .empty button { font: inherit; color: var(--accent); background: none; border: 0; text-decoration: underline; cursor: pointer; }
  footer { border-top: 1px solid var(--line); padding: 24px 0 40px; font-size: 14px; color: var(--muted); }
  footer a { color: var(--ink); }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <p class="kicker">A daily practice log${first ? ` · since ${fmtDate(first).replace(/^\w+, /, "")}` : ""}</p>
    <h1>Design <em>Daily</em></h1>
    <p class="lede">Creative coding on the web: shaders, WebGL and Three.js, 3D and CSS. One small piece a day, each with notes on how the look is made.</p>
  </div>
</header>
<div class="bar">
  <div class="wrap">
    <label class="search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="q" type="search" placeholder="Search titles, techniques, dates…" autocomplete="off" spellcheck="false" aria-label="Search entries">
      <kbd>/</kbd>
    </label>
    <span class="count" id="count" aria-live="polite">${entries.length} ${entries.length === 1 ? "entry" : "entries"}</span>
  </div>
</div>
<main class="wrap">
  <div class="grid" id="grid">${entries.map(card).join("")}
  </div>
  <p class="empty" id="empty" hidden>Nothing matches “<span id="term"></span>”. <button type="button" id="clear">Clear search</button></p>
</main>
<footer>
  <div class="wrap">Source, notes and how each look is made on <a href="${REPO_URL}">GitHub</a>.</div>
</footer>
<script>
  const q = document.getElementById("q");
  const cards = [...document.querySelectorAll(".card")];
  const count = document.getElementById("count");
  const empty = document.getElementById("empty");
  const total = cards.length;
  const unit = (n) => n === 1 ? "entry" : "entries";

  function apply() {
    const terms = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) {
      const hit = terms.every((t) => c.dataset.search.includes(t));
      c.hidden = !hit;
      if (hit) shown++;
    }
    count.textContent = terms.length ? shown + " of " + total + " " + unit(total) : total + " " + unit(total);
    empty.hidden = shown > 0;
    document.getElementById("term").textContent = q.value.trim();
    const url = new URL(location.href);
    if (q.value.trim()) url.searchParams.set("q", q.value.trim()); else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }

  q.value = new URLSearchParams(location.search).get("q") || "";
  q.addEventListener("input", apply);
  q.addEventListener("keydown", (e) => { if (e.key === "Escape") { q.value = ""; apply(); q.blur(); } });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== q) { e.preventDefault(); q.focus(); q.select(); }
  });
  document.getElementById("grid").addEventListener("click", (e) => {
    const tag = e.target.closest(".tag");
    if (!tag) return;
    q.value = tag.dataset.tag;
    apply();
    window.scrollTo({ top: document.querySelector(".bar").offsetTop, behavior: "smooth" });
  });
  document.getElementById("clear").addEventListener("click", () => { q.value = ""; apply(); q.focus(); });
  if (q.value) apply();
</script>
</body>
</html>
`;

writeFileSync(join(OUT, "index.html"), html);
console.log(`\n✓ ${entries.length} of ${folders.length} entries → ${OUT}`);
