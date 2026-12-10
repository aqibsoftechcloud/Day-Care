// Many-to-many Speciality <-> Hospital and Treatment <-> Hospital (junction tables, same-city rule, legacy hospital_id mirror).
// Same conventions as the other integration suites: local server (BASE_URL), local DB, synthetic data removed afterwards.
// Usage: npm run test:hospitals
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

let db;
let cookie;
let city; // the city everything is created in
let otherCity; // a different city (cross-city rejection)
let languageId;
let parentSpecialityId;
let hospA, hospB, hospOther; // A and B are in `city`, hospOther is in `otherCity`
const PHONE_A = "+91 99999 00001";
const cleanup = { users: [], hospitals: [], specialities: [], treatments: [] };
const before_ = {};

async function api(method, url, fields = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await fetch(BASE + url, { method, headers: cookie ? { cookie } : {}, body: method === "GET" ? undefined : form });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
const page = async (p) => {
  const res = await fetch(BASE + p);
  return { status: res.status, html: await res.text() };
};
const q = (sql, params = []) => db.query(sql, params);
/** The hospital page's own speciality / treatment section (the site nav lists every slug, so only this section is a valid marker). */
const sectionOf = (html, id) => html.match(new RegExp(`<section[^>]*id="${id}"[^]*?</section>`))?.[0] ?? "";
const ids = async (table, col, id) => (await q(`select hospital_id from ${table} where ${col}=? order by hospital_id`, [id])).map((r) => Number(r.hospital_id));
const legacy = async (table, id) => (await q(`select hospital_id from ${table} where id=?`, [id]))[0].hospital_id;
const json = (list) => JSON.stringify(list);

async function makeHospital(name, cityId, phone = null) {
  const res = await q("insert into hospitals (hospital_name, city_id, seo_url, phone_number, status) values (?,?,?,?, 'active')", [name, cityId, `zz-hosp-${name.toLowerCase().replace(/\W+/g, "-")}-${RUN}`, phone]);
  cleanup.hospitals.push(Number(res.insertId));
  return { id: Number(res.insertId), name, seo: `zz-hosp-${name.toLowerCase().replace(/\W+/g, "-")}-${RUN}` };
}

before(async () => {
  db = await mariadb.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const role = (await q("select id from roles where name='Super Admin' limit 1"))[0].id;
  const email = `zz-hospitals-${RUN}@example.invalid`;
  const res = await q("insert into users (name,email,password,role_id,status) values (?,?,?,?,'active')", ["Hospitals test", email, bcrypt.hashSync(PASSWORD, 10), role]);
  cleanup.users.push(Number(res.insertId));
  const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.243" }, body: JSON.stringify({ email, password: PASSWORD }) });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];

  const cities = await q("select id, seo_url from cities where status='active' order by id limit 2");
  assert.ok(cities.length >= 2, "needs two active cities");
  [city, otherCity] = cities;
  languageId = (await q("select id from languages limit 1"))[0].id;
  parentSpecialityId = (await q("select id from specialities where status='active' limit 1"))[0].id;

  hospA = await makeHospital(`ZzAlpha ${RUN}`, city.id, PHONE_A);
  hospB = await makeHospital(`ZzBeta ${RUN}`, city.id);
  hospOther = await makeHospital(`ZzOther ${RUN}`, otherCity.id);

  // Snapshot of the existing (non-synthetic) data, to prove nothing is lost or changed.
  before_.specialities = Number((await q("select count(*) n from specialities"))[0].n);
  before_.treatments = Number((await q("select count(*) n from treatments"))[0].n);
  before_.doctorHospitals = JSON.stringify(await q("select doctor_id, hospital_id from doctor_hospitals order by doctor_id, hospital_id"));
  before_.legacySpecialities = JSON.stringify(await q("select id, hospital_id from specialities order by id"));
});

after(async () => {
  for (const id of cleanup.treatments) await q("delete from treatments where id=?", [id]);
  for (const id of cleanup.specialities) await q("delete from specialities where id=?", [id]);
  for (const id of cleanup.hospitals) await q("delete from hospitals where id=?", [id]);
  for (const id of cleanup.users) await q("delete from users where id=?", [id]);
  await q("delete from rate_limit_events where bucket like 'login:%'");
  await db.end();
});

test("migration backfill: every existing single-hospital assignment is in the junction tables (no duplicates, none lost)", async () => {
  const missingSpec = await q("select s.id from specialities s where s.hospital_id is not null and not exists (select 1 from speciality_hospitals j where j.speciality_id=s.id and j.hospital_id=s.hospital_id)");
  const missingTreat = await q("select t.id from treatments t where t.hospital_id is not null and not exists (select 1 from treatment_hospitals j where j.treatment_id=t.id and j.hospital_id=t.hospital_id)");
  assert.deepEqual(missingSpec, []);
  assert.deepEqual(missingTreat, []);
  // Primary keys are composite, so a duplicate pair is structurally impossible; assert it anyway.
  const dup = await q("select speciality_id, hospital_id, count(*) n from speciality_hospitals group by 1,2 having n>1");
  assert.deepEqual(dup, []);
});

const KINDS = [
  {
    label: "Speciality",
    table: "specialities",
    junction: "speciality_hospitals",
    col: "speciality_id",
    api: "/api/specialities",
    bodyKey: "speciality",
    create: (seo, extra = {}) => ({ speciality_name: `Zz Spec ${RUN}`, seo_url: seo, city_id: String(city.id), status: "active", ...extra }),
    detail: (seo) => `/${city.seo_url}/specialities/${seo}`,
    hospitalSection: "hospital-specialities-heading",
  },
  {
    label: "Treatment",
    table: "treatments",
    junction: "treatment_hospitals",
    col: "treatment_id",
    api: "/api/treatments",
    bodyKey: "treatment",
    create: (seo, extra = {}) => ({ speciality_id: String(parentSpecialityId), sub_speciality_name: `Zz Treat ${RUN}`, seo_url: seo, language_id: String(languageId), city_id: String(city.id), status: "active", ...extra }),
    detail: (seo) => `/${city.seo_url}/treatments/${seo}`,
    hospitalSection: "hospital-treatments-heading",
  },
];

for (const kind of KINDS) {
  test(`${kind.label}: assign to several hospitals, shown on the record, hospital pages and detail page; removal works`, async () => {
    const seo = `zz-${kind.table}-${RUN}`;
    const created = await api("POST", kind.api, kind.create(seo, { hospital_ids: json([hospA.id, hospB.id]) }));
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const rec = created.body[kind.bodyKey];
    cleanup[kind.table].push(rec.id);

    // API: new fields plus the legacy mirror.
    assert.deepEqual(rec.hospital_ids, [hospA.id, hospB.id].sort((a, b) => a - b));
    assert.deepEqual(rec.hospitals.map((h) => h.id).sort((a, b) => a - b), [hospA.id, hospB.id].sort((a, b) => a - b));
    assert.equal(rec.hospital_id, Math.min(hospA.id, hospB.id), "legacy hospital_id mirrors the first assigned hospital");
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), [hospA.id, hospB.id].sort((a, b) => a - b));
    assert.equal(Number(await legacy(kind.table, rec.id)), Math.min(hospA.id, hospB.id));

    // GET by id returns the same assignment.
    const got = await api("GET", `${kind.api}/${rec.id}`);
    assert.deepEqual(got.body[kind.bodyKey].hospital_ids, rec.hospital_ids);

    // Both hospital pages list it; the detail page lists both hospitals.
    for (const h of [hospA, hospB]) {
      const hp = await page(`/${city.seo_url}/hospitals/${h.seo}`);
      assert.equal(hp.status, 200);
      assert.ok(sectionOf(hp.html, kind.hospitalSection).includes(seo), `${kind.label} should be listed on ${h.name}'s page`);
    }
    const detail = await page(kind.detail(seo));
    assert.equal(detail.status, 200);
    assert.ok(detail.html.includes(hospA.name) && detail.html.includes(hospB.name), "both hospitals shown on the detail page");
    if (kind.label === "Speciality") {
      assert.ok(!detail.html.includes(`tel:${PHONE_A}`), "no call button when several hospitals are assigned");
    }

    // ?hospital_id= filter works through the junction.
    const filtered = await api("GET", `${kind.api}?hospital_id=${hospB.id}`);
    assert.ok(filtered.body[kind.table].some((r) => r.id === rec.id));

    // Remove one assignment: B drops it, A keeps it, legacy mirror stays on A (or the remaining one).
    const reduced = await api("PUT", `${kind.api}/${rec.id}`, { hospital_ids: json([hospA.id]) });
    assert.equal(reduced.status, 200, JSON.stringify(reduced.body));
    assert.deepEqual(reduced.body[kind.bodyKey].hospital_ids, [hospA.id]);
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), [hospA.id]);
    assert.equal(Number(await legacy(kind.table, rec.id)), hospA.id);
    const hpB = await page(`/${city.seo_url}/hospitals/${hospB.seo}`);
    assert.ok(!sectionOf(hpB.html, kind.hospitalSection).includes(seo), "removed hospital no longer lists the record");
    const hpA = await page(`/${city.seo_url}/hospitals/${hospA.seo}`);
    assert.ok(sectionOf(hpA.html, kind.hospitalSection).includes(seo), "remaining hospital still lists the record");
    if (kind.label === "Speciality") {
      const single = await page(kind.detail(seo));
      assert.ok(single.html.includes(`tel:${PHONE_A}`), "call button shown when exactly one hospital is assigned");
    }

    // Updating other fields leaves the assignment alone.
    const rename = await api("PUT", `${kind.api}/${rec.id}`, { meta_title: `Zz meta ${RUN}` });
    assert.equal(rename.status, 200);
    assert.deepEqual(rename.body[kind.bodyKey].hospital_ids, [hospA.id]);

    // Clear every assignment.
    const cleared = await api("PUT", `${kind.api}/${rec.id}`, { hospital_ids: "[]" });
    assert.equal(cleared.status, 200);
    assert.deepEqual(cleared.body[kind.bodyKey].hospital_ids, []);
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), []);
    assert.equal(await legacy(kind.table, rec.id), null);
    const none = await page(kind.detail(seo));
    assert.ok(!none.html.includes(hospA.name), "no hospital shown when none assigned");
  });

  test(`${kind.label}: a hospital from another city is rejected on create and update (nothing is written); unknown hospital is 404`, async () => {
    const seo = `zz-${kind.table}-xcity-${RUN}`;
    const bad = await api("POST", kind.api, kind.create(seo, { hospital_ids: json([hospA.id, hospOther.id]) }));
    assert.equal(bad.status, 400, JSON.stringify(bad.body));
    assert.match(bad.body.message, /does not belong to city/);
    assert.equal((await q(`select count(*) n from ${kind.table} where seo_url=?`, [seo]))[0].n, 0n, "nothing created");

    const unknown = await api("POST", kind.api, kind.create(seo, { hospital_ids: json([99999999]) }));
    assert.equal(unknown.status, 404);

    const created = await api("POST", kind.api, kind.create(seo, { hospital_ids: json([hospA.id]) }));
    assert.equal(created.status, 201);
    const rec = created.body[kind.bodyKey];
    cleanup[kind.table].push(rec.id);

    const upd = await api("PUT", `${kind.api}/${rec.id}`, { hospital_ids: json([hospOther.id]) });
    assert.equal(upd.status, 400);
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), [hospA.id], "assignment unchanged after a rejected update");

    // Moving the record to another city while it still has a hospital of the old city is also rejected.
    const move = await api("PUT", `${kind.api}/${rec.id}`, { city_id: String(otherCity.id) });
    assert.equal(move.status, 400);
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), [hospA.id]);
    // ...but moving it together with a hospital of the new city works.
    const moved = await api("PUT", `${kind.api}/${rec.id}`, { city_id: String(otherCity.id), hospital_ids: json([hospOther.id]) });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), [hospOther.id]);
  });

  test(`${kind.label}: legacy hospital_id / hospital still work and stay in sync with the junction`, async () => {
    const seo = `zz-${kind.table}-legacy-${RUN}`;
    const created = await api("POST", kind.api, kind.create(seo, { hospital_id: String(hospB.id) }));
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const rec = created.body[kind.bodyKey];
    cleanup[kind.table].push(rec.id);
    assert.deepEqual(rec.hospital_ids, [hospB.id]);
    assert.equal(rec.hospital_id, hospB.id);
    assert.equal(rec.hospital?.id, hospB.id, "legacy `hospital` object is still returned");
    assert.deepEqual(await ids(kind.junction, kind.col, rec.id), [hospB.id]);

    // Legacy replace: hospital_id switches the single hospital.
    const switched = await api("PUT", `${kind.api}/${rec.id}`, { hospital_id: String(hospA.id) });
    assert.equal(switched.status, 200, JSON.stringify(switched.body));
    assert.deepEqual(switched.body[kind.bodyKey].hospital_ids, [hospA.id]);
    assert.equal(switched.body[kind.bodyKey].hospital_id, hospA.id);

    // hospital_ids wins when both are sent.
    const both = await api("PUT", `${kind.api}/${rec.id}`, { hospital_id: String(hospA.id), hospital_ids: json([hospB.id]) });
    assert.deepEqual(both.body[kind.bodyKey].hospital_ids, [hospB.id]);

    // Legacy clear.
    if (kind.label === "Speciality") {
      const cleared = await api("PUT", `${kind.api}/${rec.id}`, { hospital_id: "" });
      assert.equal(cleared.status, 200);
      assert.deepEqual(cleared.body[kind.bodyKey].hospital_ids, []);
    }
  });
}

