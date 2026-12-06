(function () {
  "use strict";
  function readConfig() {
    if (window.DG_CLEAN_PRINT && typeof window.DG_CLEAN_PRINT === "object") return window.DG_CLEAN_PRINT;
    var el = document.getElementById("dg-clean-print-config");
    if (el && el.textContent) {
      try {
        var parsed = JSON.parse(el.textContent);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (_) {}
    }
    return {};
  }
  function boot() {
    var content = document.querySelector("main.content");
    if (!content || content.classList.contains("canvas-page") || document.querySelector(".dg-print-dialog")) return;
    var config = readConfig();
    var defaults = {
      paper: "A4", orientation: "portrait", margin: 18, textSize: 11,
      includeTitle: config.includeTitle !== false, pageNumbers: config.pageNumbers !== false,
      includeDate: false, includeImages: true, expandCallouts: true, linkUrls: false,
      themeColors: false, themeFont: false, themeBackground: false, headingRules: true
    };
    var presets = {
      Standard: { textSize: 11, margin: 18 },
      "Compact Study Sheet": { textSize: 10, margin: 12 },
      "Large Text": { textSize: 14, margin: 24 }
    };
    var defaultPreset = presets[config.defaultPreset] || presets.Standard;
    Object.assign(defaults, defaultPreset);
    var booleanKeys = ["includeTitle", "pageNumbers", "includeDate", "includeImages", "expandCallouts", "linkUrls", "themeColors", "themeFont", "themeBackground", "headingRules"];
    function normalize(raw) {
      var result = Object.assign({}, defaults);
      result.paper = raw.paper === "Letter" ? "Letter" : "A4";
      result.orientation = raw.orientation === "landscape" ? "landscape" : "portrait";
      result.margin = [12, 18, 24].includes(Number(raw.margin)) ? Number(raw.margin) : defaults.margin;
      var size = Number(raw.textSize);
      result.textSize = Number.isFinite(size) ? Math.max(8, Math.min(18, size)) : defaults.textSize;
      booleanKeys.forEach(function (key) { if (typeof raw[key] === "boolean") result[key] = raw[key]; });
      return result;
    }
    var stored = {};
    if (config.rememberOptions !== false) {
      try { stored = JSON.parse(localStorage.getItem("dgCleanPrint.options") || "{}"); } catch (_) {}
    }
    var options = normalize(stored && typeof stored === "object" ? stored : {});

    function isLocked() {
      return document.documentElement.classList.contains("dg-note-locked");
    }
    function resolveTitle() {
      var titleSource = content.querySelector(":scope > header h1") || document.querySelector(".toc-title");
      return titleSource ? titleSource.textContent.trim() : document.title;
    }
    var heading = document.createElement("div");
    heading.className = "dg-print-heading";
    var noteName = document.createElement("h1");
    var date = document.createElement("p");
    date.className = "dg-print-date";
    heading.appendChild(noteName);
    heading.appendChild(date);
    var dialogNoteName = null;
    function ensureHeading() {
      var title = resolveTitle();
      noteName.textContent = title;
      if (dialogNoteName) dialogNoteName.textContent = title;
      if (!heading.isConnected || heading.parentNode !== content) {
        content.insertBefore(heading, content.firstChild);
      }
    }

    var pageStyle = document.createElement("style");
    pageStyle.id = "dg-print-page-style";
    document.head.appendChild(pageStyle);

    var colorProbe = document.createElement("canvas");
    colorProbe.width = colorProbe.height = 1;
    var colorContext = colorProbe.getContext("2d", { willReadFrequently: true });
    var rgbaCache = new Map();
    function parseRgba(color) {
      if (typeof color !== "string") return null;
      var trimmed = color.trim();
      if (!trimmed) return null;
      if (rgbaCache.has(trimmed)) return rgbaCache.get(trimmed);
      if (!colorContext) return null;
      if (typeof CSS !== "undefined" && CSS.supports && !CSS.supports("color", trimmed)) {
        rgbaCache.set(trimmed, null);
        return null;
      }
      colorContext.clearRect(0, 0, 1, 1);
      colorContext.fillStyle = "rgba(0, 0, 0, 0)";
      colorContext.fillStyle = trimmed;
      colorContext.fillRect(0, 0, 1, 1);
      var data = colorContext.getImageData(0, 0, 1, 1).data;
      var result = [data[0], data[1], data[2], data[3]];
      rgbaCache.set(trimmed, result);
      return result;
    }
    function compositeOver(fg, bg) {
      if (!fg) return bg;
      var alpha = fg[3] / 255;
      if (alpha >= 1) return [fg[0], fg[1], fg[2], 255];
      if (alpha <= 0) return bg;
      var inv = 1 - alpha;
      return [
        Math.round(fg[0] * alpha + bg[0] * inv),
        Math.round(fg[1] * alpha + bg[1] * inv),
        Math.round(fg[2] * alpha + bg[2] * inv),
        255
      ];
    }
    function luminanceFromRgb(rgb) {
      return [0.2126, 0.7152, 0.0722].reduce(function (sum, weight, i) {
        var value = rgb[i] / 255;
        return sum + weight * (value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4));
      }, 0);
    }
    function resolvePaperRgb(paper) {
      var parsed = parseRgba(paper);
      return parsed && parsed[3] > 0 ? compositeOver(parsed, [255, 255, 255, 255]) : [255, 255, 255, 255];
    }

    var themeSnapshots = [];
    function captureTheme() {
      if (window.matchMedia("print").matches || isLocked()) return;
      ensureHeading();
      var background = getComputedStyle(document.body).backgroundColor;
      var parsedBg = parseRgba(background);
      if (!parsedBg || parsedBg[3] === 0) {
        background = getComputedStyle(document.body).getPropertyValue("--background-primary").trim() || "white";
      }
      content.style.setProperty("--dg-print-theme-paper", background);
      themeSnapshots = [content].concat(Array.from(content.querySelectorAll("*"))).map(function (el) {
        var style = getComputedStyle(el);
        return { el: el, color: style.color, background: style.backgroundColor, image: style.backgroundImage, font: style.fontFamily };
      });
      themeSnapshots.forEach(function (item) {
        item.el.style.setProperty("--dg-print-theme-color", item.color);
        item.el.style.setProperty("--dg-print-theme-background", item.background);
        item.el.style.setProperty("--dg-print-theme-image", item.image);
        item.el.style.setProperty("--dg-print-theme-font", item.font);
      });
    }

    // Inspect only known raster notebook exports, never SVGs or ordinary photographs/diagrams.
    var notebookPolarity = new WeakMap();
    function isSvgImage(image) {
      var src = image.getAttribute("src") || "";
      return /\.svg(?:[?#]|$)/i.test(src) || /^data:image\/svg\+xml/i.test(src);
    }
    function prepareNotebookImages() {
      var paper = options.themeBackground ? content.style.getPropertyValue("--dg-print-theme-paper") || "white" : "white";
      var darkPaper = luminanceFromRgb(resolvePaperRgb(paper)) < 0.18;
      content.querySelectorAll("img").forEach(function (image) {
        if (isSvgImage(image)) {
          image.removeAttribute("data-dg-print-invert");
          return;
        }
        var name = (image.getAttribute("src") || "") + " " + (image.getAttribute("alt") || "");
        if (!/-clip-|-page-|\.notebook/i.test(name) && !image.matches(".finenotes-dark-clip,[data-finenotes-theme]")) return;
        var whiteInk = notebookPolarity.get(image);
        if (whiteInk === undefined && image.complete && image.naturalWidth) {
          var canvas = document.createElement("canvas");
          try {
            canvas.width = canvas.height = 48;
            var ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(image, 0, 0, 48, 48);
            var data = ctx.getImageData(0, 0, 48, 48).data;
            var transparent = 0, ink = 0, count = 0, edge = 0, edgeCount = 0;
            for (var i = 0; i < data.length; i += 4) {
              var value = (data[i] + data[i + 1] + data[i + 2]) / 765;
              if (data[i + 3] < 240) transparent++;
              if (data[i + 3] > 32) { ink += value; count++; }
              var x = (i / 4) % 48, y = Math.floor(i / 4 / 48);
              if ((x === 0 || x === 47 || y === 0 || y === 47) && data[i + 3] > 240) { edge += value; edgeCount++; }
            }
            whiteInk = transparent > 48 ? ink / Math.max(1, count) > 0.55 : edge / Math.max(1, edgeCount) < 0.45;
            notebookPolarity.set(image, whiteInk);
          } catch (_) { /* Cross-origin exports can still use an explicit theme marker. */ }
          finally { canvas.width = 0; canvas.height = 0; }
        }
        if (whiteInk === undefined) whiteInk = image.dataset.finenotesTheme !== "light";
        image.setAttribute("data-dg-print-invert", String(whiteInk !== darkPaper));
      });
    }
    content.addEventListener("load", function (event) {
      if (event.target && event.target.tagName === "IMG") {
        prepareNotebookImages();
        if (dialog && dialog.open) renderPreview();
      }
    }, true);

    function applyOptions() {
      var locked = isLocked();
      document.body.classList.toggle("dg-print-clean", !locked);
      document.body.classList.toggle("dg-print-no-title", !options.includeTitle);
      document.body.classList.toggle("dg-print-with-date", options.includeDate);
      document.body.classList.toggle("dg-print-no-images", !options.includeImages);
      document.body.classList.toggle("dg-print-expand", options.expandCallouts);
      document.body.classList.toggle("dg-print-link-urls", options.linkUrls);
      document.body.classList.toggle("dg-print-theme-colors", options.themeColors);
      document.body.classList.toggle("dg-print-theme-font", options.themeFont);
      document.body.classList.toggle("dg-print-theme-background", options.themeBackground);
      document.body.classList.toggle("dg-print-no-rules", !options.headingRules);
      document.body.classList.toggle("dg-print-compact", options.textSize === 10 && options.margin === 12);
      content.style.setProperty("--dg-print-text-size", options.textSize + "pt");
      content.style.setProperty("--dg-print-margin", options.margin + "mm");
      var paper = options.themeBackground ? content.style.getPropertyValue("--dg-print-theme-paper") || "white" : "white";
      var paperRgb = resolvePaperRgb(paper);
      var paperLum = luminanceFromRgb(paperRgb);
      var scheme = paperLum < 0.18 ? "dark" : "light";
      var paperInk = paperLum < 0.18 ? "#f5f5f5" : "#111";
      document.documentElement.style.setProperty("--dg-print-paper", paper);
      document.documentElement.style.setProperty("--dg-print-color-scheme", scheme);
      document.documentElement.style.setProperty("--dg-print-ink", paperInk);
      document.body.style.setProperty("--dg-print-paper", paper);
      document.body.style.setProperty("--dg-print-color-scheme", scheme);
      document.body.style.setProperty("--dg-print-ink", paperInk);
      content.style.setProperty("--dg-print-paper", paper);
      content.style.setProperty("--dg-print-color-scheme", scheme);
      content.style.setProperty("--dg-print-ink", paperInk);

      if (!locked) {
        var resolvedBackdrop = new Map();
        var resolvedInk = new Map();
        themeSnapshots.forEach(function (item) {
          if (!item.el.isConnected) return;
          var parentBackdrop = item.el === content ? paperRgb : (resolvedBackdrop.get(item.el.parentElement) || paperRgb);
          var parentInk = item.el === content ? paperInk : (resolvedInk.get(item.el.parentElement) || paperInk);
          var isCallout = item.el.classList && item.el.classList.contains("callout");
          var inVideoCallout = Boolean(item.el.closest && item.el.closest('.callout[data-callout="video"], .callout[data-callout="video-source"]'));
          var keepsBg = !inVideoCallout && (options.themeBackground || isCallout);
          var bgRgba = keepsBg ? parseRgba(item.background) : null;
          var backdrop = bgRgba && bgRgba[3] > 0 ? compositeOver(bgRgba, parentBackdrop) : parentBackdrop;
          resolvedBackdrop.set(item.el, backdrop);
          var ground = luminanceFromRgb(backdrop);
          var ink = ground < 0.18 ? "#f5f5f5" : "#111";
          resolvedInk.set(item.el, ink);
          if (ink !== parentInk) {
            if (item.el.style.getPropertyValue("--dg-print-element-ink") !== ink) item.el.style.setProperty("--dg-print-element-ink", ink);
          } else if (item.el.style.getPropertyValue("--dg-print-element-ink")) {
            item.el.style.removeProperty("--dg-print-element-ink");
          }
          if (options.themeColors) {
            var fgRgba = parseRgba(item.color);
            var fgRgb = fgRgba ? compositeOver(fgRgba, backdrop) : [0, 0, 0, 255];
            var light = luminanceFromRgb(fgRgb);
            var contrast = (Math.max(light, ground) + 0.05) / (Math.min(light, ground) + 0.05);
            var color = contrast >= 4.5 ? item.color : ink;
            if (item.el.style.getPropertyValue("--dg-print-theme-color") !== color) item.el.style.setProperty("--dg-print-theme-color", color);
          }
        });
        prepareNotebookImages();
      }
      date.textContent = new Date().toLocaleDateString();
      var counter = options.pageNumbers ? '"Page " counter(page) " of " counter(pages)' : "none";
      pageStyle.textContent = "@media print { @page { size: " + options.paper + " " + options.orientation + "; margin: " + options.margin + "mm 0; @bottom-center { content: " + counter + "; font-family: Arial, sans-serif; font-size: 9pt; color: #555; } } }";
    }

    var expanded = [];
    var imageLoading = new Map();
    var originalUrls = new Map();
    var ruleStyles = new Map();
    var ruleGeometry = { position: "static", width: "auto", "min-width": "0", "max-width": "100%", "margin-left": "0", "margin-right": "0", transform: "none", "box-sizing": "border-box" };
    function normalizeRule(el) {
      Object.keys(ruleGeometry).forEach(function (key) { el.style.setProperty(key, el.tagName === "HR" && key === "width" ? "100%" : ruleGeometry[key], "important"); });
    }
    function prepare() {
      if (isLocked()) return;
      if (!themeSnapshots.length) captureTheme();
      applyOptions();
      if (window.matchMedia("print").matches) content.querySelectorAll("h1,h2,h3,h4,h5,h6,hr").forEach(function (el) {
        if (!ruleStyles.has(el)) ruleStyles.set(el, Object.keys(ruleGeometry).map(function (key) { return [key, el.style.getPropertyValue(key), el.style.getPropertyPriority(key)]; }));
        normalizeRule(el);
      });
      if (options.includeImages) content.querySelectorAll('img[loading="lazy"]').forEach(function (image) {
        if (!imageLoading.has(image)) imageLoading.set(image, image.getAttribute("loading"));
        image.loading = "eager";
      });
      if (options.expandCallouts) {
        content.querySelectorAll("details:not([open])").forEach(function (details) {
          expanded.push(details);
          details.open = true;
        });
      }
      if (options.linkUrls) {
        content.querySelectorAll("a[href]").forEach(function (link) {
          try {
            var url = new URL(link.href, location.href);
            if (/^https?:$/.test(url.protocol) && url.origin !== location.origin) {
              if (!originalUrls.has(link)) originalUrls.set(link, link.getAttribute("data-dg-print-url"));
              link.setAttribute("data-dg-print-url", url.href);
            }
          } catch (_) {}
        });
      }
    }
    var printing = false;
    function restore() {
      printing = false;
      expanded.forEach(function (details) { details.open = false; });
      expanded = [];
      imageLoading.forEach(function (loading, image) { image.setAttribute("loading", loading); });
      imageLoading.clear();
      originalUrls.forEach(function (value, link) { if (value === null) link.removeAttribute("data-dg-print-url"); else link.setAttribute("data-dg-print-url", value); });
      originalUrls.clear();
      ruleStyles.forEach(function (styles, el) { styles.forEach(function (item) { if (item[1]) el.style.setProperty(item[0], item[1], item[2]); else el.style.removeProperty(item[0]); }); });
      ruleStyles.clear();
    }
    window.addEventListener("beforeprint", prepare);
    window.addEventListener("afterprint", restore);

    var dialog = document.createElement("dialog");
    dialog.className = "dg-print-dialog";
    dialog.setAttribute("aria-labelledby", "dg-print-dialog-title");
    dialog.innerHTML = '<div class="dg-print-layout"><form method="dialog">' +
      '<h2 id="dg-print-dialog-title">Print note</h2><p class="dg-print-note-name"></p>' +
      '<label class="dg-print-preset">Preset<select name="preset"><option>Standard</option><option>Compact Study Sheet</option><option>Large Text</option><option>Custom</option></select></label>' +
      '<div class="dg-print-paper-fields">' +
      '<label>Paper<select name="paper"><option>A4</option><option>Letter</option></select></label>' +
      '<label>Layout<select name="orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>' +
      '<label>Margins<select name="margin"><option value="12">12 mm</option><option value="18">18 mm</option><option value="24">24 mm</option></select></label></div>' +
      '<label class="dg-print-size">Text size<span><input name="textSize" type="range" min="8" max="18" step="1"><output></output></span></label>' +
      '<div class="dg-print-checks">' +
      '<label><input name="includeTitle" type="checkbox">Note name</label>' +
      '<label title="Added in PDF/print output (Chromium 131+); not shown in continuous preview"><input name="pageNumbers" type="checkbox">Page numbers</label>' +
      '</div><details class="dg-print-advanced"><summary>Advanced</summary><div class="dg-print-checks">' +
      '<label><input name="includeDate" type="checkbox">Print date</label>' +
      '<label><input name="includeImages" type="checkbox">Images</label>' +
      '<label><input name="expandCallouts" type="checkbox">Expanded callouts</label>' +
      '<label><input name="linkUrls" type="checkbox">Link addresses</label>' +
      '<label><input name="themeColors" type="checkbox">Theme text colors</label>' +
      '<label><input name="themeFont" type="checkbox">Theme fonts</label>' +
      '<label><input name="themeBackground" type="checkbox">Theme backgrounds</label>' +
      '<label><input name="headingRules" type="checkbox">Heading dividers</label></div></details>' +
      '<div class="dg-print-actions"><button type="button" class="dg-print-cancel">Cancel</button><button type="submit" class="dg-print-submit"><i data-lucide="printer"></i>Print / PDF</button></div></form>' +
      '<aside class="dg-print-preview"><h3>Preview</h3><div class="dg-print-preview-viewport"><div class="dg-print-preview-scaled"><iframe title="Print layout preview" sandbox="allow-same-origin" tabindex="-1"></iframe></div></div></aside></div>';
    dialogNoteName = dialog.querySelector(".dg-print-note-name");
    document.body.appendChild(dialog);
    var form = dialog.querySelector("form");
    var dialogOriginal = null;
    var previewFrame = dialog.querySelector("iframe");
    var previewViewport = dialog.querySelector(".dg-print-preview-viewport");
    var previewScale = dialog.querySelector(".dg-print-preview-scaled");
    var previewPaperWidth = 794;
    var sliderRaf = 0;

    function fitPreview() {
      if (!dialog.open || !previewFrame.contentDocument || !previewFrame.contentDocument.body) return;
      var height = Math.max(Number(previewFrame.dataset.paperHeight) || 1123, previewFrame.contentDocument.body.scrollHeight);
      var scale = Math.min(1, Math.max(0.1, (previewViewport.clientWidth - 32) / previewPaperWidth));
      previewFrame.style.height = height + "px";
      previewFrame.style.transform = "scale(" + scale + ")";
      previewScale.style.width = previewPaperWidth * scale + "px";
      previewScale.style.height = height * scale + "px";
    }
    function rewriteMediaForPreview(text) {
      text = text.replace(/@media\s+screen\s*,\s*print\b/gi, "@media all");
      text = text.replace(/@media\s+print\s*,\s*screen\b/gi, "@media all");
      text = text.replace(/@media\s+print\b/gi, "@media all");
      text = text.replace(/@media\s+screen\b/gi, "@media not all");
      return text;
    }
    function updatePreviewTextSizeInPlace() {
      if (!dialog.open || isLocked()) return;
      var doc = previewFrame.contentDocument;
      var docMain = doc && doc.querySelector("main.content");
      if (!doc || !doc.body || !docMain) { renderPreview(); return; }
      content.style.setProperty("--dg-print-text-size", options.textSize + "pt");
      var compact = options.textSize === 10 && options.margin === 12;
      document.body.classList.toggle("dg-print-compact", compact);
      doc.body.classList.toggle("dg-print-compact", compact);
      docMain.style.setProperty("--dg-print-text-size", options.textSize + "pt");
      fitPreview();
    }
    function renderPreview() {
      if (!dialog.open || isLocked()) return;
      applyOptions();
      var css = "";
      // A preview is the themed document under print media, not a reset-only copy.
      Array.from(document.styleSheets).forEach(function (sheet) {
        if (sheet.disabled) return;
        try {
          var text = Array.from(sheet.cssRules).map(function (rule) { return rule.cssText; }).join("\n");
          text = rewriteMediaForPreview(text);
          text = text.replace(/url\((['"]?)([^)'"\s]+)\1\)/g, function (all, quote, url) {
            if (/^(data:|#)/.test(url)) return all;
            try { return "url(" + JSON.stringify(new URL(url, sheet.href || location.href).href) + ")"; } catch (_) { return all; }
          });
          css += text + "\n";
        } catch (_) { /* A cross-origin stylesheet may not expose CSSOM rules. */ }
      });
      var clone = content.cloneNode(true);
      clone.inert = false;
      clone.querySelectorAll("script, iframe, object, embed, video, audio, .giscus").forEach(function (el) { el.remove(); });
      [clone].concat(Array.from(clone.querySelectorAll("*"))).forEach(function (el) {
        if (/^H[1-6]$/.test(el.tagName) || el.tagName === "HR") normalizeRule(el);
        Array.from(el.attributes).forEach(function (attr) { if (/^on/i.test(attr.name)) el.removeAttribute(attr.name); });
        if (options.expandCallouts && el.tagName === "DETAILS") el.open = true;
        if (el.hasAttribute("data-dg-fold-hidden")) el.removeAttribute("hidden");
        el.removeAttribute("data-dg-fold-hidden");
        el.removeAttribute("data-dg-fold-owner");
        if (el.tagName === "A" && options.linkUrls) {
          try { var link = new URL(el.href, location.href); if (link.origin !== location.origin && /^https?:$/.test(link.protocol)) el.setAttribute("data-dg-print-url", link.href); } catch (_) {}
        }
      });
      var dimensions = options.paper === "Letter" ? [215.9, 279.4] : [210, 297];
      if (options.orientation === "landscape") dimensions.reverse();
      previewPaperWidth = dimensions[0] * 96 / 25.4;
      previewFrame.style.width = previewPaperWidth + "px";
      previewFrame.dataset.paperHeight = String(dimensions[1] * 96 / 25.4);
      var paper = content.style.getPropertyValue("--dg-print-paper") || "white";
      var scheme = content.style.getPropertyValue("--dg-print-color-scheme") || "light";
      var ink = content.style.getPropertyValue("--dg-print-ink") || "#111";
      var doc = previewFrame.contentDocument;
      doc.open();
      doc.write("<!doctype html><html><head><meta charset=\"utf-8\"></head><body></body></html>");
      doc.close();
      var base = doc.createElement("base"); base.href = location.href; doc.head.appendChild(base);
      var style = doc.createElement("style");
      style.textContent = css + "\nhtml body.dg-print-clean.dg-print-preview main.content:not(.canvas-page){padding-block:var(--dg-print-margin)!important;}html,body{margin:0;}body{min-height:" + previewFrame.dataset.paperHeight + "px;}";
      doc.head.appendChild(style);
      doc.documentElement.style.setProperty("--dg-print-paper", paper);
      doc.documentElement.style.setProperty("--dg-print-color-scheme", scheme);
      doc.documentElement.style.setProperty("--dg-print-ink", ink);
      doc.body.className = Array.from(document.body.classList).join(" ") + " dg-print-preview";
      doc.body.style.cssText = document.body.style.cssText;
      doc.body.style.setProperty("--dg-print-paper", paper);
      doc.body.style.setProperty("--dg-print-color-scheme", scheme);
      doc.body.style.setProperty("--dg-print-ink", ink);
      doc.body.appendChild(doc.importNode(clone, true));
      doc.querySelectorAll("img").forEach(function (image) { image.addEventListener("load", fitPreview, { once: true }); });
      fitPreview();
    }
    window.addEventListener("resize", fitPreview, { passive: true });
    function field(name) { return form.elements.namedItem(name); }
    function showValues() {
      ["paper", "orientation", "margin", "textSize"].forEach(function (key) { field(key).value = String(options[key]); });
      booleanKeys.forEach(function (key) { field(key).checked = options[key]; });
      form.querySelector("output").textContent = options.textSize + " pt";
      field("preset").value = Object.keys(presets).find(function (key) { return presets[key].textSize === options.textSize && presets[key].margin === options.margin; }) || "Custom";
    }
    function readValues() {
      var values = {};
      ["paper", "orientation", "margin", "textSize"].forEach(function (key) { values[key] = field(key).value; });
      booleanKeys.forEach(function (key) { values[key] = field(key).checked; });
      options = normalize(values);
      form.querySelector("output").textContent = options.textSize + " pt";
    }
    function openDialog() {
      if (dialog.open || printing || isLocked()) return;
      captureTheme();
      dialogOriginal = Object.assign({}, options);
      showValues();
      if (!dialog.open) dialog.showModal();
      renderPreview();
    }
    function onOptionsChange(event) {
      var target = event.target;
      if (!target) return;
      if (event.type === "input" && target.type !== "range") return;
      if (event.type === "change" && target.type === "range") return;
      if (target.name === "preset") {
        var preset = presets[field("preset").value];
        if (preset) { Object.assign(options, preset); showValues(); }
      } else {
        readValues();
        field("preset").value = Object.keys(presets).find(function (key) { return presets[key].textSize === options.textSize && presets[key].margin === options.margin; }) || "Custom";
      }
      if (target.type === "range") {
        if (sliderRaf) cancelAnimationFrame(sliderRaf);
        sliderRaf = requestAnimationFrame(function () {
          sliderRaf = 0;
          updatePreviewTextSizeInPlace();
        });
      } else {
        renderPreview();
      }
    }
    form.addEventListener("input", onOptionsChange);
    form.addEventListener("change", onOptionsChange);
    dialog.querySelector(".dg-print-cancel").addEventListener("click", function () {
      dialog.close();
    });
    dialog.addEventListener("close", function () {
      if (sliderRaf) { cancelAnimationFrame(sliderRaf); sliderRaf = 0; }
      if (dialogOriginal) options = dialogOriginal;
      dialogOriginal = null;
      applyOptions();
    });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (printing || isLocked()) return;
      printing = true;
      readValues();
      dialogOriginal = null;
      applyOptions();
      if (config.rememberOptions !== false) {
        try { localStorage.setItem("dgCleanPrint.options", JSON.stringify(options)); } catch (_) {}
      }
      dialog.close();
      prepare();
      var resources = [];
      if (document.fonts) resources.push(document.fonts.ready);
      if (options.includeImages) content.querySelectorAll("img").forEach(function (image) {
        if (image.decode) resources.push(image.decode());
      });
      await Promise.race([Promise.allSettled(resources), new Promise(function (resolve) { setTimeout(resolve, 3000); })]);
      if (isLocked()) { restore(); printing = false; return; }
      prepareNotebookImages();
      window.requestAnimationFrame(function () { window.requestAnimationFrame(function () {
        try { window.print(); } catch (_) { restore(); } finally { printing = false; }
      }); });
    });
    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "p") {
        if (isLocked()) return;
        event.preventDefault();
        openDialog();
      }
    });

    var button = null;
    if (window.DGNavTools) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "dg-print-button";
      button.title = "Print note";
      button.setAttribute("aria-label", "Print note");
      button.innerHTML = '<i data-lucide="printer"></i><span aria-hidden="true">&#128438;</span>';
      button.addEventListener("click", openDialog);
      window.DGNavTools.mount("dg-clean-print-control", button);
    }

    var wasLocked = isLocked();
    function syncLockState() {
      var locked = isLocked();
      if (button) {
        button.disabled = locked;
        button.setAttribute("aria-disabled", String(locked));
        button.title = locked ? "Unlock note to print" : "Print note";
        button.setAttribute("aria-label", locked ? "Unlock note to print" : "Print note");
      }
      if (locked) {
        themeSnapshots = [];
        if (dialog.open) dialog.close();
        document.body.classList.remove("dg-print-clean");
      } else {
        ensureHeading();
        if (wasLocked || !themeSnapshots.length) captureTheme();
        applyOptions();
      }
      wasLocked = locked;
    }

    var lastThemeKey = "";
    function themeKey() {
      return (document.body.classList.contains("theme-dark") ? "1" : "0") + (document.body.classList.contains("theme-light") ? "1" : "0");
    }
    lastThemeKey = themeKey();
    var lockObserver = new MutationObserver(syncLockState);
    lockObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    var themeObserver = new MutationObserver(function () {
      var next = themeKey();
      if (next !== lastThemeKey) {
        lastThemeKey = next;
        if (!isLocked() && !window.matchMedia("print").matches) {
          captureTheme();
          applyOptions();
          if (dialog.open) renderPreview();
        }
      }
    });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    syncLockState();
    if (window.lucide) window.lucide.createIcons();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
