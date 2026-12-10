// Homepage Management CMS: auth/permissions, validation, draft -> preview -> publish -> discard, and what the public
// homepages render. Same conventions as the security suites: local server (BASE_URL), local DB, synthetic data removed
// afterwards (existing homepage_settings rows and the one banner link we touch are restored), a private fake client IP
// per login. Usage: npm run test:homepage
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("dotenv").config({ path: ".env", quiet: true });
const mariadb = require("mariadb");
const bcrypt = require("bcryptjs");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const RUN = Math.random().toString(36).slice(2, 8);
const PASSWORD = "Correct-Horse-9";
const API = `${BASE}/api/homepage-settings`;

let db;
let backup = [];
let adminCookie;
let editorCookie;
let noPermCookie;
let defaults;
let bannerRestore = null;
const cleanup = { users: [], roles: [], banners: [] };

const ip = (n) => `203.0.113.${n}`;
const jsonHeaders = (cookie, clientIp) => ({ "content-type": "application/json", ...(clientIp ? { "x-forwarded-for": clientIp } : {}), ...(cookie ? { cookie } : {}) });
const clone = (value) => JSON.parse(JSON.stringify(value));
const section = (settings, key) => settings.sections.find((s) => s.key === key);

async function makeUser(label, roleId) {
  const email = `zz-hp-${RUN}-${label}@example.invalid`;
  const res = await db.query("insert into users (name,email,password,role_id,status) values (?,?,?,?,'active')", ["HP " + label, email, bcrypt.hashSync(PASSWORD, 10), roleId]);
  cleanup.users.push(Number(res.insertId));
  return email;
}

async function login(email, clientIp) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: jsonHeaders(null, clientIp), body: JSON.stringify({ email, password: PASSWORD }) });
  assert.equal(res.status, 200, "login should succeed");
  return res.headers.get("set-cookie").split(";")[0];
}

const getState = async (cookie) => (await fetch(API, { headers: { cookie } })).json();
const putDraft = (cookie, body) => fetch(API, { method: "PUT", headers: jsonHeaders(cookie), body: JSON.stringify(body) });
const publish = (cookie) => fetch(`${API}/publish`, { method: "POST", headers: { cookie } });
const discard = (cookie) => fetch(`${API}/draft`, { method: "DELETE", headers: { cookie } });
const page = async (path, cookie) => {
  const res = await fetch(`${BASE}${path}`, { headers: cookie ? { cookie } : {} });
  return { status: res.status, html: await res.text() };
};

before(async () => {
  db = await mariadb.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });

  backup = await db.query("select * from homepage_settings");
  await db.query("delete from homepage_settings");

  const superAdmin = (await db.query("select id from roles where name='Super Admin' limit 1"))[0].id;
  const noPermRole = (await db.query("select id from roles where id not in (select role_id from role_permissions rp join permissions p on p.id=rp.permission_id join modules m on m.id=p.module_id where m.slug='homepage-management') and name<>'Super Admin' limit 1"))[0]?.id;

  // A temporary role holding view + update but NOT publish.
  const editorRole = Number((await db.query("insert into roles (name) values (?)", [`zz-hp-${RUN}-editor`])).insertId);
  cleanup.roles.push(editorRole);
  await db.query(
    "insert into role_permissions (role_id, permission_id) select ?, p.id from permissions p join modules m on m.id=p.module_id join actions a on a.id=p.action_id where m.slug='homepage-management' and a.slug in ('view','update')",
    [editorRole]
  );

  adminCookie = await login(await makeUser("admin", superAdmin), ip(201));
  editorCookie = await login(await makeUser("editor", editorRole), ip(202));
  if (noPermRole) noPermCookie = await login(await makeUser("noperm", noPermRole), ip(203));

  defaults = (await getState(adminCookie)).settings;
});

after(async () => {
  if (bannerRestore) await db.query("update banners set banner_url=? where id=?", [bannerRestore.url, bannerRestore.id]);
  await db.query("delete from homepage_settings");
  for (const row of backup) {
    await db.query("insert into homepage_settings (id,version,seo_title,seo_description,seo_keywords,hero_banner_id,content,created_at,updated_at) values (?,?,?,?,?,?,?,?,?)", [
      row.id, row.version, row.seo_title, row.seo_description, row.seo_keywords, row.hero_banner_id, JSON.stringify(row.content), row.created_at, row.updated_at,
    ]);
  }
  for (const id of cleanup.banners) await db.query("delete from banners where id=?", [id]);
  for (const id of cleanup.users) await db.query("delete from users where id=?", [id]);
  for (const id of cleanup.roles) {
    await db.query("delete from role_permissions where role_id=?", [id]);
    await db.query("delete from roles where id=?", [id]);
  }
  await db.query("delete from rate_limit_events where bucket like 'login:%'");
  await db.end();
});