test("validation: malformed hospital_ids are rejected", async () => {
  const seo = `zz-bad-ids-${RUN}`;
  for (const bad of ["not json", '["a"]', "[0]", "[-1]", "{}"]) {
    const res = await api("POST", "/api/specialities", KINDS[0].create(seo, { hospital_ids: bad }));
    assert.equal(res.status, 400, `hospital_ids=${bad} -> ${res.status}`);
  }
  assert.equal((await q("select count(*) n from specialities where seo_url=?", [seo]))[0].n, 0n);
});

test("existing data is preserved: no existing speciality/treatment duplicated or lost, doctor-hospital links untouched", async () => {
  // Synthetic records are all removed in `after`; here compare what is NOT synthetic.
  const synthetic = (await q("select id from specialities where seo_url like ?", [`zz-%-${RUN}`])).length;
  const specialitiesNow = Number((await q("select count(*) n from specialities"))[0].n) - synthetic;
  assert.ok(specialitiesNow >= before_.specialities, "no existing speciality lost");
  const treatmentsNow = Number((await q("select count(*) n from treatments where seo_url like ?", [`zz-%-${RUN}`]))[0].n);
  assert.ok(Number((await q("select count(*) n from treatments"))[0].n) - treatmentsNow >= before_.treatments, "no existing treatment lost");
  assert.equal(JSON.stringify(await q("select doctor_id, hospital_id from doctor_hospitals order by doctor_id, hospital_id")), before_.doctorHospitals, "doctor_hospitals unchanged");

  // Pre-existing specialities keep their legacy hospital_id (only the synthetic ones were touched).
  const legacyNow = JSON.stringify(await q("select id, hospital_id from specialities where seo_url not like ? order by id", [`zz-%-${RUN}`]));
  const legacyBefore = JSON.stringify(JSON.parse(before_.legacySpecialities));
  assert.equal(legacyNow, legacyBefore, "existing speciality hospital_id values unchanged");
});

test("doctor associations: an existing hospital page still lists its doctors; public URLs of existing records still resolve", async () => {
  const withDoctors = (await q("select dh.hospital_id, h.seo_url, c.seo_url city_seo, d.doctor_name from doctor_hospitals dh join hospitals h on h.id=dh.hospital_id and h.status='active' join cities c on c.id=h.city_id join doctors d on d.id=dh.doctor_id and d.status='active' where h.seo_url not like 'zz-%' limit 1"))[0];
  if (withDoctors) {
    const hp = await page(`/${withDoctors.city_seo}/hospitals/${withDoctors.seo_url}`);
    assert.equal(hp.status, 200);
    assert.ok(hp.html.includes(withDoctors.doctor_name), "doctor still shown on the hospital page");
  }
  const existing = await q("select s.seo_url, c.seo_url city_seo from specialities s join cities c on c.id=s.city_id where s.status='active' and s.seo_url not like 'zz-%' limit 3");
  for (const e of existing) assert.equal((await page(`/${e.city_seo}/specialities/${e.seo_url}`)).status, 200);
});
