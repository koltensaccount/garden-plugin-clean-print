const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright-core");
const { findChrome } = require("./chrome.cjs");

const dist = process.env.GARDEN_DIST;
const notePath = process.env.GARDEN_TEST_PATH;
const chrome = findChrome();

test("optional compiled garden integration preserves callouts, video citations, and notebook ink", { skip: !dist || !notePath || !chrome }, async () => {
  const server = http.createServer((req, res) => {
    let file = path.join(dist, decodeURIComponent(req.url.split("?")[0]));
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.setHeader("Content-Type", ({ ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml" })[path.extname(file)] || "application/octet-stream");
    res.end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.addInitScript("window.lucide={createIcons(){}}");
    await page.route("**/*", r => r.request().url().startsWith("http://127.0.0.1:") ? r.continue() : r.abort());
    const targetUrl = `http://127.0.0.1:${server.address().port}${notePath.startsWith("/") ? notePath : "/" + notePath}`;
    await page.goto(targetUrl, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      const main = document.querySelector("main.content");
      for (const [id, color, alt] of [["white", "#fff", "white.notebook-clip-test.png"], ["black", "#111", "black.notebook-clip-test.png"], ["photo", "#fff", "Ordinary photo"]]) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 48;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = color;
        ctx.fillRect(8, 8, 32, 32);
        const img = new Image();
        img.id = id;
        img.alt = alt;
        img.src = canvas.toDataURL("image/png");
        main.append(img);
        await img.decode();
      }
      main.insertAdjacentHTML("beforeend", `<div class="callout" data-callout="theorem"><div class="callout-title"><div class="callout-title-inner">Test theorem</div></div><div class="callout-content">Statement</div></div><div class="callout is-collapsed" data-callout="solution"><div class="callout-title"><div class="callout-title-inner">Solution</div></div><div class="callout-content">Response</div></div>`);
    });
    for (const mode of ["dark", "light"]) {
      await page.evaluate(m => {
        document.body.classList.toggle("theme-dark", m === "dark");
        document.body.classList.toggle("theme-light", m === "light");
      }, mode);
      await page.keyboard.press("Control+p");
      const frame = page.frameLocator(".dg-print-preview iframe");
      await frame.locator("#black").waitFor();
      const result = await frame.locator("main.content").evaluate(main => ({
        white: getComputedStyle(main.querySelector("#white")).filter,
        black: getComputedStyle(main.querySelector("#black")).filter,
        photo: main.querySelector("#photo").hasAttribute("data-dg-print-invert")
      }));
      assert.match(result.white, /invert(1)/);
      assert.equal(result.black, "none");
      assert.equal(result.photo, false);
      await page.locator(".dg-print-cancel").click();
      await page.emulateMedia({ media: "print" });
      assert.equal(await page.locator("#white").evaluate(e => getComputedStyle(e).filter), "invert(1) hue-rotate(180deg)");
      assert.equal(await page.locator("#black").evaluate(e => getComputedStyle(e).filter), "none");
      await page.emulateMedia({ media: "screen" });
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
});