test("every endpoint requires authentication", async () => {
  assert.equal((await fetch(API)).status, 401);
  assert.equal((await fetch(API, { method: "PUT", headers: jsonHeaders(), body: "{}" })).status, 401);
  assert.equal((await fetch(`${API}/publish`, { method: "POST" })).status, 401);
  assert.equal((await fetch(`${API}/draft`, { method: "DELETE" })).status, 401);
});

test("a user without the homepage-management permissions gets 403 everywhere", async (t) => {
  if (!noPermCookie) return t.skip("no role without homepage permissions available");
  assert.equal((await fetch(API, { headers: { cookie: noPermCookie } })).status, 403);
  assert.equal((await putDraft(noPermCookie, defaults)).status, 403);
  assert.equal((await publish(noPermCookie)).status, 403);
  assert.equal((await discard(noPermCookie)).status, 403);
});

test("with nothing saved the API returns the built-in defaults", async () => {
  const state = await getState(adminCookie);
  assert.equal(state.source, "defaults");
  assert.equal(state.has_draft, false);
  assert.equal(state.has_published, false);
  assert.equal(state.settings.sections.length, 10);
  assert.equal(section(state.settings, "why_choose").cards.length, 4);
  assert.equal(state.settings.hero.primary_label, "Book FREE Consultation");
  assert.ok(Array.isArray(state.banner_options) && Array.isArray(state.preview_cities));
});

test("publishing with no draft is a 409", async () => {
  assert.equal((await publish(adminCookie)).status, 409);
});

test("validation rejects unsafe or malformed input with 400", async () => {
  const bad = async (mutate, label) => {
    const body = clone(defaults);
    mutate(body);
    const res = await putDraft(adminCookie, body);
    assert.equal(res.status, 400, label);
  };

  await bad((b) => (b.hero.primary_url = "javascript:alert(1)"), "javascript: link");
  await bad((b) => (b.hero.secondary_url = "//evil.example"), "protocol-relative link");
  await bad((b) => (b.hero.primary_label = ""), "empty button label");
  await bad((b) => (b.sections = b.sections.slice(1)), "missing section");
  await bad((b) => (b.sections[1] = clone(b.sections[0])), "duplicate section");
  await bad((b) => (section(b, "doctors").limit = 0), "limit 0");
  await bad((b) => (section(b, "doctors").limit = 99), "limit above max");
  await bad((b) => (section(b, "specialized_care").limit = 12), "specialized care limit above grid");
  await bad((b) => (section(b, "why_choose").cards[0].icon_key = null), "card without any icon");
  await bad((b) => { const c = section(b, "why_choose").cards[0]; c.icon_key = null; c.icon = { type: "lucide", name: "NotARealIcon" }; }, "unknown lucide icon");
  await bad((b) => (section(b, "why_choose").cards[1].id = section(b, "why_choose").cards[0].id), "duplicate card id");
  await bad((b) => (section(b, "hospitals").bullets = ["a", "b", "c", "d", "e", "f", "g"]), "too many bullets");
  await bad((b) => (b.hero_banner_id = 99999999), "unknown banner");
  await bad((b) => { const c = section(b, "why_choose").cards[0]; c.icon_key = null; c.icon = { type: "custom", assetId: 99999999 }; }, "unknown custom icon asset");
  await bad((b) => (b.wordmark.primary = ""), "empty wordmark");
  assert.equal((await fetch(API, { method: "PUT", headers: jsonHeaders(adminCookie), body: "not json" })).status, 400);
});

test("an editor without 'publish' can save and discard drafts but not publish", async () => {
  const body = clone(defaults);
  body.hero.heading = `Editor draft ${RUN}`;
  assert.equal((await putDraft(editorCookie, body)).status, 200);
  assert.equal((await publish(editorCookie)).status, 403);
  const discarded = await discard(editorCookie);
  assert.equal(discarded.status, 200);
  assert.equal((await discarded.json()).has_draft, false);
});

