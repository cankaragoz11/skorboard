import { test, expect } from "@playwright/test";

const APP = "http://127.0.0.1:8934/app/";
test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "the crowd screen is a second window on a computer");
  await context.route(/^https:/, (r) => r.abort());
});

test("the crowd screen follows the score, fouls, names and clock", async ({ page }) => {
  const errors = [];
  await page.goto(APP);
  await page.locator('.team[data-t="0"] [data-add="3"]').click();
  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Seyirci ekranı" }).click();
  const screen = await opened;
  screen.on("pageerror", (e) => errors.push(String(e)));
  await expect(screen.locator("#wait")).toBeHidden();
  await expect(screen.locator("#s0")).toHaveText("3");
  await expect(screen.locator("#per")).toHaveText("1. periyot");
  await expect(screen.locator("#clock")).toHaveText("10:00");

  await page.locator("#name1").fill("<b>Şahinler</b>");
  await expect(screen.locator("#n1")).toHaveText("<b>Şahinler</b>");
  for (let i = 0; i < 5; i++) await page.locator('.team[data-t="1"] [data-foul="1"]').click();
  await expect(screen.locator("#b0")).toHaveClass(/on/);

  await page.locator("#go").click();
  await expect(screen.locator("#clock")).toHaveText("9:58", { timeout: 4000 });
  await expect(screen.locator("#shot")).toHaveText("22");
  await page.locator("#s14").click();
  await expect(screen.locator("#shot")).toHaveText("14");
  await page.locator("#go").click();
  const stopped = await page.locator("#clock").textContent();
  await expect(screen.locator("#clock")).toHaveText(stopped);
  expect(errors).toEqual([]);
});

test("it waits for a scoreboard, then survives its reload", async ({ page, context }) => {
  const screen = await context.newPage();
  await screen.goto(APP + "ekran.html");
  await expect(screen.locator("#wait")).toBeVisible();
  await page.goto(APP);
  await page.locator('.team[data-t="1"] [data-add="2"]').click();
  await expect(screen.locator("#wait")).toBeHidden();
  await page.reload();
  await page.locator('.team[data-t="1"] [data-add="2"]').click();
  await expect(screen.locator("#s1")).toHaveText("4");
});

test("the board fits common projector and TV shapes", async ({ page, context }) => {
  await page.goto(APP);
  await page.evaluate(() => { s.names = ["Uzun İsimli Takım", "Deplasman"]; s.score = [108, 112]; s.fouls = [5, 5]; s.clock = 754000; save(); render(); });
  const screen = await context.newPage();
  await screen.goto(APP + "ekran.html");
  await expect(screen.locator("#wait")).toBeHidden();
  // Courier New is as wide as the fallback fonts get, for when the web font cannot load.
  for (const led of ["", "Courier New"]) for (const [width, height] of [[1920, 1080], [1024, 768], [1280, 720], [800, 900]]) {
    await screen.setViewportSize({ width, height });
    await screen.evaluate((f) => { if (f) document.documentElement.style.setProperty("--f-led", `"${f}", "Liberation Mono", monospace`); }, led);
    const out = await screen.evaluate(() => [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((e) => e.id || e.className));
    expect(out, `${width}x${height}`).toEqual([]);
    const overlap = await screen.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); const range = (id) => { const x = document.createRange(); x.selectNodeContents(document.getElementById(id)); return x.getBoundingClientRect(); }; return range("s0").right > r(".mid").left || range("s1").left < r(".mid").right; });
    expect(overlap, `${width}x${height}`).toBe(false);
  }
});
