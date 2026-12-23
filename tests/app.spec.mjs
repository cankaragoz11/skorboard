import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const APP = pathToFileURL(fileURLToPath(new URL("../app/index.html", import.meta.url))).href;

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // The 3D scenes are off with reduced motion; the tests do not need the network.
  await page.route(/^https?:/, (r) => r.abort());
  await page.goto(APP);
});
test.afterEach(() => expect(errors).toEqual([]));

const view = async (page, name) => {
  const tab = page.getByRole("tab", { name });
  if (await tab.isVisible()) await tab.click();
};
const score = (page, team, points) => page.locator(`.team[data-t="${team}"] [data-add="${points}"]`).click();
const finish = async (page) => {
  await view(page, "Skor");
  await page.getByRole("button", { name: "Maçı sıfırla" }).click();
  await page.getByRole("button", { name: "Kaydet, sıfırla" }).click();
};

test("points, undo and quarters", async ({ page }) => {
  await score(page, 0, 3);
  await score(page, 1, 2);
  await expect(page.locator("#score0")).toHaveText("3");
  await page.getByRole("button", { name: "Geri al" }).click();
  await expect(page.locator("#score1")).toHaveText("0");
  await page.getByRole("button", { name: "Sonraki periyot" }).click();
  await expect(page.locator("#q")).toHaveText("2");
});

test("a finished game is saved with its quarter scores", async ({ page }) => {
  await page.locator("#name0").fill("Kartallar");
  await score(page, 0, 3);
  await page.getByRole("button", { name: "Sonraki periyot" }).click();
  await score(page, 0, 2);
  await score(page, 1, 1);
  await finish(page);
  await expect(page.locator("#score0")).toHaveText("0");
  await expect(page.locator("#q")).toHaveText("1");

  await page.reload();
  await page.getByRole("button", { name: "Geçmiş" }).click();
  const game = page.locator(".game");
  await expect(game).toHaveCount(1);
  await game.getByRole("button").first().click();
  await expect(game.locator(".gtab").first().locator("tr.h")).toHaveText("Kartallar325");
  await expect(game.locator(".gtab").first().locator("tr.a")).toHaveText("Deplasman011");

  await page.getByRole("button", { name: "Maçı sil" }).click();
  await page.getByRole("button", { name: "Emin misin? Sil" }).click();
  await expect(game).toHaveCount(0);
});

test("the roster of an old game comes back with zeroed stats", async ({ page }) => {
  await view(page, "Oyuncular");
  const card = page.locator(".pcard").first();
  await card.getByRole("button", { name: "Oyuncuyu düzenle" }).click();
  await card.getByLabel("Oyuncu adı").fill('Can <b>"5"</b>');
  await card.getByLabel("Forma numarası").fill("7");
  await card.locator('[data-pts="2"]').click();
  await finish(page);

  // While a game is being played the roster is left alone.
  await score(page, 0, 1);
  await page.getByRole("button", { name: "Geçmiş" }).click();
  await expect(page.locator(".gtab").nth(1)).toContainText('#7 Can <b>"5"</b>');
  await page.getByRole("button", { name: "Kadroyu yükle" }).click();
  await expect(page.locator("#toast")).toContainText("Önce süren maçı sıfırla");
  await page.keyboard.press("Escape");
  await expect(page.locator("#hist")).toBeHidden();

  await page.locator("#undoBtn").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Maçı sıfırla" }).click();
  await page.getByRole("button", { name: "Kaydetme" }).click();
  await page.getByRole("button", { name: "Geçmiş" }).click();
  await page.getByRole("button", { name: "Kadroyu yükle" }).click();
  await expect(card.locator(".nmtxt")).toHaveText('Can <b>"5"</b>');
  await expect(card.locator(".jersey")).toHaveText("7");
  await expect(card.locator('[data-v="pts"]')).toHaveText("0");
});

