// Hero image sources (Upload / Image URL / Existing banner) for the desktop and mobile hero: validation, the upload
// endpoint, source switching, fallbacks, nationwide-only scope, draft/preview/publish and file cleanup. Same conventions
// as homepage-settings.integration.test.mjs (local server + DB, synthetic data removed, existing rows restored).
// Usage: npm run test:homepage (runs both homepage suites one after the other)
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("dotenv").config({ path: ".env", quiet: true });
const mariadb = require("mariadb");
const bcrypt = require("bcryptjs");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const RUN = Math.random().toString(36).slice(2, 8);
const PASSWORD = "Correct-Horse-9";
const API = `${BASE}/api/homepage-settings`;
const PUBLIC_DIR = path.join(process.cwd(), "public");

// A valid 1x1 PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

let db;
let backup = [];
let adminCookie;
let noPermCookie;
let defaults;
let sibling; // an existing active banner (its city)
let syntheticBanner; // a synthetic banner in another city, with a mobile image
const cleanup = { users: [], banners: [], files: [] };

const ip = (n) => `203.0.113.${n}`;
const jsonHeaders = (cookie) => ({ "content-type": "application/json", ...(cookie ? { cookie } : {}) });
const clone = (value) => JSON.parse(JSON.stringify(value));
const fileOf = (p) => p.split("/").pop();
const onDisk = (p) => fs.existsSync(path.join(PUBLIC_DIR, p));

async function makeUser(label, roleId) {
  const email = `zz-hi-${RUN}-${label}@example.invalid`;
  const res = await db.query("insert into users (name,email,password,role_id,status) values (?,?,?,?,'active')", ["HI " + label, email, bcrypt.hashSync(PASSWORD, 10), roleId]);
  cleanup.users.push(Number(res.insertId));
  return email;
}
async function login(email, clientIp) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": clientIp }, body: JSON.stringify({ email, password: PASSWORD }) });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
}

const getState = async () => (await fetch(API, { headers: { cookie: adminCookie } })).json();
const putDraft = (body) => fetch(API, { method: "PUT", headers: jsonHeaders(adminCookie), body: JSON.stringify(body) });
const publish = () => fetch(`${API}/publish`, { method: "POST", headers: { cookie: adminCookie } });
const discard = () => fetch(`${API}/draft`, { method: "DELETE", headers: { cookie: adminCookie } });
const page = async (p, cookie) => {
  const res = await fetch(`${BASE}${p}`, { headers: cookie ? { cookie } : {} });
  return { status: res.status, html: await res.text() };
};

async function upload(cookie, { type = "image/png", bytes = PNG, name = "hero.png" } = {}) {
  const form = new FormData();
  form.append("image", new Blob([bytes], { type }), name);
  const res = await fetch(`${API}/image`, { method: "POST", headers: cookie ? { cookie } : {}, body: form });
  const body = await res.json().catch(() => ({}));
  if (body.path) cleanup.files.push(body.path);
  return { status: res.status, body };
}

