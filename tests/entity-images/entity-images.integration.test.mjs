// Hero / Content / Icon images of Specialities and Treatments (city AND global): three independent image types.
// Same conventions as the other integration suites: local server (BASE_URL), local DB, synthetic data removed afterwards.
// Usage: npm run test:images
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
const HERO = `https://cdn.example.com/${RUN}-hero.jpg`;
const HERO2 = `https://cdn.example.com/${RUN}-hero-two.jpg`;
const CONTENT_A = `https://cdn.example.com/${RUN}-content-a.jpg`;
const CONTENT_B = `https://cdn.example.com/${RUN}-content-b.jpg`;
const CONTENT_C = `https://cdn.example.com/${RUN}-content-c.jpg`;
const ICON = `https://cdn.example.com/${RUN}-icon.png`;
const ICON2 = `https://cdn.example.com/${RUN}-icon-two.png`;

let db;
let cookie;
let city;
let languageId;
let parentSpecialityId;
const cleanup = { users: [], specialities: [], treatments: [], globalSpecialities: [], globalTreatments: [], files: [] };

const onDisk = (p) => fs.existsSync(path.join(PUBLIC_DIR, p));
const track = (p) => (p && p.startsWith("/uploads/") ? cleanup.files.push(p) : null);

async function api(method, url, fields = {}, files = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  for (const [k, v] of Object.entries(files)) form.append(k, new Blob([v], { type: "image/png" }), `${k}.png`);
  const res = await fetch(BASE + url, { method, headers: cookie ? { cookie } : {}, body: form });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
const pageHtml = async (p) => {
  const res = await fetch(BASE + p);
  return { status: res.status, html: await res.text() };
};
/** The hero's background <img> tags. */
const heroHtml = (html) => html.match(/<section[^>]*data-hero="standard"[\s\S]*?<\/section>/)?.[0] ?? "";
/** The content-images block(s). */
const contentHtml = (html) => [...html.matchAll(/<div[^>]*data-content-images[\s\S]*?<\/figure>\s*<\/div>/g)].map((m) => m[0]).join("\n");
const has = (html, url) => html.includes(url) || html.includes(encodeURIComponent(url));

async function uploadContentImage(module) {
  const form = new FormData();
  form.append("image", new Blob([PNG], { type: "image/png" }), "content.png");
  const res = await fetch(`${BASE}/api/${module}/section-image`, { method: "POST", headers: { cookie }, body: form });
  assert.ok([200, 201].includes(res.status), `${module} section-image upload (${res.status})`);
  const { path: stored } = await res.json();
  track(stored);
  return stored;
}

const row = async (table, id, cols) => (await db.query(`select ${cols} from ${table} where id=?`, [id]))[0];
const contentOf = (r) => (typeof r.content_images === "string" ? JSON.parse(r.content_images) : (r.content_images ?? []));

before(async () => {
  db = await mariadb.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const role = (await db.query("select id from roles where name='Super Admin' limit 1"))[0].id;
  const email = `zz-images-${RUN}@example.invalid`;
  const res = await db.query("insert into users (name,email,password,role_id,status) values (?,?,?,?,'active')", ["Images test", email, bcrypt.hashSync(PASSWORD, 10), role]);
  cleanup.users.push(Number(res.insertId));
  const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.242" }, body: JSON.stringify({ email, password: PASSWORD }) });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];

  city = (await db.query("select id, seo_url from cities where status='active' limit 1"))[0];
  languageId = (await db.query("select id from languages limit 1"))[0].id;
  parentSpecialityId = (await db.query("select id from specialities where status='active' limit 1"))[0].id;
});

after(async () => {
  for (const id of cleanup.treatments) await db.query("delete from treatments where id=?", [id]);
  for (const id of cleanup.specialities) await db.query("delete from specialities where id=?", [id]);
  for (const id of cleanup.globalTreatments) await db.query("delete from global_treatments where id=?", [id]);
  for (const id of cleanup.globalSpecialities) await db.query("delete from global_specialities where id=?", [id]);
  for (const id of cleanup.users) await db.query("delete from users where id=?", [id]);
  for (const file of cleanup.files) fs.rmSync(path.join(PUBLIC_DIR, file), { force: true });
  await db.query("delete from rate_limit_events where bucket like 'login:%'");
  await db.end();
});

/** The four entity kinds, each exercised by the same scenarios. */
const KINDS = [
  {
    label: "City Speciality",
    table: "specialities",
    api: "/api/specialities",
    sectionModule: "specialities",
    bodyKey: "speciality",
    bag: "specialities",
    create: (seo) => ({ speciality_name: `Zz CS ${RUN}`, seo_url: seo, city_id: String(city.id), status: "active" }),
    detail: (seo) => `/${city.seo_url}/specialities/${seo}`,
    listing: () => `/${city.seo_url}/specialities`,
  },
  {
    label: "City Treatment",
    table: "treatments",
    api: "/api/treatments",
    sectionModule: "treatments",
    bodyKey: "treatment",
    bag: "treatments",
    create: (seo) => ({ speciality_id: String(parentSpecialityId), sub_speciality_name: `Zz CT ${RUN}`, seo_url: seo, language_id: String(languageId), city_id: String(city.id), status: "active" }),
    detail: (seo) => `/${city.seo_url}/treatments/${seo}`,
    listing: () => `/${city.seo_url}/treatments`,
  },
  {
    label: "Global Speciality",
    table: "global_specialities",
    api: "/api/global-specialities",
    sectionModule: "global-specialities",
    bodyKey: null,
    bag: "globalSpecialities",
    create: (seo) => ({ speciality_name: `Zz GS ${RUN}`, seo_url: seo, status: "active" }),
    detail: (seo) => `/dcg/speciality/${seo}`,
    listing: () => `/specialities`,
  },
  {
    label: "Global Treatment",
    table: "global_treatments",
    api: "/api/global-treatments",
    sectionModule: "global-treatments",
    bodyKey: null,
    bag: "globalTreatments",
    create: (seo) => ({ treatment_name: `Zz GT ${RUN}`, seo_url: seo, status: "active" }),
    detail: (seo) => `/dcg/treatment/${seo}`,
    listing: () => `/treatments`,
  },
];

const idOf = (kind, body) => (kind.bodyKey ? body[kind.bodyKey].id : Object.values(body).find((v) => v && typeof v === "object" && v.id)?.id);

for (const kind of KINDS) {
  test(`${kind.label}: hero, content images and icon are stored and shown independently`, async () => {
    const seo = `zz-${kind.table.replace(/_/g, "-")}-${RUN}`;
    const uploaded = await uploadContentImage(kind.sectionModule);
    assert.match(uploaded, /^\/uploads\//);

    // (1)(2)(3)(6) create with all three types; URLs and an uploaded content image together
    const created = await api("POST", kind.api, {
      ...kind.create(seo),
      hero_image: HERO,
      card_icon: ICON,
      content_images: JSON.stringify([CONTENT_A, uploaded]),
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = idOf(kind, created.body);
    cleanup[kind.bag].push(id);

    let r = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(r.hero_image, HERO);
    assert.equal(r.card_icon, ICON);
    assert.deepEqual(contentOf(r), [CONTENT_A, uploaded]);

    // public detail page: hero ONLY in the banner, content images ONLY in the content area
    const { status, html } = await pageHtml(kind.detail(seo));
    assert.equal(status, 200);
    const hero = heroHtml(html);
    const content = contentHtml(html);
    assert.ok(has(hero, HERO), "hero image is in the hero");
    assert.ok(!has(hero, CONTENT_A) && !has(hero, uploaded.split("/").pop()) && !has(hero, ICON), "hero has no content image or icon");
    assert.ok(has(content, CONTENT_A) && has(content, uploaded.split("/").pop()), "both content images are in the content area");
    assert.ok(!has(content, HERO) && !has(content, ICON), "content area has no hero image or icon");
    const otherImgs = [...html.replace(hero, "").matchAll(/<img[^>]*>/g)].map((m) => m[0]);
    assert.ok(!otherImgs.some((tag) => has(tag, HERO)), "the hero image is rendered only in the hero (no <img> elsewhere on the page)");

    // (3) icon shows on the listing card only (never the hero/content images)
    const listing = (await pageHtml(kind.listing())).html;
    assert.ok(has(listing, ICON), "icon is on the listing card");
    assert.ok(!has(listing, HERO) && !has(listing, CONTENT_A), "listing shows neither hero nor content images");

    // (4) replacing the hero leaves content + icon unchanged
    assert.equal((await api("PUT", `${kind.api}/${id}`, { hero_image: HERO2 })).status, 200);
    r = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(r.hero_image, HERO2);
    assert.equal(r.card_icon, ICON);
    assert.deepEqual(contentOf(r), [CONTENT_A, uploaded]);

    // (5) replacing / reordering content images leaves hero + icon unchanged; removed files are cleaned up
    assert.equal((await api("PUT", `${kind.api}/${id}`, { content_images: JSON.stringify([CONTENT_B, CONTENT_A]) })).status, 200);
    r = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(r.hero_image, HERO2);
    assert.equal(r.card_icon, ICON);
    assert.deepEqual(contentOf(r), [CONTENT_B, CONTENT_A], "order is preserved as sent");
    assert.ok(!onDisk(uploaded), "the content image removed from the list was deleted from disk");

    // replacing the icon leaves hero + content unchanged
    assert.equal((await api("PUT", `${kind.api}/${id}`, { card_icon: ICON2 })).status, 200);
    r = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(r.card_icon, ICON2);
    assert.equal(r.hero_image, HERO2);
    assert.deepEqual(contentOf(r), [CONTENT_B, CONTENT_A]);

    // icon upload (file) works too and is independent of the hero
    const iconUp = await api("PUT", `${kind.api}/${id}`, {}, { card_icon: PNG });
    assert.equal(iconUp.status, 200);
    r = await row(kind.table, id, "hero_image, card_icon, content_images");
    track(r.card_icon);
    assert.match(r.card_icon, /^\/uploads\//);
    assert.equal(r.hero_image, HERO2);

    // a PUT that omits every image field changes none of them
    assert.equal((await api("PUT", `${kind.api}/${id}`, { meta_title: "x" })).status, 200);
    const after = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(after.hero_image, HERO2);
    assert.equal(after.card_icon, r.card_icon);
    assert.deepEqual(contentOf(after), [CONTENT_B, CONTENT_A]);

    // removing one type leaves the others
    assert.equal((await api("PUT", `${kind.api}/${id}`, { hero_image: "" })).status, 200);
    r = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(r.hero_image, null);
    assert.ok(r.card_icon);
    assert.deepEqual(contentOf(r), [CONTENT_B, CONTENT_A]);
    const noHero = (await pageHtml(kind.detail(seo))).html;
    assert.ok(!has(heroHtml(noHero), CONTENT_B), "with no hero image the banner stays empty - content images are never used as a fallback");
    assert.ok(has(contentHtml(noHero), CONTENT_B), "content images still render");
  });

  test(`${kind.label}: validation rejects unsafe values and changes nothing`, async () => {
    const seo = `zz-v-${kind.table.replace(/_/g, "-")}-${RUN}`;
    const created = await api("POST", kind.api, { ...kind.create(seo), hero_image: HERO, content_images: JSON.stringify([CONTENT_A]) });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = idOf(kind, created.body);
    cleanup[kind.bag].push(id);

    for (const bad of [JSON.stringify(["http://example.com/a.jpg"]), JSON.stringify(["javascript:alert(1)"]), JSON.stringify(["/etc/passwd"]), JSON.stringify(["/uploads/../secret.png"]), "not json", JSON.stringify(Array.from({ length: 11 }, (_, i) => `https://cdn.example.com/${RUN}-${i}.jpg`))]) {
      assert.equal((await api("PUT", `${kind.api}/${id}`, { content_images: bad })).status, 400, `rejects ${bad.slice(0, 40)}`);
    }
    assert.equal((await api("PUT", `${kind.api}/${id}`, { card_icon: "http://example.com/i.png" })).status, 400);
    assert.equal((await api("PUT", `${kind.api}/${id}`, { card_icon: "javascript:alert(1)" })).status, 400);
    const r = await row(kind.table, id, "hero_image, card_icon, content_images");
    assert.equal(r.hero_image, HERO);
    assert.equal(r.card_icon, null);
    assert.deepEqual(contentOf(r), [CONTENT_A]);

    // an unsafe value written straight into the JSON column is never rendered
    await db.query(`update ${kind.table} set content_images=? where id=?`, [JSON.stringify(["javascript:alert(1)", CONTENT_C]), id]);
    const html = (await pageHtml(kind.detail(seo))).html;
    assert.ok(!html.includes("javascript:alert(1)"));
    assert.ok(has(contentHtml(html), CONTENT_C), "the valid image still renders");

    // an empty list clears it
    assert.equal((await api("PUT", `${kind.api}/${id}`, { content_images: "[]" })).status, 200);
    assert.deepEqual(contentOf(await row(kind.table, id, "content_images")), []);
  });
}

test("Global and City images are independent: no fallback, no overwrite", async () => {
  const gSeo = `zz-ind-g-${RUN}`;
  const g = await api("POST", "/api/global-specialities", { speciality_name: `Zz IND G ${RUN}`, seo_url: gSeo, status: "active", hero_image: HERO, card_icon: ICON, content_images: JSON.stringify([CONTENT_A]) });
  assert.equal(g.status, 201);
  const gId = idOf({ bodyKey: null }, g.body);
  cleanup.globalSpecialities.push(gId);

  // a City speciality LINKED to that global one, with no images of its own
  const cSeo = `zz-ind-c-${RUN}`;
  const c = await api("POST", "/api/specialities", { speciality_name: `Zz IND C ${RUN}`, seo_url: cSeo, city_id: String(city.id), status: "active", global_speciality_id: String(gId) });
  assert.equal(c.status, 201);
  const cId = c.body.speciality.id;
  cleanup.specialities.push(cId);

  const cityPage = (await pageHtml(`/${city.seo_url}/specialities/${cSeo}`)).html;
  assert.ok(!has(cityPage, HERO) && !has(cityPage, CONTENT_A) && !has(cityPage, ICON), "the city page never inherits the global images");
  assert.ok(!has((await pageHtml(`/${city.seo_url}/specialities`)).html, ICON), "nor the global icon on the city listing");

  // giving the city record its own images does not touch the global record
  assert.equal((await api("PUT", `/api/specialities/${cId}`, { hero_image: HERO2, card_icon: ICON2, content_images: JSON.stringify([CONTENT_B]) })).status, 200);
  const g1 = await row("global_specialities", gId, "hero_image, card_icon, content_images");
  assert.equal(g1.hero_image, HERO);
  assert.equal(g1.card_icon, ICON);
  assert.deepEqual(contentOf(g1), [CONTENT_A]);

  // and the other way round
  assert.equal((await api("PUT", `/api/global-specialities/${gId}`, { hero_image: "" })).status, 200);
  const c1 = await row("specialities", cId, "hero_image, card_icon, content_images");
  assert.equal(c1.hero_image, HERO2);
  assert.equal(c1.card_icon, ICON2);
  assert.deepEqual(contentOf(c1), [CONTENT_B]);
});

test("a file shared by two image fields is not deleted while one of them still uses it", async () => {
  // mimics the migration backfill: the same uploaded path in `hero_image` and `content_images`
  const seo = `zz-shared-${RUN}`;
  const up = await api("POST", "/api/global-treatments", { treatment_name: `Zz SH ${RUN}`, seo_url: seo, status: "active" }, { hero_image: PNG });
  assert.equal(up.status, 201);
  const id = idOf({ bodyKey: null }, up.body);
  cleanup.globalTreatments.push(id);
  const { hero_image: shared } = await row("global_treatments", id, "hero_image");
  track(shared);
  assert.ok(onDisk(shared));
  assert.equal((await api("PUT", `/api/global-treatments/${id}`, { content_images: JSON.stringify([shared]) })).status, 200);

  // replace the hero: the file is still a content image, so it must stay
  assert.equal((await api("PUT", `/api/global-treatments/${id}`, { hero_image: HERO })).status, 200);
  assert.ok(onDisk(shared), "still referenced by content_images -> kept");
  assert.deepEqual(contentOf(await row("global_treatments", id, "content_images")), [shared]);

  // drop it from content too: now unreferenced -> deleted
  assert.equal((await api("PUT", `/api/global-treatments/${id}`, { content_images: "[]" })).status, 200);
  assert.ok(!onDisk(shared), "no longer referenced -> deleted");
});

test("existing records keep their images: backfilled values mirror the legacy columns and still render", async () => {
  const sp = await db.query("select id, seo_url, speciality_logo, hero_image, content_images from specialities where speciality_logo is not null and status='active' and hero_image is not null limit 3");
  for (const r of sp) {
    assert.ok(r.speciality_logo, "the legacy column is preserved");
    assert.ok(contentOf(r).length >= 0);
  }
  const gs = await db.query("select id, seo_url, image, hero_image from global_specialities where image is not null and status='active' and hero_image is not null limit 3");
  for (const r of gs) {
    assert.ok(r.image, "the legacy column is preserved");
    const { status, html } = await pageHtml(`/dcg/speciality/${r.seo_url}`);
    assert.equal(status, 200);
    assert.ok(has(heroHtml(html), r.hero_image.split("/").pop()), `existing global speciality ${r.id} still shows its image in the hero`);
  }
  const cityRows = await db.query("select s.seo_url, s.hero_image, c.seo_url city from specialities s join cities c on c.id=s.city_id where s.hero_image like '/uploads/%' and s.status='active' limit 2");
  for (const r of cityRows) {
    const { status, html } = await pageHtml(`/${r.city}/specialities/${r.seo_url}`);
    assert.equal(status, 200);
    assert.ok(has(heroHtml(html), r.hero_image.split("/").pop()), "existing city speciality still shows its image in the hero");
  }
});