test("score image and player table download", async ({ page, isMobile }) => {
  // Phones open the share menu instead; without one the file is downloaded.
  if (isMobile) await page.evaluate(() => { navigator.canShare = () => false; });
  await view(page, "Oyuncular");
  const card = page.locator(".pcard").first();
  await card.getByRole("button", { name: "Oyuncuyu düzenle" }).click();
  await card.getByLabel("Oyuncu adı").fill("=1+1;x");
  await card.locator('[data-pts="1"]').click();
  await finish(page);
  await page.getByRole("button", { name: "Geçmiş" }).click();

  let wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Excel tablosu" }).click();
  let file = await wait;
  expect(file.suggestedFilename()).toMatch(/^skorboard-\d{4}-\d\d-\d\d-Ev_Sahibi-Deplasman\.csv$/);
  const csv = await readFile(await file.path(), "utf8");
  expect(csv.startsWith("\ufeffTakım;No;Oyuncu;Sayı;Asist")).toBe(true);
  // A name that looks like a formula stays text in Excel.
  expect(csv).toContain(`Ev Sahibi;;"'=1+1;x";1;0`);

  wait = page.waitForEvent("download");
  await page.locator(".game").getByRole("button", { name: "Skor görseli" }).click();
  file = await wait;
  const png = await readFile(await file.path());
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1350);
});

test("holding a points button records a miss and shows percentages", async ({ page }) => {
  await view(page, "Oyuncular");
  const card = page.locator(".pcard").first(), two = card.locator('[data-pts="2"]'), shoot = card.locator(".shoot");
  await two.click();
  await expect(shoot).toBeHidden(); // made shots alone would always read 100%
  await page.waitForTimeout(450);
  await two.click({ delay: 600 });
  await expect(shoot).toHaveText("2S 1/2 · saha içi %50");
  await expect(card.locator('[data-v="pts"]')).toHaveText("2");
  await expect(page.locator("#mv0")).toHaveText("2");
  await page.getByRole("button", { name: "Geri al" }).click();
  await expect(shoot).toBeHidden();

  await card.getByRole("button", { name: "Oyuncuyu düzenle" }).click();
  await card.getByRole("button", { name: "3'lük" }).click();
  await card.getByRole("button", { name: "Serbest atış" }).click();
  await expect(shoot).toHaveText("2S 1/1 · 3S 0/1 · SA 0/1 · saha içi %50");
  await card.getByRole("button", { name: "2 sayı" }).click();
  await expect(shoot).toHaveText("3S 0/1 · SA 0/1 · saha içi %0");
  await expect(page.locator("#mv0")).toHaveText("0");
});

test("a double tap takes back the points and the made shot", async ({ page }) => {
  await view(page, "Oyuncular");
  const card = page.locator(".pcard").first(), two = card.locator('[data-pts="2"]');
  await two.click();
  await page.waitForTimeout(450);
  await two.click();
  await two.click();
  await expect(card.locator('[data-v="pts"]')).toHaveText("0");
  expect(await page.evaluate(() => Object.values(players)[0].m2)).toBe(0);
});

test("every text has an English version", async ({ page }) => {
  const source = await readFile(fileURLToPath(new URL("../src/skorboard.html", import.meta.url)), "utf8");
  // Every string literal in the first argument of say(...), also in "a ? b : c", but not the compared ones.
  const used = [...source.matchAll(/\bsay\(((?:"(?:[^"\\]|\\.)*"|[^"(){}])*)/g)]
    .flatMap((m) => [...m[1].matchAll(/(===)?("(?:[^"\\]|\\.)*")/g)])
    .filter((m) => !m[1]).map((m) => JSON.parse(m[2]));
  expect(used.length).toBeGreaterThan(80);
  const missing = await page.evaluate((keys) => {
    const placeholders = (v) => (v.match(/\{\w+\}/g) || []).sort().join();
    return [...keys.filter((k) => !(k in EN)), ...Object.keys(EN).filter((k) => placeholders(k) !== placeholders(EN[k]))];
  }, [...new Set(used)]);
  expect(missing).toEqual([]);
});

