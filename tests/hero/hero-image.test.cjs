// Unit tests for the shared hero-image standard (lib/hero-image.ts). Run: npm run test:hero:unit
const test = require("node:test");
const assert = require("node:assert/strict");
const { HERO_IMAGE, HERO_IMAGE_GUIDANCE, isValidHeroImageUrl, toHeroImageSrc, checkHeroImageDimensions } = require("../../lib/hero-image.ts");

test("the standard is 1920 x 600 (16:5)", () => {
  assert.equal(HERO_IMAGE.width, 1920);
  assert.equal(HERO_IMAGE.height, 600);
  assert.equal(HERO_IMAGE.aspectLabel, "16:5");
  assert.equal(HERO_IMAGE.aspectRatio, 3.2);
  assert.match(HERO_IMAGE_GUIDANCE, /1920 × 600 px \(16:5\)/);
});

test("isValidHeroImageUrl accepts normal https image links", () => {
  for (const url of ["https://cdn.example.com/hero.jpg", "https://images.example.org/a/b/c.webp?w=1920&q=80", "https://example.co.in/x"]) {
    assert.equal(isValidHeroImageUrl(url), true, url);
  }
});

test("isValidHeroImageUrl rejects unsafe or non-public URLs", () => {
  for (const url of [
    "http://example.com/a.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "//example.com/a.jpg",
    "/uploads/x.jpg",
    "https://localhost/a.jpg",
    "https://app.localhost/a.jpg",
    "https://127.0.0.1/a.jpg",
    "https://10.0.0.5/a.jpg",
    "https://[::1]/a.jpg",
    "https://user:pw@example.com/a.jpg",
    "https://intranet/a.jpg",
    "https://printer.local/a.jpg",
    "https://db.internal/a.jpg",
    "not a url",
    "",
  ]) {
    assert.equal(isValidHeroImageUrl(url), false, url);
  }
});

test("toHeroImageSrc accepts upload paths and valid https URLs only", () => {
  assert.equal(toHeroImageSrc("/uploads/banners/a.jpg"), "/uploads/banners/a.jpg");
  assert.equal(toHeroImageSrc("  /uploads/banners/a.jpg "), "/uploads/banners/a.jpg");
  assert.equal(toHeroImageSrc("https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg");
  for (const bad of [null, undefined, "", "   ", "//evil.example/x.jpg", "http://example.com/a.jpg", "javascript:alert(1)", "uploads/a.jpg", "https://127.0.0.1/a.jpg"]) {
    assert.equal(toHeroImageSrc(bad), null, String(bad));
  }
});

test("checkHeroImageDimensions: the standard size is fine; others warn (never error)", () => {
  assert.deepEqual(checkHeroImageDimensions(1920, 600), { level: "ok", message: null });
  assert.equal(checkHeroImageDimensions(2400, 750).level, "ok", "same ratio at a larger size");
  assert.equal(checkHeroImageDimensions(1920, 640).level, "ok", "within the 12% tolerance");

  const square = checkHeroImageDimensions(1200, 1200);
  assert.equal(square.level, "warn");
  assert.match(square.message, /1200 × 1200 px/);
  assert.match(square.message, /1920 × 600 px \(16:5\)/);
  assert.match(square.message, /cropped/);

  const small = checkHeroImageDimensions(960, 300);
  assert.equal(small.level, "warn", "right ratio but too narrow");
  assert.match(small.message, /narrower than 1280/);

  assert.deepEqual(checkHeroImageDimensions(0, 0), { level: "ok", message: null }, "unknown size is not a warning");
});
