// Hero image fields (upload OR external URL) across Banners, Specialities, Treatments, Global Specialities/Treatments and
// CMS page hero sections: API behaviour, validation, replacement/removal, file cleanup and what the public pages render.
// Same conventions as the other integration suites: local server (BASE_URL), local DB, synthetic data removed afterwards.
// Usage: npm run test:hero:api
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
const PUBLIC_DIR = path.join(process.cwd(), "public");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const URL1 = `https://cdn.example.com/${RUN}-one.jpg`;
const URL2 = `https://images.example.org/${RUN}-two.webp`;

let db;
let cookie;
let cityId;
let languageId;
let specialityId;
const cleanup = { users: [], banners: [], globalSpecialities: [], globalTreatments: [], specialities: [], treatments: [], pages: [], files: [] };

const onDisk = (p) => fs.existsSync(path.join(PUBLIC_DIR, p));
const track = (p) => (p && p.startsWith("/uploads/") ? cleanup.files.push(p) : null);

async function api(method, url, fields = {}, files = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  for (const [k, v] of Object.entries(files)) form.append(k, new Blob([v], { type: "image/png" }), `${k}.png`);
  const res = await fetch(BASE + url, { method, headers: cookie ? { cookie } : {}, body: form });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}
const json = async (method, url, data) => {
  const res = await fetch(BASE + url, { method, headers: { "content-type": "application/json", cookie }, body: JSON.stringify(data) });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const page = async (p) => {
  const res = await fetch(BASE + p);
  return { status: res.status, html: await res.text() };
};
/** The hero's background <img> tags (desktop crop = sm:block, mobile crop = sm:hidden) from the standard hero section. */
function heroImgs(html) {
  const section = html.match(/<section[^>]*data-hero="standard"[\s\S]*?<\/section>/)?.[0] ?? "";
  return { section, imgs: [...section.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]) };
}

before(async () => {
  db = await mariadb.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const role = (await db.query("select id from roles where name='Super Admin' limit 1"))[0].id;
  const email = `zz-hero-${RUN}@example.invalid`;
  const res = await db.query("insert into users (name,email,password,role_id,status) values (?,?,?,?,'active')", ["Hero test", email, bcrypt.hashSync(PASSWORD, 10), role]);
  cleanup.users.push(Number(res.insertId));
  const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.241" }, body: JSON.stringify({ email, password: PASSWORD }) });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];

  cityId = (await db.query("select id from cities where status='active' limit 1"))[0].id;
  languageId = (await db.query("select id from languages limit 1"))[0].id;
  specialityId = (await db.query("select id from specialities where status='active' limit 1"))[0].id;
});

after(async () => {
  for (const id of cleanup.banners) await db.query("delete from banners where id=?", [id]);
  for (const id of cleanup.treatments) await db.query("delete from treatments where id=?", [id]);
  for (const id of cleanup.specialities) await db.query("delete from specialities where id=?", [id]);
  for (const id of cleanup.globalTreatments) await db.query("delete from global_treatments where id=?", [id]);
  for (const id of cleanup.globalSpecialities) await db.query("delete from global_specialities where id=?", [id]);
  for (const id of cleanup.pages) await db.query("delete from pages where id=?", [id]);
  for (const id of cleanup.users) await db.query("delete from users where id=?", [id]);
  for (const file of cleanup.files) fs.rmSync(path.join(PUBLIC_DIR, file), { force: true });
  await db.query("delete from rate_limit_events where bucket like 'login:%'");
  await db.end();
});

test("the endpoints still require authentication", async () => {
  const noAuth = await fetch(`${BASE}/api/banners`, { method: "POST", body: new FormData() });
  assert.equal(noAuth.status, 401);
});

