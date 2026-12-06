const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright-core");

function findCachedPlaywrightChromium() {
  const roots = [
    path.join(os.homedir(), "Library/Caches/ms-playwright"),
    path.join(os.homedir(), ".cache/ms-playwright")
  ];
  for (const cacheRoot of roots) {
    if (!fs.existsSync(cacheRoot)) continue;
    const dirs = fs.readdirSync(cacheRoot).filter(name => /^chromium-\d+$/.test(name)).sort().reverse();
    for (const dir of dirs) {
      const base = path.join(cacheRoot, dir);
      const candidates = [
        path.join(base, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        path.join(base, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
        path.join(base, "chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        path.join(base, "chrome-linux/chrome"),
        path.join(base, "chrome-linux64/chrome")
      ];
      const found = candidates.find(file => fs.existsSync(file));
      if (found) return found;
    }
  }
  return null;
}

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const systemPaths = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  const system = systemPaths.find(file => fs.existsSync(file));
  if (system) return system;
  try {
    const pw = chromium.executablePath();
    if (pw && fs.existsSync(pw)) return pw;
  } catch (_) {}
  return findCachedPlaywrightChromium();
}

module.exports = { findChrome };