/** The hero's two <img> tags: the desktop crop (sm:block) and the mobile crop (sm:hidden). */
function heroImages(html) {
  const tags = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  return {
    desktop: tags.find((t) => /class="[^"]*hidden object-cover[^"]*sm:block/.test(t)) ?? "",
    mobile: tags.find((t) => /class="[^"]*object-cover[^"]*sm:hidden/.test(t)) ?? "",
  };
}

before(async () => {
  db = await mariadb.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  backup = await db.query("select * from homepage_settings");
  await db.query("delete from homepage_settings");

  const superAdmin = (await db.query("select id from roles where name='Super Admin' limit 1"))[0].id;
  const noPermRole = (await db.query("select id from roles where id not in (select role_id from role_permissions rp join permissions p on p.id=rp.permission_id join modules m on m.id=p.module_id where m.slug='homepage-management') and name<>'Super Admin' limit 1"))[0]?.id;
  adminCookie = await login(await makeUser("admin", superAdmin), ip(211));
  if (noPermRole) noPermCookie = await login(await makeUser("noperm", noPermRole), ip(212));
  defaults = (await getState()).settings;

  sibling = (await db.query("select b.id, b.city_id, b.banner_image, c.seo_url from banners b join cities c on c.id=b.city_id where b.status='active' order by b.id limit 1"))[0];
  const otherCity = (await db.query("select id, seo_url from cities where status='active' and id<>? limit 1", [sibling?.city_id ?? 0]))[0];
  if (sibling && otherCity) {
    const res = await db.query("insert into banners (banner_name, banner_image, mobile_banner_image, city_id, sorting_order, status) values (?,?,?,?,?,'active')", [`ZzHeroBanner ${RUN}`, `/uploads/banners/zz-d-${RUN}.jpg`, `/uploads/banners/zz-m-${RUN}.jpg`, otherCity.id, 998]);
    cleanup.banners.push(Number(res.insertId));
    syntheticBanner = { id: Number(res.insertId), desktop: `zz-d-${RUN}.jpg`, mobile: `zz-m-${RUN}.jpg` };
  }
});

after(async () => {
  await db.query("delete from homepage_settings");
  for (const row of backup) {
    await db.query("insert into homepage_settings (id,version,seo_title,seo_description,seo_keywords,hero_banner_id,content,created_at,updated_at) values (?,?,?,?,?,?,?,?,?)", [
      row.id, row.version, row.seo_title, row.seo_description, row.seo_keywords, row.hero_banner_id, JSON.stringify(row.content), row.created_at, row.updated_at,
    ]);
  }
  for (const id of cleanup.banners) await db.query("delete from banners where id=?", [id]);
  for (const id of cleanup.users) await db.query("delete from users where id=?", [id]);
  for (const file of cleanup.files) fs.rmSync(path.join(PUBLIC_DIR, file), { force: true });
  await db.query("delete from rate_limit_events where bucket like 'login:%'");
  await db.end();
});

test("the built-in default keeps the original behaviour (banner source, nothing custom)", () => {
  assert.deepEqual(defaults.hero.desktop_image, { source: "banner", upload: null, url: "" });
  assert.deepEqual(defaults.hero.mobile_image, { source: "banner", upload: null, url: "", banner_id: null });
});

test("image validation: bad upload paths, bad URLs, bad sources and unknown banners are rejected", async () => {
  const bad = async (mutate, label) => {
    const body = clone(defaults);
    mutate(body.hero);
    assert.equal((await putDraft(body)).status, 400, label);
  };

  await bad((h) => (h.desktop_image.source = "dropbox"), "unknown source");
  await bad((h) => (h.desktop_image.upload = "/uploads/banners/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png"), "path outside the homepage folder");
  await bad((h) => (h.desktop_image.upload = "/uploads/homepage/../../etc/passwd"), "path traversal");
  await bad((h) => (h.mobile_image.upload = "/uploads/homepage/not-a-uuid.png"), "non-generated filename");
  await bad((h) => (h.desktop_image.upload = "https://evil.example/x.png"), "external URL in the upload field");
  for (const url of ["http://example.com/a.jpg", "javascript:alert(1)", "data:image/png;base64,AAAA", "https://localhost/a.jpg", "https://127.0.0.1/a.jpg", "https://10.0.0.5/a.jpg", "https://user:pw@example.com/a.jpg", "//example.com/a.jpg", "not a url", "https://intranet/a.jpg"]) {
    await bad((h) => (h.desktop_image.url = url), `rejects ${url}`);
  }
  await bad((h) => (h.mobile_image.banner_id = 99999999), "unknown mobile banner");
  await bad((h) => (h.mobile_image.banner_id = 0), "invalid mobile banner id");

  const ok = clone(defaults);
  ok.hero.desktop_image.url = "https://cdn.example.com/hero.jpg";
  assert.equal((await putDraft(ok)).status, 200, "a valid https URL is accepted");
  await discard();
});

test("upload endpoint: auth, permission, file type, size and a valid upload", async () => {
  assert.equal((await upload(null)).status, 401);
  if (noPermCookie) assert.equal((await upload(noPermCookie)).status, 403);

  const wrongType = await upload(adminCookie, { type: "text/plain", bytes: Buffer.from("hello"), name: "x.txt" });
  assert.equal(wrongType.status, 400);
  assert.match(wrongType.body.message, /Unsupported file type/);

  const svg = await upload(adminCookie, { type: "image/svg+xml", bytes: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), name: "x.svg" });
  assert.equal(svg.status, 400, "SVG is not allowed for hero images");

  const tooBig = await upload(adminCookie, { bytes: Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 + 10)]) });
  assert.equal(tooBig.status, 400);
  assert.match(tooBig.body.message, /too large/i);

  const noFile = await fetch(`${API}/image`, { method: "POST", headers: { cookie: adminCookie }, body: new FormData() });
  assert.equal(noFile.status, 400);

  const ok = await upload(adminCookie);
  assert.equal(ok.status, 201);
  assert.match(ok.body.path, /^\/uploads\/homepage\/[0-9a-f-]{36}\.png$/);
  assert.ok(onDisk(ok.body.path), "the file is stored through the shared storage provider");
  const served = await fetch(`${BASE}${ok.body.path}`);
  assert.equal(served.status, 200, "and is served");
});

