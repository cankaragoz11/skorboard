import { test, expect } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";

const APP = pathToFileURL(fileURLToPath(new URL("../app/index.html", import.meta.url))).href;
let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route(/^https?:/, (r) => r.abort());
  // Count the tones by pitch: 440 Hz is the horn, 880 Hz the last-seconds beep.
  await page.addInitScript(() => {
    window.tones = [];
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (v, t) { this.first ??= v; return set.call(this, v, t); };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { window.tones.push(Math.round(this.frequency.first ?? this.frequency.value)); return start.apply(this, a); };
  });
  await page.goto(APP);
});
test.afterEach(() => expect(errors).toEqual([]));

const near = (page, clock, shot = 24000) => page.evaluate(([c, h]) => { s.clock = c; s.shot = h; render(); }, [clock, shot]);
const count = (page, hz) => page.evaluate((f) => tones.filter((x) => x === f).length, hz);
const setting = async (page, name) => {
  await page.locator("#setBtn").click();
  await page.getByRole("switch", { name }).click();
  await page.locator("#setClose").click();
};

test("the horn sounds at zero and can be turned off on its own", async ({ page }) => {
  await near(page, 200);
  await page.locator("#go").click();
  await expect(page.locator("#clock")).toHaveText("0.0");
  await expect.poll(() => count(page, 440)).toBe(1);

  await setting(page, "Süre bitince korna");
  await near(page, 200);
  await page.locator("#go").click();
  await expect(page.locator("#go")).toHaveText("Başlat");
  await expect(page.locator("#clock")).toHaveText("0.0");
  expect(await count(page, 440)).toBe(1);
  await page.reload();
  await expect(page.locator("#hornSw")).toHaveAttribute("aria-checked", "false");
});

test("last-seconds beeps are off until asked for, then once per second", async ({ page }) => {
  await near(page, 2300);
  await page.locator("#go").click();
  await expect(page.locator("#clock")).toHaveText("0.0", { timeout: 5000 });
  expect(await count(page, 880)).toBe(0);

  await setting(page, "Son 5 saniyede bip");
  await page.evaluate(() => { tones.length = 0; });
  await near(page, 60000, 2300);
  await page.locator("#go").click();
  await expect(page.locator("#shot")).toHaveText("0", { timeout: 5000 });
  await expect.poll(() => count(page, 880)).toBe(2);
});

test("the volume choice is kept", async ({ page }) => {
  await page.locator("#setBtn").click();
  await page.locator('[data-vol="high"]').click();
  await page.reload();
  await expect(page.locator('[data-vol="high"]')).toHaveAttribute("aria-pressed", "true");
});

test("a reload during play keeps the clock", async ({ page }) => {
  await near(page, 300000);
  await page.locator("#go").click();
  await page.waitForTimeout(1300);
  await page.reload();
  const ms = await page.evaluate(() => s.clock);
  expect(ms).toBeLessThan(299000);
  expect(ms).toBeGreaterThan(290000);
});

test("time and the horn go on while the tab is hidden", async ({ page }) => {
  await near(page, 900);
  await page.locator("#go").click();
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; // hidden tabs get no frames
    Object.defineProperty(document, "hidden", { value: true });
  });
  await expect(page.locator("#clock")).toHaveText("0.0");
  await expect.poll(() => count(page, 440)).toBe(1);
});
