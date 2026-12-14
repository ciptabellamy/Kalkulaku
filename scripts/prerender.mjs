// Dijalankan setelah `vite build`. Membuat satu berkas HTML statis per halaman kalkulator
// (title, deskripsi, canonical, Open Graph, JSON-LD, dan konten awal sendiri) dari dist/index.html.
// Isi halaman diambil dari src/data/pages.json, sumber yang sama dengan yang dipakai aplikasi.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(root, "dist");
const templatePath = join(distDir, "index.html");

if (!existsSync(templatePath)) {
  console.error("prerender: dist/index.html tidak ditemukan. Jalankan `vite build` lebih dulu.");
  process.exit(1);
}

const { siteUrl, pages } = JSON.parse(readFileSync(join(root, "src", "data", "pages.json"), "utf8"));
const template = readFileSync(templatePath, "utf8");

const esc = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fail = (message) => {
  console.error(`prerender: ${message}`);
  process.exit(1);
};

// Ganti tepat satu kemunculan pola. Pola wajib yang tidak ditemukan menghentikan proses.
const replaceOnce = (html, pattern, replacement, label, required = true) => {
  if (!pattern.test(html)) {
    if (required) fail(`pola "${label}" tidak ditemukan di dist/index.html`);
    console.warn(`prerender: pola "${label}" tidak ditemukan (dilewati)`);
    return html;
  }
  return html.replace(pattern, () => replacement);
};

const metaPattern = (attr, key) => new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`);
const metaTag = (attr, key, value) => `<meta ${attr}="${key}" content="${esc(value)}" />`;

const ldPattern = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/;
const ldMatch = template.match(ldPattern);
if (!ldMatch) fail('blok JSON-LD tidak ditemukan di dist/index.html');
const baseLd = JSON.parse(ldMatch[1]);

const fallbackHtml = (page) => {
  const sections = page.sections
    .map(
      (s) =>
        `<h2>${esc(s.heading)}</h2>\n${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n")}`,
    )
    .join("\n");
  const links = pages
    .filter((p) => p.id !== page.id)
    .map((p) => `<li><a href="${p.path}">${esc(p.navLabel)}</a></li>`)
    .join("\n");
  const guides = (page.guides || [])
    .map((g) => `<li><a href="${g.href}">${esc(g.title)}</a></li>`)
    .join("\n");
  const guidesHtml = guides ? `<nav aria-label="Panduan terkait">
        <h2>Panduan terkait</h2>
        <ul>
${guides}
        </ul>
      </nav>
      ` : "";
  return `<div id="root">
    <main>
      <h1>${esc(page.h1)}</h1>
      <p>${esc(page.intro)}</p>
      ${sections}
      ${guidesHtml}<nav aria-label="Kalkulator lainnya">
        <h2>Kalkulator lainnya</h2>
        <ul>
${links}
        </ul>
      </nav>
      <p><a href="/tentang.html">Tentang Kalkulaku</a> · <a href="/privasi.html">Kebijakan Privasi</a></p>
    </main>
    <noscript>Aktifkan JavaScript untuk menggunakan kalkulator Kalkulaku.</noscript>
  </div>`;
};

const ldFor = (page) => {
  const ld = JSON.parse(JSON.stringify(baseLd));
  const app = ld["@graph"].find((node) => node["@type"] === "WebApplication");
  if (app) {
    const url = siteUrl + page.path;
    app["@id"] = `${url}#app`;
    app.name = `${page.h1} | Kalkulaku`;
    app.url = url;
    app.description = page.description;
  }
  // "<" ditulis sebagai \u003c agar teks tidak bisa menutup tag script
  return JSON.stringify(ld, null, 2).replace(/</g, "\\u003c");
};

const render = (page) => {
  const url = siteUrl + page.path;
  let html = template;
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`, "title");
  html = replaceOnce(html, metaPattern("name", "description"), metaTag("name", "description", page.description), "meta description");
  html = replaceOnce(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`, "canonical");
  html = replaceOnce(html, metaPattern("property", "og:title"), metaTag("property", "og:title", page.title), "og:title", false);
  html = replaceOnce(html, metaPattern("property", "og:description"), metaTag("property", "og:description", page.description), "og:description", false);
  html = replaceOnce(html, metaPattern("property", "og:url"), metaTag("property", "og:url", url), "og:url", false);
  html = replaceOnce(html, metaPattern("name", "twitter:title"), metaTag("name", "twitter:title", page.title), "twitter:title", false);
  html = replaceOnce(html, metaPattern("name", "twitter:description"), metaTag("name", "twitter:description", page.description), "twitter:description", false);
  html = replaceOnce(html, ldPattern, `<script type="application/ld+json">\n${ldFor(page)}\n  </script>`, "JSON-LD");
  html = replaceOnce(html, /<div id="root">[\s\S]*?<\/div>/, fallbackHtml(page), 'div id="root"');
  if ((html.match(/id="root"/g) || []).length !== 1) fail(`id="root" ganda pada halaman ${page.path}`);
  return html;
};

for (const page of pages) {
  const html = render(page);
  const relative = page.path === "/" ? "index.html" : join(page.path.replace(/^\/+|\/+$/g, ""), "index.html");
  const target = join(distDir, relative);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
  console.log(`prerender: ${page.path.padEnd(24)} -> dist/${relative.replace(/\\/g, "/")}`);
}
console.log(`prerender: ${pages.length} halaman dibuat`);
