#!/usr/bin/env node
// Localized report prose, headings, return links and radio labels must reflow
// at enlarged browser default text without pushing the entire page sideways.
// Retain native names, actual text sizes, keyboard jumps and local table scroll.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";

const repo = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
if (!process.env.DEVKIT_PLAYWRIGHT_DIR) throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require = createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR), "package.json"));
const { chromium } = require("playwright");
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-text-reflow-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
let browser, remote = 0, pages = 0, names = 0, jumps = 0, scrolls = 0, printPages = 0, themeKeys = 0;
const records = [], fontRecords = [];
function run(exit, bin, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src", bin), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, exit, result.stderr || result.stdout);
  return result.stdout;
}
function save(reports, html, locale, kind, title, comparison, extra = false) {
  const file = path.join(root, locale + "-" + kind + ".html");
  fs.writeFileSync(file, html, { flag: "wx" });
  reports.push({ file, locale, kind, title, comparison, extra });
}
function digest(value) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
try {
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary workshop notes\n");
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 128 }));
  const reports = [];
  for (const partial of [false, true]) {
    if (partial) fs.writeFileSync(path.join(project, "notes.md"), "Ordinary workshop notes.\n".repeat(40));
    const exit = partial ? 4 : 0, snapshot = partial ? after : before;
    run(exit, "review-cli.js", "snapshot", project, "--config", config, "--output", snapshot);
    const saved = fs.readFileSync(snapshot);
    const canonical = JSON.parse(run(exit, "review-cli.js", "compare", before, snapshot, "--format", "json"));
    for (const locale of HTML_LOCALES) {
      const scan = run(exit, "cli.js", project, "--config", config, "--format", "html", "--locale", locale);
      save(reports, scan, locale, partial ? "scan-partial" : "scan-complete", "VEYROST-DEVKIT", false);
      const html = run(exit, "review-cli.js", "compare", before, snapshot, "--format", "html", "--locale", locale);
      const title = htmlText(locale, "VEYROST review — {status}", {
        status: locale === "en" ? canonical.status.toUpperCase() : htmlText(locale, canonical.status.toUpperCase())
      });
      save(reports, html, locale, partial ? "compare-incomplete" : "compare-pass", title, true);
    }
    assert.deepEqual(fs.readFileSync(snapshot), saved);
  }
  // A benign documentation change exercises the actual FAIL status and a
  // different declared policy exercises the incompatible status.
  const garden = path.join(root, "garden"), gardenConfig = path.join(root, "garden-config.json");
  const gardenBefore = path.join(root, "garden-before.json"), gardenAfter = path.join(root, "garden-after.json");
  const gardenIncompatible = path.join(root, "garden-incompatible.json");
  fs.mkdirSync(garden);
  fs.writeFileSync(gardenConfig, JSON.stringify({ maxFileBytes: 1024 }));
  fs.writeFileSync(path.join(garden, "README.md"), "# Garden notes\nThis project keeps a small log of plants and garden tasks throughout the year.\n## Installation\nDownload the notes, open them in any plain text editor, and keep them offline.\n## Usage\nWrite the date and describe what changed near the path.\n## License\nSee the license file for reuse terms.\n");
  run(0, "review-cli.js", "snapshot", garden, "--config", gardenConfig, "--output", gardenBefore);
  fs.writeFileSync(path.join(garden, "README.md"), "# Garden notes\n## Installation\n## Usage\n## License\n");
  run(0, "review-cli.js", "snapshot", garden, "--config", gardenConfig, "--output", gardenAfter);
  fs.writeFileSync(gardenConfig, JSON.stringify({ maxFileBytes: 1024, ignorePatterns: ["unused/**"] }));
  run(0, "review-cli.js", "snapshot", garden, "--config", gardenConfig, "--output", gardenIncompatible);
  for (const [kind, snapshot, threshold, exit] of [
    ["fail", gardenAfter, "low", 1], ["incompatible", gardenIncompatible, "none", 4]
  ]) {
    const args = ["compare", gardenBefore, snapshot, "--fail-on", threshold];
    const canonical = run(exit, "review-cli.js", ...args, "--format", "json");
    assert.equal(JSON.parse(canonical).status, kind);
    for (const locale of HTML_LOCALES) {
      const title = htmlText(locale, "VEYROST review — {status}", {
        status: locale === "en" ? kind.toUpperCase() : htmlText(locale, kind.toUpperCase())
      });
      save(reports, run(exit, "review-cli.js", ...args, "--format", "html", "--locale", locale), locale, "compare-" + kind, title, true, true);
    }
    assert.equal(run(exit, "review-cli.js", ...args, "--format", "json"), canonical);
  }

  browser = await chromium.launch({ headless: true });
  const cases = [
    [320, 16, "light", "none"], [1280, 16, "dark", "none"], [320, 32, "light", "none"],
    [320, 48, "light", "none"], [390, 48, "dark", "none"],
    [320, 64, "light", "none"], [390, 64, "dark", "none"], [640, 64, "light", "none"],
    [320, 64, "dark", "active"], [640, 64, "light", "active"]
  ];
  for (const [width, size, colorScheme, forcedColors] of cases) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme, forcedColors, offline: true, serviceWorkers: "block" });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { file, locale, kind, title, comparison, extra } of reports) {
        if (extra && (size === 16 || forcedColors === "active")) continue;
        const page = await context.newPage();
        try {
          const label = [locale, kind, width, size, colorScheme, forcedColors].join("/");
          const cdp = await context.newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
          assert.equal(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)), size);
          const heading = page.getByRole("heading", { name: title, level: 1, exact: true });
          assert.equal(await heading.textContent(), title, label + " retains the complete native title");
          names++;
          const back = page.locator("a.report-return");
          const backName = htmlText(locale, "Back to contents");
          const nativeBack = page.getByRole("link", { name: backName, exact: true });
          assert.equal(await nativeBack.count(), await back.count());
          assert.ok(await back.count() > 0);
          names += await back.count();
          const theme = page.locator(".report-theme");
          if (forcedColors === "none") {
            assert.equal(await page.getByRole("group", { name: htmlText(locale, "Report colors"), exact: true }).count(), 1);
            for (const choice of ["System", "Light", "Dark"]) {
              assert.equal(await page.getByRole("radio", { name: htmlText(locale, choice), exact: true }).count(), 1);
              names++;
            }
          } else assert.equal(await theme.isVisible(), false);
          const metrics = await page.evaluate(() => {
            const main = document.querySelector("main"), mainBox = main.getBoundingClientRect();
            const range = e => {
              const r = document.createRange(); r.selectNodeContents(e);
              return [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0);
            };
            const entries = [...main.querySelectorAll("h1,h2,h3,.report-return,.report-theme legend,.report-theme label")].filter(e => e.getBoundingClientRect().width > 0);
            const measured = entries.map(e => {
              const css = getComputedStyle(e), owner = e.closest(".report-theme")?.getBoundingClientRect() || mainBox;
              const rects = range(e);
              return { text: e.textContent, tag: e.tagName, font: css.fontSize, lineHeight: css.lineHeight,
                clipped: rects.some(r => r.left < -1 || r.right > innerWidth + 1),
                outsideOwner: rects.some(r => r.left < owner.left - 1 || r.right > owner.right + 1),
                ownerOverhang: Math.max(0, ...rects.map(r => Math.max(owner.left - r.left, r.right - owner.right))),
                lines: new Set(rects.map(r => Math.round(r.top))).size };
            });
            const score = document.querySelector(".score-value");
            const scoreLines = score ? new Set(range(score).map(r => Math.round(r.top))).size : 0;
            const radioSizes = [...main.querySelectorAll(".report-theme input")].filter(e => e.getBoundingClientRect().width > 0).map(e => e.getBoundingClientRect().width);
            return { pageWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth, measured, scoreLines,
              scoreFont: score ? getComputedStyle(score).fontSize : null, radioSizes };
          });
          const fonts = metrics.measured.map(({ tag, text, font, lineHeight }) => ({ tag, text, font, lineHeight }));
          fontRecords.push({ label, fonts, scoreFont: metrics.scoreFont, radioSizes: metrics.radioSizes });
          // Activate a real return link using the keyboard and verify that
          // the browser still focuses its native contents heading, not the page.
          await back.first().focus();
          const focusX = await page.evaluate(() => scrollX);
          await page.keyboard.press("Enter");
          await page.waitForFunction(() => location.hash === "#report-contents");
          assert.equal(await page.locator(":focus").getAttribute("id"), "report-contents");
          const jumpX = await page.evaluate(() => scrollX);
          jumps++;
          // The page itself should not pan horizontally; tables remain
          // natively scrollable when their columns require additional space.
          let tableX = 0, localScroll = false;
          const region = page.locator("#report-checks-scroll-help + .report-table-scroll");
          const actualOverflow = await region.evaluate(e => getComputedStyle(e).display === "block" && e.scrollWidth > e.clientWidth + 1);
          if (actualOverflow) {
            await region.focus();
            await page.keyboard.press("ArrowRight");
            await page.waitForFunction(() => document.activeElement.scrollLeft > 0, null, { timeout: 3000 });
            tableX = await page.evaluate(() => scrollX);
            localScroll = true;
            scrolls++;
            if (size >= 48) assert.ok(await region.locator("tr > :first-child").evaluateAll(cells => cells.every(e => getComputedStyle(e).position === "static")),
              label + " retains unpinned access in the constrained table");
          }
          if (forcedColors === "none" && size >= 48) {
            const system = page.getByRole("radio", { name: htmlText(locale, "System"), exact: true });
            await system.focus();
            await page.keyboard.press("ArrowRight");
            assert.ok(await page.getByRole("radio", { name: htmlText(locale, "Light"), exact: true }).isChecked());
            await page.keyboard.press("ArrowRight");
            assert.ok(await page.getByRole("radio", { name: htmlText(locale, "Dark"), exact: true }).isChecked());
            themeKeys++;
          }
          records.push({ label, locale, kind, width, size, forcedColors, comparison, extra, ...metrics,
            focusX, jumpX, tableX, localScroll });
          if (width === 320 && (size === 16 || size === 64) && forcedColors === "none") {
            await page.emulateMedia({ media: "print" });
            assert.equal(await heading.textContent(), title);
            assert.equal(await theme.isVisible(), false);
            assert.equal(await back.first().isVisible(), false);
            assert.ok(await page.locator("h1,h2,h3").evaluateAll(elements =>
              elements.every(e => getComputedStyle(e).overflowWrap === "normal")));
            assert.ok(await page.locator(".report-title-break").evaluateAll(elements =>
              elements.every(e => getComputedStyle(e).display === "none")));
            assert.equal(await region.evaluate(e => getComputedStyle(e).display), "contents");
            printPages++;
          }
          pages++;
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  const groups = [];
  for (const [width, size, colorScheme, forcedColors] of cases) {
    const rows = records.filter(r => r.width === width && r.size === size && r.forcedColors === forcedColors);
    groups.push({ width, size, colorScheme, forcedColors, pages: rows.length,
      pageOverflow: rows.filter(r => Math.max(r.pageWidth, r.bodyWidth) > width).length,
      maximumPageWidth: Math.max(...rows.map(r => Math.max(r.pageWidth, r.bodyWidth))),
      clippedText: rows.flatMap(r => r.measured).filter(r => r.clipped).length,
      outsideOwner: rows.flatMap(r => r.measured).filter(r => r.outsideOwner).length,
      scoreWrapped: rows.filter(r => r.scoreLines > 1).length,
      focusPans: rows.filter(r => r.focusX !== 0 || r.jumpX !== 0 || r.tableX !== 0).length
    });
  }
  const overflow = records.filter(r => Math.max(r.pageWidth, r.bodyWidth) > r.width);
  const clipped = records.flatMap(r => r.measured.filter(m => m.clipped).map(m => ({ label: r.label, ...m })));
  const ownerOverflows = records.flatMap(r => r.measured.filter(m => m.outsideOwner).map(m => ({
    label: r.label, locale: r.locale, kind: r.kind, width: r.width, size: r.size, forcedColors: r.forcedColors, ...m
  })));
  // Exact prior layout has six CJK provisional h2 margin overhangs at
  // 200%/320px, with every glyph still inside the viewport. Preserve those
  // established headings instead of changing their 200% typography here.
  // All other owner overflows, including every 300/400% control/heading, fail.
  const knownMargin = ownerOverflows.filter(m => !m.clipped && m.tag === "H2" && m.width === 320 &&
    m.size === 32 && m.forcedColors === "none" && ["compare-incomplete", "compare-incompatible"].includes(m.kind) &&
    (m.locale === "zh" && ["Introduced", "Worsened"].some(k => m.text === htmlText("zh", k) + htmlText("zh", " (provisional)")) ||
      m.locale === "ja" && m.text === htmlText("ja", "Check changes") + htmlText("ja", " (provisional)")));
  const unexpectedOwner = ownerOverflows.filter(m => !knownMargin.includes(m));
  const focusPans = records.filter(r => r.focusX !== 0 || r.jumpX !== 0 || r.tableX !== 0);
  console.log(JSON.stringify({ locales: HTML_LOCALES, pages, names, jumps, scrolls, printPages, themeKeys,
    overflow: overflow.length, clipped: clipped.length, ownerOverflow: ownerOverflows.length,
    knownMargin, unexpectedOwner: unexpectedOwner.length, focusPans: focusPans.length,
    fontDigest: digest(fontRecords), groups, examples: unexpectedOwner.slice(0, 5), remote,
    chromium: browser.version(), playwright: require("playwright/package.json").version
  }));
  assert.equal(overflow.length, 0, "localized headings and controls must not create whole-page horizontal overflow");
  assert.equal(clipped.length, 0, "all localized heading/link/control text fits inside the viewport");
  assert.equal(unexpectedOwner.length, 0, "no new or enlarged-text owner-region overflows");
  assert.ok(knownMargin.length <= 6, "only the six exact pre-existing, viewport-visible 200% CJK heading margin cases are allowed");
  assert.equal(focusPans.length, 0, "keyboard navigation and local table scrolling do not pan the entire page horizontally");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