test("draft -> preview -> publish: the live site only changes on publish", async () => {
  const marker = `ZzHeading${RUN}`;
  const body = clone(defaults);
  body.hero.heading = marker;
  body.hero.eyebrow = `ZzEyebrow ${RUN}`;
  body.wordmark = { primary: "ZZWORD", accent: "MARK" };
  body.seo_title = `ZZ SEO ${RUN}`;
  body.seo_description = "ZZ SEO description";
  // reorder: FAQ first; hide Blogs; a script-like heading must come out escaped
  const faq = body.sections.findIndex((s) => s.key === "faq");
  body.sections.unshift(body.sections.splice(faq, 1)[0]);
  section(body, "blogs").enabled = false;
  section(body, "locations").title = `<script>alert('x${RUN}')</script>`;

  const saved = await putDraft(adminCookie, body);
  assert.equal(saved.status, 200);
  const state = await saved.json();
  assert.equal(state.has_draft, true);
  assert.equal(state.draft_differs, true);

  // Not live yet.
  const beforePublish = await page("/");
  assert.equal(beforePublish.status, 200);
  assert.ok(!beforePublish.html.includes(marker), "draft must not be public");

  // Preview: admin sees the draft; anonymous and unprivileged users get a plain 404.
  const preview = await page("/preview/home", adminCookie);
  assert.equal(preview.status, 200);
  assert.ok(preview.html.includes(marker), "preview shows the draft");
  assert.ok(preview.html.includes("noindex"), "preview is noindex");
  assert.equal((await page("/preview/home")).status, 404);
  if (noPermCookie) assert.equal((await page("/preview/home", noPermCookie)).status, 404);
  assert.equal((await page("/preview/home?city=no-such-city", adminCookie)).status, 404);

  // Publish.
  const published = await publish(adminCookie);
  assert.equal(published.status, 200);
  const afterPublish = await published.json();
  assert.equal(afterPublish.has_draft, false);
  assert.equal(afterPublish.has_published, true);

  const live = await page("/");
  assert.ok(live.html.includes(marker), "published heading is live");
  assert.ok(live.html.includes(`ZzEyebrow ${RUN}`));
  assert.ok(live.html.includes("ZZWORD"), "wordmark is live in the header");
  assert.ok(live.html.includes(`<title>ZZ SEO ${RUN}</title>`), "homepage SEO title is live");
  assert.ok(live.html.includes("ZZ SEO description"));
  assert.ok(!live.html.includes('id="blogs-heading"'), "hidden section is gone");
  assert.ok(live.html.indexOf('id="faq-heading"') < live.html.indexOf('id="doctors-heading"'), "FAQ now renders before Doctors");
  assert.ok(!live.html.includes(`<script>alert('x${RUN}')`), "plain-text fields are escaped, never raw HTML");

  // The wordmark and copy also reach city pages (shared content, city-aware).
  const city = await page("/hyderabad");
  assert.equal(city.status, 200);
  assert.ok(city.html.includes("ZZWORD"));
  assert.ok(city.html.indexOf('id="faq-heading"') < city.html.indexOf('id="doctors-heading"') || !city.html.includes('id="doctors-heading"'));
});

test("{city} tokens and the nationwide/city split", async () => {
  const body = clone((await getState(adminCookie)).settings);
  section(body, "hospitals").city_eyebrow = `ZzCare in {city} ${RUN}`;
  body.hero.city_eyebrow = `ZzHero {city} ${RUN}`;
  body.hero.eyebrow = `ZzNation ${RUN}`;
  assert.equal((await putDraft(adminCookie, body)).status, 200);
  assert.equal((await publish(adminCookie)).status, 200);

  const nation = await page("/");
  assert.ok(nation.html.includes(`ZzNation ${RUN}`));
  assert.ok(!nation.html.includes(`ZzHero`), "city copy never shows on the nationwide homepage");

  const city = await page("/hyderabad");
  assert.ok(city.html.includes(`ZzHero Hyderabad ${RUN}`), "{city} -> the city name");
  assert.ok(city.html.includes(`ZzCare in Hyderabad ${RUN}`));
  assert.ok(!city.html.includes(`ZzNation`));
});

test("Why Choose Us: new cards, hidden cards and built-in cards", async () => {
  const body = clone((await getState(adminCookie)).settings);
  const why = section(body, "why_choose");
  why.cards[1].enabled = false;
  why.cards.push({ id: `zz-card-${RUN}`, title: `ZzCard ${RUN}`, description: "Own icon card", enabled: true, icon_key: null, icon: { type: "lucide", name: "HeartHandshake" } });
  assert.equal((await putDraft(adminCookie, body)).status, 200);
  assert.equal((await publish(adminCookie)).status, 200);

  const { html } = await page("/");
  assert.ok(html.includes(`ZzCard ${RUN}`), "new card renders");
  assert.ok(html.includes("Verified Specialists"), "built-in card still renders");
  assert.ok(!html.includes("Associated Hospitals</h3>"), "disabled card is hidden");
});