test("upload desktop + mobile: draft -> preview -> publish; city pages are unaffected", async (t) => {
  const d = (await upload(adminCookie)).body.path;
  const m = (await upload(adminCookie)).body.path;
  const body = clone((await getState()).settings);
  body.hero.desktop_image = { source: "upload", upload: d, url: "" };
  body.hero.mobile_image = { source: "upload", upload: m, url: "", banner_id: null };
  assert.equal((await putDraft(body)).status, 200);

  // Draft is not live; the preview shows it.
  const liveBefore = heroImages((await page("/")).html);
  assert.ok(!liveBefore.desktop.includes(fileOf(d)) && !liveBefore.mobile.includes(fileOf(m)));
  const preview = heroImages((await page("/preview/home", adminCookie)).html);
  assert.ok(preview.desktop.includes(fileOf(d)), "preview desktop shows the draft upload");
  assert.ok(preview.mobile.includes(fileOf(m)), "preview mobile shows its own upload");

  assert.equal((await publish()).status, 200);
  const live = heroImages((await page("/")).html);
  assert.ok(live.desktop.includes(fileOf(d)), "published desktop upload is live");
  assert.ok(live.mobile.includes(fileOf(m)), "published mobile upload is live (different from desktop)");
  assert.equal((await fetch(`${BASE}${d}`)).status, 200, "uploads stay accessible after publishing");

  if (sibling) {
    const city = heroImages((await page(`/${sibling.seo_url}`)).html);
    assert.ok(!city.desktop.includes(fileOf(d)) && !city.mobile.includes(fileOf(m)), "custom images never appear on a city homepage");
    assert.ok(city.desktop.includes(fileOf(sibling.banner_image)), "the city keeps its own banner");
  } else t.diagnostic("no banner in the database to compare a city page");
});

test("mobile falls back to the desktop image when nothing is set for mobile", async () => {
  const state = (await getState()).settings;
  const d = state.hero.desktop_image.upload;
  assert.ok(d, "previous test left a published desktop upload");
  const body = clone(state);
  body.hero.mobile_image = { source: "banner", upload: null, url: "", banner_id: null };
  assert.equal((await putDraft(body)).status, 200);
  assert.equal((await publish()).status, 200);

  const live = heroImages((await page("/")).html);
  assert.ok(live.desktop.includes(fileOf(d)));
  assert.ok(live.mobile.includes(fileOf(d)), "mobile uses the desktop image");
});

test("switching source keeps the other sources saved; only the selected source is used", async () => {
  const state = (await getState()).settings;
  const uploaded = state.hero.desktop_image.upload;
  const url = `https://cdn.example.com/${RUN}-hero.jpg`;

  const body = clone(state);
  body.hero.desktop_image = { source: "url", upload: uploaded, url };
  assert.equal((await putDraft(body)).status, 200);
  assert.equal((await publish()).status, 200);
  let live = heroImages((await page("/")).html);
  assert.ok(live.desktop.includes(url), "external URL is used (served directly, not optimised)");
  assert.ok(!live.desktop.includes(fileOf(uploaded)), "the saved upload is NOT used while the URL source is selected");
  assert.ok(onDisk(uploaded), "and the upload file was not deleted by switching");

  const saved = (await getState()).settings.hero.desktop_image;
  assert.equal(saved.upload, uploaded, "the upload path is still saved");

  // back to upload: nothing was lost
  const back = clone((await getState()).settings);
  back.hero.desktop_image.source = "upload";
  assert.equal((await putDraft(back)).status, 200);
  assert.equal((await publish()).status, 200);
  live = heroImages((await page("/")).html);
  assert.ok(live.desktop.includes(fileOf(uploaded)), "switching back restores the upload");
});

