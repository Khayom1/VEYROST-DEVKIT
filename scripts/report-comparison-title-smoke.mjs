#!/usr/bin/env node
// Offline regression: the first mobile screen at 200% default text must not
// cut off the comparison's title (and consequently its canonical gate status).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";

const repo = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
if (!process.env.DEVKIT_PLAYWRIGHT_DIR) throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require = createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR), "package.json"));
const { chromium } = require("playwright");
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-comparison-title-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
const partial = path.join(root, "partial.json"), incompatible = path.join(root, "incompatible.json");
let browser, remote = 0, pages = 0, keyboard = 0, printPages = 0, names = 0;
const metrics = [];
function run(status, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src/review-cli.js"), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, status, result.stderr || result.stdout);
  return result.stdout;
}
try {
  fs.mkdirSync(project);
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 1024 }));
  fs.writeFileSync(path.join(project, "README.md"), "# Garden notes\nThis project keeps a small log of plants and garden tasks throughout the year.\n## Installation\nDownload the notes, open them in any plain text editor, and keep them offline.\n## Usage\nWrite the date and describe what changed near the path.\n## License\nSee the license file for reuse terms.\n");
  run(0, "snapshot", project, "--config", config, "--output", before);
  fs.writeFileSync(path.join(project, "README.md"), "# Garden notes\n## Installation\n## Usage\n## License\n");
  run(0, "snapshot", project, "--config", config, "--output", after);
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 1024, ignorePatterns: ["unused/**"] }));
  run(0, "snapshot", project, "--config", config, "--output", incompatible);
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 1024 }));
  fs.writeFileSync(path.join(project, "notes.md"), "Ordinary garden notes.\n".repeat(100));
  run(4, "snapshot", project, "--config", config, "--output", partial);
  const reports = [], snapshots = [before, after, partial, incompatible];
  const sourceBytes = snapshots.map(file => fs.readFileSync(file));
  for (const [status, file, threshold, exit] of [
    ["pass", after, "high", 0], ["fail", after, "low", 1],
    ["incomplete", partial, "none", 4], ["incompatible", incompatible, "none", 4]
  ]) {
    const command = ["compare", before, file, "--fail-on", threshold];
    const canonical = run(exit, ...command, "--format", "json");
    assert.equal(JSON.parse(canonical).status, status);
    for (const locale of HTML_LOCALES) {
      const html = run(exit, ...command, "--format", "html", "--locale", locale);
      const target = path.join(root, status + "-" + locale + ".html");
      fs.writeFileSync(target, html, { flag: "wx" });
      const title = htmlText(locale, "VEYROST review — {status}", {
        status: locale === "en" ? status.toUpperCase() : htmlText(locale, status.toUpperCase())
      });
      assert.ok(title.includes(status.toUpperCase()), "canonical gate status remains visible in the localized heading");
      reports.push({ status, locale, target, title });
    }
    assert.equal(run(exit, ...command, "--format", "json"), canonical, "saved comparison machine output is unchanged");
  }
  snapshots.forEach((file, i) => assert.deepEqual(fs.readFileSync(file), sourceBytes[i]));
  browser = await chromium.launch({ headless: true });
  for (const [width, height, size] of [[320, 480, 32], [390, 480, 32], [320, 480, 16], [1280, 800, 16]]) {
    const context = await browser.newContext({ viewport: { width, height }, offline: true, serviceWorkers: "block" });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { status, locale, target, title } of reports) {
        const page = await context.newPage();
        try {
          const cdp = await context.newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.goto(pathToFileURL(target).href, { waitUntil: "load", timeout: 10000 });
          const heading = page.getByRole("heading", { name: title, level: 1, exact: true });
          assert.equal(await heading.textContent(), title);
          names++;
          const result = await heading.evaluate(el => {
            const textRects = e => {
              const range = document.createRange(); range.selectNodeContents(e);
              return [...range.getClientRects()].filter(r => r.width > 0);
            };
            const rects = textRects(el), decision = textRects(el.nextElementSibling);
            return {
              headingTop: Math.min(...rects.map(r => r.top)),
              headingBottom: Math.max(...rects.map(r => r.bottom)),
              decisionFirstBottom: decision[0].bottom,
              font: parseFloat(getComputedStyle(el).fontSize),
              body: parseFloat(getComputedStyle(document.body).fontSize),
              h2: parseFloat(getComputedStyle(document.querySelector("h2")).fontSize),
              pageWidth: document.documentElement.scrollWidth
            };
          });
          assert.equal(result.body, size, "respects the reader's browser default text size");
          assert.ok(result.font > result.body && result.font > result.h2, "title retains visible heading hierarchy");
          assert.equal(result.pageWidth, width, "no horizontal page overflow");
          if (size === 16) assert.equal(result.font, 32, "normal screen typography is unchanged");
          metrics.push({ status, locale, width, height, size, ...result });
          pages++;
          if (size === 32 && width === 320) {
            const nav = page.getByRole("navigation", { name: htmlText(locale, "Report contents"), exact: true });
            await nav.locator('a[href="#report-coverage"]').focus();
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => location.hash === "#report-coverage");
            assert.equal(await page.locator(":focus").getAttribute("id"), "report-coverage");
            await page.locator('a.report-return[href="#report-contents"]').first().focus();
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => location.hash === "#report-contents");
            assert.equal(await page.locator(":focus").getAttribute("id"), "report-contents");
            keyboard++;
            await page.emulateMedia({ media: "print" });
            assert.equal(await heading.textContent(), title);
            const print = await heading.evaluate(el => ({
              font: parseFloat(getComputedStyle(el).fontSize), body: parseFloat(getComputedStyle(document.body).fontSize)
            }));
            assert.ok(Math.abs(print.font - 2 * print.body) < .01, "print keeps the original title hierarchy");
            assert.ok(Math.abs(print.body - 11 * 96 / 72) < .01, "print body size is unchanged");
            printPages++;
          }
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  const enlarged = metrics.filter(m => m.size === 32);
  const clipped = metrics.filter(m => m.headingTop < 0 || m.headingBottom > m.height + 1);
  const below = enlarged.filter(m => m.decisionFirstBottom > m.height + 1);
  console.log(JSON.stringify({
    locales: HTML_LOCALES, pages, names, keyboard, printPages, enlarged: enlarged.length,
    clipped: clipped.length, enlargedClipped: clipped.filter(m => m.size === 32).length,
    firstDecisionLineBelow: below.length, maximumHeadingBottom: Math.max(...enlarged.map(m => m.headingBottom)),
    largestTitleHeight: Math.max(...enlarged.map(m => m.headingBottom - m.headingTop)),
    failures: clipped.slice(0, 4), remote, chromium: browser.version()
  }));
  assert.equal(clipped.length, 0, "every localized comparison title and canonical status fits the first tested screen");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