test("banner selection applies to the nationwide homepage only; the banner link makes the hero clickable", async (t) => {
  const existing = await db.query("select b.id, b.city_id, b.banner_image, b.banner_url, c.seo_url from banners b join cities c on c.id=b.city_id where b.status='active' order by b.id limit 1");
  const otherCity = (await db.query("select id, seo_url from cities where status='active' and id<>? limit 1", [existing[0]?.city_id ?? 0]))[0];
  if (!existing[0] || !otherCity) return t.skip("needs an active banner and a second active city");

  // A synthetic banner in a DIFFERENT city than the existing one (removed afterwards).
  const syntheticFile = `zz-${RUN}.jpg`;
  const created = await db.query("insert into banners (banner_name, banner_image, city_id, sorting_order, status) values (?,?,?,?,'active')", [`ZzBanner ${RUN}`, `/uploads/banners/${syntheticFile}`, otherCity.id, 999]);
  cleanup.banners.push(Number(created.insertId));

  const fileOf = (b) => b.banner_image.split("/").pop();
  const chosen = { id: Number(created.insertId), city_id: otherCity.id, banner_image: `/uploads/banners/${syntheticFile}`, banner_url: null, seo_url: otherCity.seo_url };
  const sibling = existing[0];

  const body = clone((await getState(adminCookie)).settings);
  body.hero_banner_id = chosen.id;
  assert.equal((await putDraft(adminCookie, body)).status, 200);
  assert.equal((await publish(adminCookie)).status, 200);

  const nation = await page("/");
  assert.ok(nation.html.includes(encodeURIComponent(fileOf(chosen))) || nation.html.includes(fileOf(chosen)), "nationwide hero uses the selected banner");
  assert.ok(!(nation.html.includes(fileOf(sibling)) && !nation.html.includes(fileOf(chosen))), "and not the other city's banner");

  const siblingCity = await page(`/${sibling.seo_url}`);
  assert.ok(siblingCity.html.includes(fileOf(sibling)), "a city homepage still uses its own city's banner");
  assert.ok(!siblingCity.html.includes(encodeURIComponent(fileOf(chosen))) && !siblingCity.html.includes(fileOf(chosen)), "the nationwide selection never leaks onto a city page");

  // Banner link: only rendered when set and safe.
  bannerRestore = { id: chosen.id, url: chosen.banner_url };
  await db.query("update banners set banner_url='/contact-us' where id=?", [chosen.id]);
  const linked = await page("/");
  assert.ok(/<a[^>]*href="\/contact-us"[^>]*class="[^"]*absolute inset-0/.test(linked.html) || /<a[^>]*class="[^"]*absolute inset-0[^"]*"[^>]*href="\/contact-us"/.test(linked.html), "hero background is a link");

  await db.query("update banners set banner_url='javascript:alert(1)' where id=?", [chosen.id]);
  const unsafe = await page("/");
  assert.ok(!unsafe.html.includes("javascript:alert(1)"), "an unsafe banner link is never rendered");

  // Selecting an inactive banner renders no unrelated image.
  await db.query("update banners set status='inactive' where id=?", [chosen.id]);
  try {
    const inactive = await page("/");
    assert.ok(!inactive.html.includes(fileOf(chosen)), "inactive selected banner shows no image");
    assert.ok(!inactive.html.includes(fileOf(sibling)), "and does not fall back to another city's banner");
  } finally {
    await db.query("update banners set status='active' where id=?", [chosen.id]);
  }
});

test("discarding a draft leaves the live homepage untouched", async () => {
  const live = await getState(adminCookie);
  const body = clone(live.settings);
  body.hero.heading = `Discard me ${RUN}`;
  assert.equal((await putDraft(adminCookie, body)).status, 200);
  const state = await (await discard(adminCookie)).json();
  assert.equal(state.has_draft, false);
  assert.notEqual(state.settings.hero.heading, `Discard me ${RUN}`);
  assert.ok(!(await page("/")).html.includes(`Discard me ${RUN}`));
});

test("with the stored copy removed the site falls back to the original default homepage", async () => {
  await db.query("delete from homepage_settings");
  const { status, html } = await page("/");
  assert.equal(status, 200);
  assert.ok(html.includes("Explore Care That Fits Your Needs"));
  assert.ok(html.includes("MEDIYA"));
  assert.ok(html.includes("Everything You Need to Know"));
});