test("Banners: desktop + mobile image as URL, upload, replace, remove and cleanup", async () => {
  const bad = (fields, label, files) => api("POST", "/api/banners", { banner_name: `ZzBanner ${RUN}`, city_id: String(cityId), ...fields }, files).then((r) => assert.equal(r.status, 400, label));
  await bad({}, "no image at all");
  await bad({ banner_image: "http://example.com/a.jpg" }, "http URL");
  await bad({ banner_image: "javascript:alert(1)" }, "javascript URL");
  await bad({ banner_image: "https://127.0.0.1/a.jpg" }, "IP URL");

  const created = await api("POST", "/api/banners", { banner_name: `ZzBanner ${RUN}`, city_id: String(cityId), status: "inactive", banner_image: URL1, mobile_banner_image: URL2 });
  assert.equal(created.status, 201);
  const id = created.body.banner.id;
  cleanup.banners.push(id);
  assert.equal(created.body.banner.banner_image, URL1, "desktop URL stored as-is");
  assert.equal(created.body.banner.mobile_banner_image, URL2, "mobile URL stored as-is");

  // mobile removal ("") clears it; the desktop image is untouched
  const cleared = await api("PUT", `/api/banners/${id}`, { mobile_banner_image: "" });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.banner.mobile_banner_image, null);
  assert.equal(cleared.body.banner.banner_image, URL1);

  // the desktop image cannot be removed
  const keep = await api("PUT", `/api/banners/${id}`, { banner_image: "" });
  assert.equal(keep.body.banner.banner_image, URL1, "an empty desktop value never removes the required image");

  // an invalid URL changes nothing
  assert.equal((await api("PUT", `/api/banners/${id}`, { banner_image: "http://example.com/x.jpg" })).status, 400);
  assert.equal((await api("PUT", `/api/banners/${id}`, {})).body.banner.banner_image, URL1);

  // upload replaces the URL; the new file is served
  const uploaded = await api("PUT", `/api/banners/${id}`, {}, { banner_image: PNG, mobile_banner_image: PNG });
  assert.equal(uploaded.status, 200);
  const { banner_image: deskPath, mobile_banner_image: mobPath } = uploaded.body.banner;
  track(deskPath);
  track(mobPath);
  assert.match(deskPath, /^\/uploads\/banners\/[0-9a-f-]{36}\.png$/);
  assert.ok(onDisk(deskPath) && onDisk(mobPath));
  assert.equal((await fetch(BASE + deskPath)).status, 200, "uploaded banner is served");

  // switching back to a URL deletes the now-unused uploaded files
  const back = await api("PUT", `/api/banners/${id}`, { banner_image: URL2, mobile_banner_image: URL1 });
  assert.equal(back.body.banner.banner_image, URL2);
  assert.ok(!onDisk(deskPath) && !onDisk(mobPath), "the replaced uploads were cleaned up");
});

test("Global Speciality: URL hero renders unoptimised in the standard hero; upload, remove and unsafe stored values", async () => {
  const seo = `zz-gs-${RUN}`;
  const created = await api("POST", "/api/global-specialities", { speciality_name: `Zz GS ${RUN}`, seo_url: seo, status: "active", hero_image: URL1 });
  assert.equal(created.status, 201);
  const id = created.body.globalSpeciality?.id ?? created.body.global_speciality?.id ?? created.body[Object.keys(created.body).find((k) => k !== "success")]?.id;
  cleanup.globalSpecialities.push(id);
  assert.equal((await db.query("select hero_image from global_specialities where id=?", [id]))[0].hero_image, URL1);

  let html = (await page(`/dcg/speciality/${seo}`)).html;
  let { section, imgs } = heroImgs(html);
  assert.ok(section.includes('data-hero="standard"'), "uses the standard hero");
  assert.ok(imgs.some((t) => t.includes(`src="${URL1}"`)), "external URL is rendered directly");
  assert.ok(!html.includes(`/_next/image?url=${encodeURIComponent(URL1)}`), "and never through the optimiser");

  // upload replaces it (served through next/image from /uploads)
  const up = await api("PUT", `/api/global-specialities/${id}`, {}, { hero_image: PNG });
  assert.equal(up.status, 200);
  const stored = (await db.query("select hero_image from global_specialities where id=?", [id]))[0].hero_image;
  track(stored);
  assert.match(stored, /^\/uploads\/global-specialities\/[0-9a-f-]{36}\.png$/);
  ({ imgs } = heroImgs((await page(`/dcg/speciality/${seo}`)).html));
  assert.ok(imgs.some((t) => t.includes(encodeURIComponent(stored.split("/").pop())) || t.includes(stored.split("/").pop())));

  // invalid URL: 400 and unchanged
  assert.equal((await api("PUT", `/api/global-specialities/${id}`, { hero_image: "http://example.com/a.jpg" })).status, 400);
  assert.equal((await db.query("select hero_image from global_specialities where id=?", [id]))[0].hero_image, stored);

  // remove: DB null, the hero renders without an <img>, the file is gone
  const removed = await api("PUT", `/api/global-specialities/${id}`, { hero_image: "" });
  assert.equal(removed.status, 200);
  assert.equal((await db.query("select hero_image from global_specialities where id=?", [id]))[0].hero_image, null);
  assert.ok(!onDisk(stored), "removed upload deleted");
  ({ section, imgs } = heroImgs((await page(`/dcg/speciality/${seo}`)).html));
  assert.ok(section.includes('data-hero="standard"') && imgs.length === 0, "no image: the hero still renders at standard size");

  // an unsafe value written straight into the column is never rendered
  await db.query("update global_specialities set hero_image='javascript:alert(1)' where id=?", [id]);
  html = (await page(`/dcg/speciality/${seo}`)).html;
  assert.ok(!html.includes("javascript:alert(1)"), "unsafe stored value is not rendered");
});

