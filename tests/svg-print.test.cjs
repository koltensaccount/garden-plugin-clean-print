const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { findChrome } = require("./chrome.cjs");
const root = path.resolve(__dirname, "..");
const chrome = findChrome();

test("SVG print palette follows export paper and preview, preserving screen mode", async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ colorScheme: "light" });
    await page.setContent(`<style>body{background:#232322;color:white}main img{color-scheme:dark}</style><body class="theme-dark"><main class="content"><h1>SVG export</h1><img alt="lecture-clip-1.svg" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='50'%3E%3C/svg%3E"></main></body>`);
    await page.addStyleTag({ path: path.join(root, "styles/clean-print.css") });
    await page.evaluate(() => { window.print = () => { window.printReady = true; }; });
    await page.addScriptTag({ path: path.join(root, "assets/nav-tools.js") });
    await page.addScriptTag({ path: path.join(root, "assets/clean-print.js") });
    for (const [background, scheme] of [[true, "dark"], [false, "light"]]) {
      await page.locator("#dg-clean-print-control").click();
      if (!await page.locator(".dg-print-advanced").evaluate(e => e.open)) await page.locator(".dg-print-advanced summary").click();
      await page.locator("[name=themeBackground]").setChecked(background);
      await page.waitForFunction(s => {
        const frame = document.querySelector(".dg-print-preview iframe");
        const img = frame.contentDocument && frame.contentDocument.querySelector("main img");
        return img && frame.contentWindow.getComputedStyle(img).colorScheme === s;
      }, scheme);
      // Adaptive SVGs matching -clip- must never be double-inverted via data-dg-print-invert.
      assert.equal(await page.locator("main img").getAttribute("data-dg-print-invert"), null);
      await page.evaluate(() => { window.printReady = false; });
      await page.locator(".dg-print-submit").click();
      await page.waitForFunction(() => window.printReady);
      await page.emulateMedia({ media: "print" });
      assert.equal(await page.locator("main img").evaluate(e => getComputedStyle(e).colorScheme), scheme);
      assert.equal(await page.locator("main img").evaluate(e => getComputedStyle(e).filter), "none");
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), scheme);
      await page.emulateMedia({ media: "screen" });
      assert.equal(await page.locator("main img").evaluate(e => getComputedStyle(e).colorScheme), "dark");
    }
  } finally {
    await browser.close();
  }
});
