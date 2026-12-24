import { test, expect } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";

const APP = pathToFileURL(fileURLToPath(new URL("../app/index.html", import.meta.url))).href;
let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route(/^https?:/, (r) => r.abort());
  await page.goto(APP);
});
test.afterEach(() => expect(errors).toEqual([]));

const settings = async (page, act) => {
  await page.locator("#setBtn").click();
  await act();
  await page.locator("#setClose").click();
};
const lockOn = (page) => settings(page, () => page.getByRole("switch", { name: "Dokunma kilidi" }).click());

test("without the lock one tap changes the period", async ({ page }) => {
  await page.locator("#go").click();
  await page.locator("#qp").click();
  await expect(page.locator("#q")).toHaveText("2");
});

test("the lock asks for a second tap while the clock runs", async ({ page }) => {
  await lockOn(page);
  await page.locator("#go").click();
  await page.locator('.team[data-t="0"] [data-foul="1"]').click();
  await page.locator('.team[data-t="0"] [data-add="2"]').click();
  await expect(page.locator("#score0")).toHaveText("2");

  await page.locator("#qp").click();
  await expect(page.locator("#toastMsg")).toHaveText("Saat işliyor. Emin misin? Bir daha dokun");
  await expect(page.locator("#q")).toHaveText("1");
  await expect(page.locator("#fouls0")).toHaveText("1");
  await expect(page.locator("#go")).toHaveText("Durdur");

  // A different button starts over, and so does waiting.
  await page.locator("#m60").click();
  expect(await page.evaluate(() => s.clock)).toBeGreaterThan(590000);
  await expect(page.locator(".arm")).toHaveCount(0, { timeout: 4000 });
  await page.locator("#m60").click();
  expect(await page.evaluate(() => s.clock)).toBeGreaterThan(590000);
  // The second tap works, and more taps in a row keep working.
  await page.locator("#m60").click();
  await page.locator("#m60").click();
  expect(await page.evaluate(() => s.clock)).toBeLessThan(480001);

  await page.locator("#qp").click();
  await page.locator("#qp").click();
  await expect(page.locator("#q")).toHaveText("2");
});

test("the lock leaves a stopped clock alone and is remembered", async ({ page }) => {
  await lockOn(page);
  await page.reload();
  await expect(page.locator("#guardSw")).toHaveAttribute("aria-checked", "true");
  await page.locator("#qp").click();
  await expect(page.locator("#q")).toHaveText("2");
});

test("high contrast: every text on the board reaches 7:1", async ({ page }) => {
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await settings(page, () => page.locator('[data-theme-v="contrast"]').click());
    await page.waitForTimeout(400);
    for (const run of [false, true]) {
      if (run) await page.locator("#go").click();
      const low = await page.evaluate(() => {
        const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return cv.getImageData(0, 0, 1, 1).data; };
        const lum = (c) => [0.2126, 0.7152, 0.0722].reduce((a, w, i) => { const v = c[i] / 255; return a + w * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
        const out = [];
        for (const el of document.querySelectorAll(".top *, .board *")) {
          const text = el.tagName === "INPUT" ? el.value : [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join("").trim();
          const st = getComputedStyle(el);
          if (!text || !el.offsetWidth || st.visibility === "hidden" || el.closest(".poss,:disabled")) continue;
          let bg = el;
          while (bg.parentElement && rgba(getComputedStyle(bg).backgroundColor)[3] === 0) bg = bg.parentElement;
          const [a, b] = [lum(rgba(st.color)), lum(rgba(getComputedStyle(bg).backgroundColor))].sort((x, y) => y - x);
          const ratio = (a + 0.05) / (b + 0.05);
          if (ratio < 7) out.push(`${text} ${ratio.toFixed(1)}`);
        }
        return out;
      });
      expect(low, `${scheme}, running: ${run}`).toEqual([]);
      if (run) await page.locator("#go").click();
    }
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "contrast");
});

test("board buttons are tall enough on a phone", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 820, "phone only");
  for (const width of [320, 360, 412]) {
    await page.setViewportSize({ width, height: 800 });
    const small = await page.locator(".board button:not(.sw)").evaluateAll((all) => all.filter((b) => b.offsetWidth && b.offsetHeight < 48).map((b) => b.id || b.textContent));
    expect(small, `${width}px`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBeLessThanOrEqual(0);
  }
});