test("Global Treatment: URL, remove and validation", async () => {
  const seo = `zz-gt-${RUN}`;
  const created = await api("POST", "/api/global-treatments", { treatment_name: `Zz GT ${RUN}`, seo_url: seo, status: "active", hero_image: URL2 });
  assert.equal(created.status, 201);
  const id = Object.values(created.body).find((v) => v && typeof v === "object" && v.id)?.id;
  cleanup.globalTreatments.push(id);
  assert.equal((await db.query("select hero_image from global_treatments where id=?", [id]))[0].hero_image, URL2);
  const { imgs } = heroImgs((await page(`/dcg/treatment/${seo}`)).html);
  assert.ok(imgs.some((t) => t.includes(`src="${URL2}"`)));
  assert.equal((await api("PUT", `/api/global-treatments/${id}`, { hero_image: "https://localhost/a.jpg" })).status, 400);
  assert.equal((await api("PUT", `/api/global-treatments/${id}`, { hero_image: "" })).status, 200);
  assert.equal((await db.query("select hero_image from global_treatments where id=?", [id]))[0].hero_image, null);
});

test("City Speciality (hero_image): URL, upload, remove", async () => {
  const seo = `zz-sp-${RUN}`;
  const created = await api("POST", "/api/specialities", { speciality_name: `Zz SP ${RUN}`, seo_url: seo, city_id: String(cityId), status: "active", hero_image: URL1 });
  assert.equal(created.status, 201);
  const id = created.body.speciality.id;
  cleanup.specialities.push(id);
  assert.equal((await db.query("select hero_image from specialities where id=?", [id]))[0].hero_image, URL1);

  assert.equal((await api("PUT", `/api/specialities/${id}`, { hero_image: "javascript:alert(1)" })).status, 400);
  const up = await api("PUT", `/api/specialities/${id}`, {}, { hero_image: PNG });
  assert.equal(up.status, 200);
  const stored = (await db.query("select hero_image from specialities where id=?", [id]))[0].hero_image;
  track(stored);
  assert.match(stored, /^\/uploads\//);
  assert.equal((await api("PUT", `/api/specialities/${id}`, { hero_image: URL2 })).status, 200);
  assert.equal((await db.query("select hero_image from specialities where id=?", [id]))[0].hero_image, URL2);
  assert.ok(!onDisk(stored), "the replaced upload was cleaned up");
  assert.equal((await api("PUT", `/api/specialities/${id}`, { hero_image: "" })).status, 200);
  assert.equal((await db.query("select hero_image from specialities where id=?", [id]))[0].hero_image, null);
});

test("City Treatment (hero_image): URL, remove (newly supported) and validation", async () => {
  const seo = `zz-tr-${RUN}`;
  const created = await api("POST", "/api/treatments", {
    speciality_id: String(specialityId),
    sub_speciality_name: `Zz TR ${RUN}`,
    seo_url: seo,
    language_id: String(languageId),
    city_id: String(cityId),
    status: "active",
    hero_image: URL1,
  });
  assert.equal(created.status, 201);
  const id = created.body.treatment.id;
  cleanup.treatments.push(id);
  assert.equal((await db.query("select hero_image from treatments where id=?", [id]))[0].hero_image, URL1);
  assert.equal((await api("PUT", `/api/treatments/${id}`, { hero_image: "http://example.com/a.jpg" })).status, 400);
  assert.equal((await api("PUT", `/api/treatments/${id}`, { hero_image: "" })).status, 200);
  assert.equal((await db.query("select hero_image from treatments where id=?", [id]))[0].hero_image, null);
  // a PUT with no image field leaves it untouched
  assert.equal((await api("PUT", `/api/treatments/${id}`, { hero_image: URL2 })).status, 200);
  assert.equal((await api("PUT", `/api/treatments/${id}`, { meta_title: "x" })).status, 200);
  assert.equal((await db.query("select hero_image from treatments where id=?", [id]))[0].hero_image, URL2);
});

test("CMS page hero section: an upload path or an https URL is accepted, anything else is rejected, and it renders in the standard hero", async () => {
  const seo = `zz-page-${RUN}`;
  const res = await db.query("insert into pages (language_id, title, seo_url, category, status) values (?,?,?,?, 'active')", [languageId, `Zz Page ${RUN}`, seo, "zz"]);
  const pageId = Number(res.insertId);
  cleanup.pages.push(pageId);

  const bad = await json("POST", `/api/pages/${pageId}/sections`, { section_type: "hero", content: { title: "Hero", image: "javascript:alert(1)" } });
  assert.equal(bad.status, 400);
  const bad2 = await json("POST", `/api/pages/${pageId}/sections`, { section_type: "hero", content: { title: "Hero", image: "http://example.com/a.jpg" } });
  assert.equal(bad2.status, 400);

  const ok = await json("POST", `/api/pages/${pageId}/sections`, { section_type: "hero", content: { title: `Zz Hero ${RUN}`, subtitle: "Sub", image: URL1 } });
  assert.equal(ok.status, 201);
  const { section, imgs } = heroImgs((await page(`/${seo}`)).html);
  assert.ok(section.includes('data-hero="standard"'));
  assert.ok(imgs.some((t) => t.includes(`src="${URL1}"`)), "page hero image URL rendered");
  assert.ok(section.includes(`Zz Hero ${RUN}`));
});
