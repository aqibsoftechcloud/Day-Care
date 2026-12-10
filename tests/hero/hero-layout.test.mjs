// Layout regression guard for the hero standard: every banner-style hero must have the SAME height at the same
// breakpoint (600 / 520 / 480 px — app/globals.css `.hero-standard`), on Global and City pages alike, and the page must
// not scroll sideways. Needs the dev server (BASE_URL), the local DB and Playwright's Chromium.
// Usage: npm run test:hero:layout
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("dotenv").config({ path: ".env", quiet: true });
const mariadb = require("mariadb");
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
// The documented standard (keep in step with app/globals.css and docs/SYSTEM_AUDIT.md).
const BREAKPOINTS = [
  { name: "desktop 1920", width: 1920, height: 1080, expected: 600 },
  { name: "desktop 1280", width: 1280, height: 800, expected: 600 },
  { name: "laptop 1024", width: 1024, height: 768, expected: 600 },
  { name: "tablet 768", width: 768, height: 1024, expected: 520 },
  { name: "mobile 390", width: 390, height: 844, expected: 480 },
];

let browser;
let pages = [];

before(async () => {
  const db = await mariadb.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const first = async (sql) => (await db.query(sql))[0];
  const cities = await db.query("select seo_url from cities where status='active' order by id");
  const sp = await first("select s.seo_url s, c.seo_url c from specialities s join cities c on c.id=s.city_id where s.status='active' limit 1");
  const tr = await first("select t.seo_url t, c.seo_url c from treatments t join cities c on c.id=t.city_id where t.status='active' and t.seo_url regexp '^[a-z0-9-]+$' limit 1");
  const gs = await first("select seo_url s from global_specialities where status='active' limit 1");
  const gt = await first("select seo_url s from global_treatments where status='active' limit 1");
  const hero = await first("select p.seo_url p from pages p join page_sections ps on ps.page_id=p.id where ps.section_type='hero' and ps.status='active' and p.status='active' limit 1");
  await db.end();

  pages = [
    { name: "Global homepage", url: "/" },
    ...cities.map((c) => ({ name: `City homepage /${c.seo_url}`, url: `/${c.seo_url}` })),
    sp && { name: "City speciality detail", url: `/${sp.c}/specialities/${sp.s}` },
    tr && { name: "City treatment detail", url: `/${tr.c}/treatments/${tr.t}` },
    gs && { name: "Global speciality detail", url: `/dcg/speciality/${gs.s}` },
    gt && { name: "Global treatment detail", url: `/dcg/treatment/${gt.s}` },
    hero && { name: "CMS page with a hero section", url: `/${hero.p}` },
  ].filter(Boolean);
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
});

for (const bp of BREAKPOINTS) {
  test(`every standard hero is ${bp.expected}px tall at ${bp.name} (and nothing scrolls sideways)`, async () => {
    const measured = [];
    for (const p of pages) {
      const ctx = await browser.newContext({ viewport: { width: bp.width, height: bp.height } });
      const page = await ctx.newPage();
      const res = await page.goto(BASE + p.url, { waitUntil: "load", timeout: 120000 });
      assert.ok(res && res.status() < 400, `${p.url} responded ${res?.status()}`);
      await page.waitForTimeout(600);
      const m = await page.evaluate(() => {
        const heroes = [...document.querySelectorAll('[data-hero="standard"]')];
        return {
          count: heroes.length,
          heights: heroes.map((h) => Math.round(h.getBoundingClientRect().height)),
          overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      await ctx.close();
      assert.equal(m.count, 1, `${p.name}: exactly one standard hero`);
      assert.ok(m.overflowX <= 1, `${p.name}: horizontal overflow of ${m.overflowX}px`);
      measured.push({ page: p.name, height: m.heights[0] });
    }
    for (const row of measured) assert.equal(row.height, bp.expected, `${row.page} is ${row.height}px, expected ${bp.expected}px at ${bp.name}`);
  });
}
