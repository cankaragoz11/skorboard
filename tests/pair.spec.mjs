// A crowd screen on another device: two separate browser contexts stand in for the two devices, and each
// one's "camera" shows what is on the other's display. The QR codes and the connection are real.
import { test, expect } from "@playwright/test";

const APP = "http://127.0.0.1:8934/app/";
// Without a real camera permission Chromium hides local addresses behind mDNS names, which CI machines may not resolve.
test.use({ launchOptions: { args: ["--disable-features=WebRtcHideLocalIpsWithMdns"] } });
test.describe.configure({ timeout: 40000 });

/** A device whose camera sees whatever `see(page, picture)` last put in front of it. */
async function device(browser, options = {}) {
  const context = await browser.newContext({ locale: "tr-TR", reducedMotion: "reduce", serviceWorkers: "block", ...options });
  await context.route(/^https:/, (r) => r.abort());
  await context.addInitScript(() => {
    const view = document.createElement("canvas"); view.width = 1280; view.height = 720;
    const c = view.getContext("2d"); let picture = null;
    const paint = () => { c.fillStyle = "#777"; c.fillRect(0, 0, 1280, 720); if (picture) c.drawImage(picture, 400, 130, 460, 460); };
    setInterval(paint, 80); paint();
    window.__see = (src) => { const i = new Image(); i.onload = () => { picture = i; }; i.src = src; };
    window.__cams = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      if (window.__denied) throw new DOMException("no", "NotAllowedError");
      const s = view.captureStream(12); window.__cams++;
      const stop = s.getTracks()[0].stop.bind(s.getTracks()[0]);
      s.getTracks()[0].stop = () => { window.__cams--; stop(); };
      return s;
    };
  });
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  return page;
}
const picture = (page, id) => page.waitForFunction((id) => { const c = document.getElementById(id); return c.width > 100 && c.offsetWidth && c.toDataURL(); }, id).then((h) => h.jsonValue());
const see = (page, src) => page.evaluate((s) => window.__see(s), src);