test("English: no Turkish left on any screen, and back again", async ({ page }) => {
  const turkish = () => page.evaluate(() => {
    const words = /[çğışöüÇĞİŞÖÜ]|\b(sayi|faul|mola|hücum|takim|oyuncu|kapat|periyot)\b/i;
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest("script,style,[lang=tr]")) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim());
      for (const v of [...own, el.getAttribute("aria-label"), el.title, el.placeholder, el.value]) if (v && words.test(v)) out.push(v);
    }
    return out;
  });
  await page.getByRole("button", { name: "Ayarlar" }).click();
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#name0")).toHaveValue("Home");
  for (const rule of ["NBA", "4×8", "3x3", "FIBA"]) {
    await page.getByRole("button", { name: rule, exact: true }).click();
    expect(await turkish(), rule).toEqual([]);
  }
  await page.getByRole("button", { name: "Close" }).click();
  await view(page, "Players");
  const card = page.locator(".pcard").first();
  await card.locator('[data-pts="2"]').click();
  await card.getByRole("button", { name: "Edit player" }).click();
  await card.getByRole("button", { name: "3-pointer" }).click();
  await expect(card.locator(".shoot")).toHaveText("2P 1/1 · 3P 0/1 · FG 50%");
  await expect(page.locator("#toastMsg")).toHaveText("Player 1 3-pointer missed");
  expect(await turkish()).toEqual([]);
  expect(await page.evaluate(() => summary())).toContain("Player 1: 2 pts (2P 1/1 · 3P 0/1 · FG 50%)");
  await view(page, "Score");
  await page.getByRole("button", { name: "Reset game" }).click();
  expect(await turkish()).toEqual([]);
  await page.getByRole("button", { name: "Save & reset" }).click();
  await page.getByRole("button", { name: "History" }).click();
  expect(await turkish()).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.reload();
  await expect(page.locator("#go")).toHaveText("Start");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Türkçe" }).click();
  await expect(page.locator("#go")).toHaveText("Başlat");
  await expect(page.locator("#setTitle")).toHaveText("Ayarlar");
  await expect(page.locator("#name0")).toHaveValue("Ev Sahibi");
  await expect(page.locator("#name0")).toHaveAttribute("aria-label", "Ev sahibi takım adı");
});

test.describe("first visit with an English browser", () => {
  test.use({ locale: "en-US" });
  test("starts in English, but people who used it before keep Turkish", async ({ page }) => {
    await expect(page.locator("#go")).toHaveText("Start");
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("skorboard-v1", JSON.stringify({ score: [2, 0] })); });
    await page.reload();
    await expect(page.locator("#go")).toHaveText("Başlat");
  });
});

test("the claude.ai copy saves files through the host", async ({ page }) => {
  await page.evaluate(() => {
    window.claude = { use: async (n) => (n === "downloads" ? { save: async (f) => { window.saved = f.filename; } } : null) };
  });
  await view(page, "Oyuncular");
  await page.locator("#cardBtn").click();
  await expect.poll(() => page.evaluate(() => window.saved), { timeout: 12000 }).toMatch(/^skorboard-.*\.png$/);
  await expect(page.locator("#toast")).toContainText("Görsel indirildi");
});

test("a game started in an older version still opens", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("skorboard-v1", JSON.stringify({ score: [40, 38], q: 3 })));
  await page.reload();
  await page.getByRole("button", { name: "Sonraki periyot" }).click();
  await finish(page);
  await page.getByRole("button", { name: "Geçmiş" }).click();
  // The game just saved is already open; its quarter scores are unknown, so only the total shows.
  await expect(page.locator(".gtab").first().locator("tr.h")).toHaveText("Ev Sahibi40");
});

test("the clock card fits small phones", async ({ page }) => {
  for (const width of [340, 375, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const over = await page.evaluate(() => {
      const right = document.querySelector(".center").getBoundingClientRect().right;
      return [...document.querySelectorAll(".center *")].filter((e) => e.getBoundingClientRect().right > right).map((e) => e.id || e.className);
    });
    expect(over, `${width}px`).toEqual([]);
  }
});

test("nothing is wider than the screen", async ({ page }) => {
  await score(page, 0, 2);
  await page.getByRole("button", { name: "Maçı sıfırla" }).click();
  const width = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await width()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Kaydet, sıfırla" }).click();
  await page.getByRole("button", { name: "Geçmiş" }).click();
  expect(await width()).toBeLessThanOrEqual(0);
});
