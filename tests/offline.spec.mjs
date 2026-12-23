import { test, expect } from "@playwright/test";

const APP = "http://127.0.0.1:8934/app/";
const FONT = "https://fonts.gstatic.com/s/test/latin.woff2";

test.beforeEach(async ({ context }) => {
  // Stand-ins for the CDNs; service worker requests go through the context's routes too.
  const cors = { "access-control-allow-origin": "*" };
  await context.route("https://cdnjs.cloudflare.com/**", (r) => r.fulfill({ body: "/* three */", contentType: "text/javascript", headers: cors }));
  await context.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ body: `/* cyrillic */\n@font-face{font-family:T;src:url(${FONT.replace("latin", "cyrillic")})}\n/* latin */\n@font-face{font-family:T;src:url(${FONT})}`, contentType: "text/css", headers: cors }));
  await context.route("https://fonts.gstatic.com/**", (r) => r.fulfill({ body: "font", contentType: "font/woff2", headers: cors }));
});

test("opens offline with the running game, fonts and three.js", async ({ page, context }) => {
  await page.goto(APP);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.locator('.team[data-t="0"] [data-add="3"]').click();
  const kept = await page.evaluate(async () => (await (await caches.open("skorboard-1")).keys()).map((r) => r.url));
  expect(kept).toEqual(expect.arrayContaining([APP, FONT, expect.stringContaining("three.min.js"), expect.stringContaining("fonts.googleapis.com")]));
  expect(kept.join()).not.toContain("cyrillic");

  await context.setOffline(true);
  await page.goto(APP + "?from=home");
  await expect(page.locator("#score0")).toHaveText("3");
  await page.goto(APP + "index.html");
  await expect(page.locator("#score0")).toHaveText("3");
  await context.setOffline(false);
});

test("the manifest and its icons are there", async ({ page, request }) => {
  await page.goto(APP);
  const m = await (await request.get(APP + (await page.locator('link[rel="manifest"]').getAttribute("href")))).json();
  for (const i of m.icons) expect((await request.get(APP + i.src)).status()).toBe(200);
});