test("removing a custom image restores the banner fallback and deletes the unused file", async () => {
  const state = (await getState()).settings;
  const uploaded = state.hero.desktop_image.upload;
  assert.ok(uploaded && onDisk(uploaded));

  const body = clone(state);
  body.hero.desktop_image.upload = null; // "Remove image": source stays "upload" but empty
  body.hero.mobile_image = { source: "banner", upload: null, url: "", banner_id: null };
  assert.equal((await putDraft(body)).status, 200);
  assert.equal((await publish()).status, 200);

  const live = heroImages((await page("/")).html);
  assert.ok(!live.desktop.includes(fileOf(uploaded)), "the removed image is gone");
  if (sibling) assert.ok(live.desktop.includes(fileOf(sibling.banner_image)) || live.desktop.includes(fileOf(syntheticBanner?.desktop ?? "")), "the hero falls back to the banner logic (automatic pick)");
  assert.ok(!onDisk(uploaded), "the unused uploaded file was cleaned up");
});

test("an image still used by the published copy is not deleted when the draft drops it", async () => {
  const uploaded = (await upload(adminCookie)).body.path;
  const withImage = clone((await getState()).settings);
  withImage.hero.desktop_image = { source: "upload", upload: uploaded, url: "" };
  assert.equal((await putDraft(withImage)).status, 200);
  assert.equal((await publish()).status, 200);

  const dropped = clone(withImage);
  dropped.hero.desktop_image.upload = null;
  assert.equal((await putDraft(dropped)).status, 200); // draft no longer references it, but the live copy still does
  assert.ok(onDisk(uploaded), "kept: the published homepage still uses it");
  assert.ok(heroImages((await page("/")).html).desktop.includes(fileOf(uploaded)), "live still shows it");

  assert.equal((await discard()).status, 200);
  assert.ok(onDisk(uploaded), "discarding the draft keeps the published image");
  assert.equal((await publish().then((r) => r.status)), 409, "nothing left to publish");
});

test("existing banner for mobile uses that banner's mobile image; inactive or removed banners never fall back to another city", async (t) => {
  if (!syntheticBanner || !sibling) return t.skip("needs an existing banner and a second active city");

  const body = clone((await getState()).settings);
  body.hero.desktop_image = { source: "banner", upload: null, url: "" };
  body.hero_banner_id = sibling.id;
  body.hero.mobile_image = { source: "banner", upload: null, url: "", banner_id: syntheticBanner.id };
  assert.equal((await putDraft(body)).status, 200);
  assert.equal((await publish()).status, 200);

  let live = heroImages((await page("/")).html);
  assert.ok(live.desktop.includes(fileOf(sibling.banner_image)), "desktop uses the selected banner");
  assert.ok(live.mobile.includes(syntheticBanner.mobile), "mobile uses the other banner's MOBILE image");
  assert.ok(!live.desktop.includes(syntheticBanner.desktop), "the mobile banner's desktop image is not used on desktop");

  // The chosen mobile banner becomes inactive: mobile falls back to the desktop image, never to another banner.
  await db.query("update banners set status='inactive' where id=?", [syntheticBanner.id]);
  try {
    live = heroImages((await page("/")).html);
    assert.ok(!live.mobile.includes(syntheticBanner.mobile));
    assert.ok(live.mobile.includes(fileOf(sibling.banner_image)), "mobile falls back to the desktop image");
  } finally {
    await db.query("update banners set status='active' where id=?", [syntheticBanner.id]);
  }
});

test("a broken external URL is handled gracefully (page still renders; admin API accepts only valid URLs)", async () => {
  const body = clone((await getState()).settings);
  body.hero.desktop_image = { source: "url", upload: null, url: "https://no-such-host.invalid/hero.jpg" };
  assert.equal((await putDraft(body)).status, 200, "a well-formed URL is accepted — reachability is checked by the admin preview, not the server");
  assert.equal((await publish()).status, 200);
  const home = await page("/");
  assert.equal(home.status, 200, "the homepage renders even if the image host is unreachable");
  assert.ok(home.html.includes("no-such-host.invalid"));
});

test("an upload path or URL from an older saved copy that lacks the new fields still loads", async () => {
  // Simulate a copy stored before image sources existed.
  await db.query("delete from homepage_settings");
  const old = clone(defaults);
  delete old.hero.desktop_image;
  delete old.hero.mobile_image;
  await db.query("insert into homepage_settings (version, content) values ('published', ?)", [JSON.stringify({ wordmark: old.wordmark, hero: old.hero, sections: old.sections })]);
  const home = await page("/");
  assert.equal(home.status, 200);
  assert.ok(home.html.includes("Explore Care That Fits Your Needs"));
  const state = await getState();
  assert.equal(state.settings.hero.desktop_image.source, "banner");
});