async function connect(phone, screen) {
  await screen.goto(APP);
  await screen.locator("#setBtn").click();
  await screen.getByRole("button", { name: "Bu cihazı seyirci ekranı yap" }).click();
  await screen.waitForURL(/ekran\.html#telefon$/);
  await phone.goto(APP);
  await phone.locator("#setBtn").click();
  await phone.getByRole("button", { name: "Başka cihazdaki ekrana bağlan" }).click();
  await see(phone, await picture(screen, "code"));
  await see(screen, await picture(phone, "pairCode"));
  await expect(screen.locator("#pair")).toBeHidden({ timeout: 15000 });
  await expect(phone.locator("#pair")).not.toHaveClass(/on/);
}

test("a phone runs the board on another device", async ({ browser }, { project }) => {
  const { viewport, isMobile, hasTouch, userAgent, deviceScaleFactor } = project.use;
  const phone = await device(browser, { viewport, isMobile, hasTouch, userAgent, deviceScaleFactor }), screen = await device(browser);
  await connect(phone, screen);
  expect(await phone.evaluate(() => window.__cams)).toBe(0); // both cameras are off again
  expect(await screen.evaluate(() => window.__cams)).toBe(0);

  await phone.locator('.team[data-t="0"] [data-add="3"]').click();
  await expect(screen.locator("#s0")).toHaveText("3");
  await phone.evaluate(() => { s.names = ["<b>Kartallar</b>", "Deplasman"]; save(); render(); });
  await expect(screen.locator("#n0")).toHaveText("<b>Kartallar</b>");
  await phone.evaluate(() => (document.getElementById("mgo").offsetWidth ? document.getElementById("mgo") : document.getElementById("go")).click());
  await expect(screen.locator("#clock")).toHaveText("9:58", { timeout: 4000 });

  await phone.locator("#setBtn").click();
  await expect(phone.locator("#pairCount")).toHaveText("1 ekran bağlı");
  await phone.getByRole("button", { name: "Bağlantıyı kes" }).click();
  await expect(phone.locator("#pairOn")).toBeHidden();
  expect([...phone.errors, ...screen.errors]).toEqual([]);
});

test("the two devices' clocks may differ", async ({ browser }, { project }) => {
  test.skip(project.name === "phone", "nothing on it depends on the screen size");
  const phone = await device(browser), screen = await device(browser);
  await phone.addInitScript(() => { const real = Date.now; Date.now = () => real() + 90000; });
  await connect(phone, screen);
  await phone.locator("#go").click();
  await expect(screen.locator("#clock")).toHaveText("9:58", { timeout: 4000 });
});

test("other codes are refused, and closing the window turns the camera off", async ({ browser }, { project }) => {
  test.skip(project.name === "phone", "nothing on it depends on the screen size");
  const phone = await device(browser);
  await phone.goto(APP);
  await phone.locator("#setBtn").click();
  await phone.locator("#pairOpen").click();
  await expect(phone.locator("#pairMsg")).toHaveText("Kod aranıyor");
  await see(phone, await phone.evaluate(() => { const c = document.createElement("canvas"); Pair.draw(c, "https://example.com/"); return c.toDataURL(); }));
  await expect(phone.locator("#pairMsg")).toHaveText("Bu bir Skorboard ekran kodu değil");
  await phone.keyboard.press("Escape");
  await expect(phone.locator("#pair")).not.toHaveClass(/on/);
  await expect.poll(() => phone.evaluate(() => window.__cams)).toBe(0);

  const bad = await phone.evaluate(async () => {
    const good = (await Pair.offer()).text, p = good.split("~");
    const with_ = (i, v) => p.map((x, j) => (j === i ? v : x)).join("~");
    return [Pair.unpack(good, "offer") !== null, ...[
      good.replace("~o~", "~a~"), with_(2, "ab\r\na=x"), with_(3, "short"), with_(4, "x"), with_(5, "evil.example|80"),
      with_(5, "10.0.0.1|99999"), with_(5, "10.0.0.1|80\r\na=x"), good + "~x", "",
    ].map((x) => Pair.unpack(x, "offer"))];
  });
  expect(bad).toEqual([true, ...Array(9).fill(null)]);
});

test("without a camera permission it says what to do", async ({ browser }, { project }) => {
  test.skip(project.name === "phone", "nothing on it depends on the screen size");
  const screen = await device(browser, { locale: "en-US" });
  await screen.addInitScript(() => { window.__denied = true; });
  await screen.goto(APP + "ekran.html#telefon");
  await expect(screen.locator("#msg")).toContainText("Camera access was not allowed");
  await screen.evaluate(() => { window.__denied = false; });
  await screen.getByRole("button", { name: "Try again" }).click();
  await expect(screen.locator("#msg")).toHaveText("Waiting for the phone");
  await screen.getByRole("button", { name: "Cancel" }).click();
  await screen.waitForURL(APP);
});

test("QR codes of every size can be read back", async ({ browser }, { project }) => {
  test.skip(project.name === "phone", "nothing on it depends on the screen size");
  const page = await device(browser);
  await page.goto(APP + "ekran.html");
  await page.addScriptTag({ url: APP + "pair.js" });
  await page.addScriptTag({ url: APP + "vendor/jsqr.js" });
  const result = await page.evaluate(() => {
    const versions = new Set(), bad = [];
    for (let n = 1; n <= 412; n += 3) {
      const text = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 37 + n * 11) % 90))).join("");
      const c = document.createElement("canvas"); Pair.draw(c, text);
      versions.add((Pair.qr(text).length - 17) / 4);
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      if (jsQR(d.data, d.width, d.height)?.data !== text) bad.push(n);
    }
    return { versions: versions.size, bad };
  });
  expect(result).toEqual({ versions: 15, bad: [] });
});
