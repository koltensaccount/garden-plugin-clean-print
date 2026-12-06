const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { findChrome } = require("./chrome.cjs");

const root = path.resolve(__dirname, "..");
const chrome = findChrome();

async function mountPlugin(page) {
  await page.addStyleTag({ path: path.join(root, "styles/nav-tools.css") });
  await page.addStyleTag({ path: path.join(root, "styles/clean-print.css") });
  await page.evaluate(() => { window.print = () => { window.printCalls = (window.printCalls || 0) + 1; }; });
  await page.addScriptTag({ path: path.join(root, "assets/nav-tools.js") });
  await page.addScriptTag({ path: path.join(root, "assets/clean-print.js") });
}

test("collapsed video callouts stay hidden and transparent under expandCallouts + themeBackground", { timeout: 30000 }, async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <style>
        body { background: #151719; color: #f4f4f4; }
        .callout .callout-title { background: rgb(42, 52, 65); }
        .callout.is-collapsed .callout-content { display: none; }
      </style>
      <body class="theme-dark">
        <main class="content">
          <header><h1>Video regression</h1></header>
          <div class="callout is-collapsed" data-callout="video">
            <div class="callout-title"><div class="callout-title-inner"><a href="https://example.com/watch">Lecture clip</a></div></div>
            <div class="callout-content"><p>Hidden transcript</p></div>
          </div>
          <div class="callout is-collapsed" data-callout="video-source">
            <div class="callout-title"><div class="callout-title-inner"><a href="https://example.com/source">Source video</a></div></div>
            <div class="callout-content"><p>Hidden video body</p></div>
          </div>
          <div class="callout is-collapsed" data-callout="note">
            <div class="callout-title"><div class="callout-title-inner">Collapsed note</div></div>
            <div class="callout-content"><p>Should expand</p></div>
          </div>
        </main>
      </body>
    `);
    await mountPlugin(page);
    await page.locator("#dg-clean-print-control").click();
    await page.locator(".dg-print-advanced summary").click();
    await page.locator("[name=themeBackground]").check();
    const preview = await page.locator(".dg-print-preview iframe").evaluate(frame => {
      const d = frame.contentDocument;
      const win = frame.contentWindow;
      return {
        videoContent: win.getComputedStyle(d.querySelector('[data-callout="video"] .callout-content')).display,
        videoSourceContent: win.getComputedStyle(d.querySelector('[data-callout="video-source"] .callout-content')).display,
        videoTitleBg: win.getComputedStyle(d.querySelector('[data-callout="video"] .callout-title')).backgroundColor,
        noteContent: win.getComputedStyle(d.querySelector('[data-callout="note"] .callout-content')).display
      };
    });
    assert.equal(preview.videoContent, "none");
    assert.equal(preview.videoSourceContent, "none");
    assert.equal(preview.videoTitleBg, "rgba(0, 0, 0, 0)");
    assert.equal(preview.noteContent, "block");
  } finally {
    await browser.close();
  }
});

test("alpha-blended rgba/color(srgb) callouts and dark paper keep readable contrast and full-page paper background", { timeout: 30000 }, async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <style>
        body.theme-dark { background: #151719; color: #f4f4f4; }
        body.theme-light { background: #ffffff; color: #171717; }
        #alpha-dark { background: rgba(255, 255, 255, 0.08); color: #f4f4f4; }
        #srgb-dark { background: color(srgb 1 1 1 / 0.1); color: #f4f4f4; }
        #srgb-clear { background: color(srgb 0 0 0 / 0); }
        #alpha-light { background: rgba(0, 0, 0, 0.06); color: #171717; }
        #solid-dark-callout { background: #1a1d21; color: #f4f4f4; }
      </style>
      <body class="theme-dark">
        <main class="content">
          <header><h1>Contrast test</h1></header>
          <div id="srgb-clear"><p id="clear-text">Plain text</p></div>
          <div id="alpha-dark" class="callout"><p id="alpha-dark-text">Dark alpha callout</p></div>
          <div id="srgb-dark" class="callout"><p id="srgb-dark-text">Dark sRGB alpha callout</p></div>
          <div id="solid-dark-callout" class="callout"><p id="solid-dark-text">Solid dark callout</p></div>
          <div id="alpha-light" class="callout"><p id="alpha-light-text">Light alpha callout</p></div>
        </main>
      </body>
    `);
    await mountPlugin(page);

    // 1) White paper (themeBackground=false): solid dark callout preserves its background, so its ink must stay light!
    await page.emulateMedia({ media: "print" });
    const whitePaperCheck = await page.evaluate(() => ({
      solidDarkInk: getComputedStyle(document.getElementById("solid-dark-text")).color,
      clearTextInk: getComputedStyle(document.getElementById("clear-text")).color
    }));
    assert.equal(whitePaperCheck.solidDarkInk, "rgb(245, 245, 245)");
    assert.equal(whitePaperCheck.clearTextInk, "rgb(17, 17, 17)");
    await page.emulateMedia({ media: "screen" });

    // 2) Dark paper (themeBackground=true + themeColors=true): translucent white overlays on dark paper must keep light ink, and html background must match dark paper!
    await page.locator("#dg-clean-print-control").click();
    await page.locator(".dg-print-advanced summary").click();
    await page.locator("[name=themeBackground]").check();
    await page.locator("[name=themeColors]").check();
    const darkPreview = await page.locator(".dg-print-preview iframe").evaluate(frame => {
      const d = frame.contentDocument;
      const win = frame.contentWindow;
      return {
        htmlBg: win.getComputedStyle(d.documentElement).backgroundColor,
        bodyBg: win.getComputedStyle(d.body).backgroundColor,
        alphaDarkColor: win.getComputedStyle(d.getElementById("alpha-dark-text")).color,
        srgbDarkColor: win.getComputedStyle(d.getElementById("srgb-dark-text")).color
      };
    });
    assert.equal(darkPreview.htmlBg, "rgb(21, 23, 25)");
    assert.equal(darkPreview.bodyBg, "rgb(21, 23, 25)");
    assert.notEqual(darkPreview.alphaDarkColor, "rgb(17, 17, 17)");
    assert.notEqual(darkPreview.srgbDarkColor, "rgb(17, 17, 17)");
    await page.locator(".dg-print-cancel").click();

    // 3) Light theme with rgba(0,0,0,0.06) card + themeBackground=true: must keep dark ink, NOT white!
    await page.evaluate(() => {
      document.body.classList.remove("theme-dark");
      document.body.classList.add("theme-light");
    });
    await page.locator("#dg-clean-print-control").click();
    if (!await page.locator(".dg-print-advanced").evaluate(e => e.open)) await page.locator(".dg-print-advanced summary").click();
    await page.locator("[name=themeBackground]").check();
    const lightPreview = await page.locator(".dg-print-preview iframe").evaluate(frame => {
      const d = frame.contentDocument;
      const win = frame.contentWindow;
      return {
        alphaLightColor: win.getComputedStyle(d.getElementById("alpha-light-text")).color,
        clearTextColor: win.getComputedStyle(d.getElementById("clear-text")).color
      };
    });
    assert.equal(lightPreview.alphaLightColor, "rgb(17, 17, 17)");
    assert.equal(lightPreview.clearTextColor, "rgb(17, 17, 17)");
  } finally {
    await browser.close();
  }
});

test("locked notes disable print button, protect hidden content in @media print, and recover cleanly after unlock", { timeout: 30000 }, async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <style>
        html.dg-note-locked main.content { display: none; }
        .lock-screen { display: block; }
        html:not(.dg-note-locked) .lock-screen { display: none; }
      </style>
      <body class="theme-dark">
        <div class="lock-screen" id="lock-box">Locked note</div>
        <main class="content"><header><h1>Locked placeholder</h1></header><p id="secret">Secret text</p></main>
      </body>
    `);
    await page.evaluate(() => document.documentElement.classList.add("dg-note-locked"));
    await mountPlugin(page);

    const btn = page.locator("#dg-clean-print-control");
    assert.equal(await btn.isDisabled(), true);
    assert.equal(await btn.getAttribute("aria-disabled"), "true");
    assert.equal(await btn.getAttribute("title"), "Unlock note to print");

    // Ctrl+P must not open dialog while locked
    await page.keyboard.press("Control+p");
    assert.equal(await page.locator(".dg-print-dialog").evaluate(d => d.open), false);

    // Native @media print must NOT expose hidden main.content while locked
    await page.emulateMedia({ media: "print" });
    const lockedPrint = await page.evaluate(() => ({
      mainDisplay: getComputedStyle(document.querySelector("main.content")).display,
      lockDisplay: getComputedStyle(document.getElementById("lock-box")).display
    }));
    assert.equal(lockedPrint.mainDisplay, "none");
    assert.equal(lockedPrint.lockDisplay, "block");
    await page.emulateMedia({ media: "screen" });

    // Simulate unlock replacing main.content DOM without page reload
    await page.evaluate(() => {
      document.querySelector("main.content").innerHTML = "<header><h1>Unlocked Notes</h1></header><p>Decrypted body</p>";
      document.documentElement.classList.remove("dg-note-locked");
    });
    await page.waitForFunction(() => !document.getElementById("dg-clean-print-control").disabled);
    assert.equal(await btn.getAttribute("aria-disabled"), "false");
    assert.equal(await page.locator("main.content .dg-print-heading h1").textContent(), "Unlocked Notes");

    await btn.click();
    assert.equal(await page.locator(".dg-print-dialog").evaluate(d => d.open), true);
    assert.equal(await page.locator(".dg-print-note-name").textContent(), "Unlocked Notes");
  } finally {
    await browser.close();
  }
});

test("Ctrl+Shift+P is not hijacked, checkbox triggers single render, JSON config works, and 320px/dark controls meet ergonomics", { timeout: 30000 }, async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
    await page.setContent(`
      <style>
        body.theme-dark {
          background: #151719; color: #f4f4f4;
          --background-primary: #151719; --background-secondary: #202428;
          --background-modifier-border: #3a4048; --text-normal: #f4f4f4;
          --text-muted: #a0a8b0; --interactive-accent: #8fbbaa; --text-on-accent: #111;
        }
      </style>
      <script type="application/json" id="dg-clean-print-config">{"rememberOptions":false,"defaultPreset":"Compact Study Sheet"}</script>
      <body class="theme-dark">
        <main class="content"><header><h1>Mobile & Config</h1></header><p>Body text</p></main>
      </body>
    `);
    await page.addInitScript(() => {
      try { localStorage.setItem("dgCleanPrint.options", "{corrupt-json"); } catch (_) {}
    });
    await mountPlugin(page);

    // Ctrl+Shift+P must NOT open Clean Print dialog
    await page.keyboard.press("Control+Shift+P");
    assert.equal(await page.locator(".dg-print-dialog").evaluate(d => d.open), false);

    // Touch target size of print button >= 36px at 320px
    const btnBox = await page.locator("#dg-clean-print-control").boundingBox();
    assert(btnBox.width >= 36 && btnBox.height >= 36, `Button too small: ${btnBox.width}x${btnBox.height}`);

    await page.locator("#dg-clean-print-control").click();
    // JSON config defaultPreset applied
    assert.equal(await page.locator("[name=preset]").inputValue(), "Compact Study Sheet");
    assert.equal(await page.locator("[name=margin]").inputValue(), "12");

    // Verify single renderPreview() on checkbox toggle (count doc.open calls on iframe)
    const openCount = await page.evaluate(() => {
      const frame = document.querySelector(".dg-print-preview iframe");
      let count = 0;
      const origOpen = frame.contentDocument.open.bind(frame.contentDocument);
      frame.contentDocument.open = function () { count++; return origOpen(); };
      const checkbox = document.querySelector('[name="includeTitle"]');
      checkbox.click();
      return count;
    });
    assert.equal(openCount, 1, "Checkbox click should only rebuild preview once");

    // Dark theme dialog styling & 320px overflow & >= 36px touch targets
    const metrics = await page.evaluate(() => {
      const dialog = document.querySelector(".dg-print-dialog");
      const select = dialog.querySelector("select");
      const cancel = dialog.querySelector(".dg-print-cancel");
      const viewport = dialog.querySelector(".dg-print-preview-viewport");
      const label = dialog.querySelector(".dg-print-checks label");
      return {
        overflow: dialog.scrollWidth > dialog.clientWidth + 1,
        selectBg: getComputedStyle(select).backgroundColor,
        cancelBg: getComputedStyle(cancel).backgroundColor,
        viewportBg: getComputedStyle(viewport).backgroundColor,
        selectH: select.getBoundingClientRect().height,
        cancelH: cancel.getBoundingClientRect().height,
        labelH: label.getBoundingClientRect().height
      };
    });
    assert.equal(metrics.overflow, false, "No horizontal overflow at 320px");
    assert.equal(metrics.selectBg, "rgb(32, 36, 40)");
    assert.equal(metrics.cancelBg, "rgb(32, 36, 40)");
    assert.equal(metrics.viewportBg, "rgb(32, 36, 40)");
    assert(metrics.selectH >= 36, "Select height >= 36px");
    assert(metrics.cancelH >= 36, "Button height >= 36px");
    assert(metrics.labelH >= 36, "Checkbox label height >= 36px");
  } finally {
    await browser.close();
  }
});

test("Video callout descendants (.callout-title) keep readable ink on light paper under themeBackground=true", { timeout: 30000 }, async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.setContent(`
      <style>
        body.theme-light {
          background: #ffffff; color: #111111;
          --background-primary: #ffffff; --background-secondary: #f2f4f7;
          --background-modifier-border: #d0d7de; --text-normal: #111111;
          --text-muted: #57606a; --interactive-accent: #2563eb; --text-on-accent: #ffffff;
        }
        .callout .callout-title { background: #1e293b; color: #ffffff; }
        .callout .callout-title a { color: #ffffff; }
      </style>
      <body class="theme-light">
        <main class="content">
          <header><h1>Video Contrast Note</h1></header>
          <div class="callout is-collapsed" data-callout="video">
            <div class="callout-title"><div class="callout-title-inner"><a href="https://youtu.be/dQw4w9WgXcQ">Lecture Clip</a></div></div>
            <div class="callout-content"><p>Hidden body</p></div>
          </div>
        </main>
      </body>
    `);
    await mountPlugin(page);
    await page.locator("#dg-clean-print-control").click();
    await page.locator(".dg-print-advanced summary").click();
    await page.locator('[name="themeBackground"]').check();
    await page.emulateMedia({ media: "print" });

    const state = await page.evaluate(() => {
      const title = document.querySelector('.callout[data-callout="video"] .callout-title');
      const link = document.querySelector('.callout[data-callout="video"] .callout-title a');
      return {
        titleBg: getComputedStyle(title).backgroundColor,
        titleColor: getComputedStyle(title).color,
        linkColor: getComputedStyle(link).color,
        elementInk: title.style.getPropertyValue("--dg-print-element-ink")
      };
    });
    assert.equal(state.titleBg, "rgba(0, 0, 0, 0)", "Video callout title stays transparent in print");
    assert.notEqual(state.titleColor, "rgb(245, 245, 245)", "Video title text must not become white on white paper");
    assert.notEqual(state.linkColor, "rgb(245, 245, 245)", "Video link text must not become white on white paper");
    assert.equal(state.elementInk, "", "Video title should inherit paper ink instead of dark-backdrop #f5f5f5");
  } finally {
    await browser.close();
  }
});
