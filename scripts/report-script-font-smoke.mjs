#!/usr/bin/env node
// Actual offline SC/JP Han and Devanagari glyph acceptance. Requires the same
// local Chromium/Playwright and Poppler tools as the report suite, plus already
// installed script fonts from the generated fallback stacks. No font installs,
// web fonts or network requests are performed.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { htmlDocumentLanguage, htmlText } from "../src/html-locale.js";

const repo = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
if (!process.env.DEVKIT_PLAYWRIGHT_DIR) throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require = createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR), "package.json"));
const { chromium } = require("playwright");
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-script-font-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
const unicodePath = "notes-图书-नोट-日本語.md";
const expectedFonts = {
  zh: ["Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC"],
  hi: ["Noto Sans Devanagari", "Nirmala UI", "Mangal"],
  ja: ["Noto Sans CJK JP", "Yu Gothic", "Hiragino Kaku Gothic ProN"]
};
const contents = { zh: "本报告内容", hi: "इस रिपोर्ट में", ja: "このレポートの内容" };
const compact = value => value.normalize("NFC").replace(/\s/gu, "");
let browser, remote = 0, pages = 0, names = 0, fontChecks = 0, keyboard = 0, pdfs = 0, pdfFonts = 0, pdfPaths = 0;
const families = new Set();
function run(exit, bin, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src", bin), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, exit, result.stderr || result.stdout);
  return result.stdout;
}
function poppler(command, ...args) {
  const result = spawnSync(command, args, { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
async function fontsFor(cdp, selector) {
  const { root: dom } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: dom.nodeId, selector });
  assert.ok(nodeId, selector + " exists");
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  assert.ok(fonts.length && fonts.every(font => !font.isCustomFont), selector + " uses installed local fonts");
  return fonts;
}
try {
  poppler("pdftotext", "-v"); poppler("pdffonts", "-v");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary workshop notes\n");
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 128 }));
  run(0, "review-cli.js", "snapshot", project, "--config", config, "--output", before);
  const reports = [];
  for (const partial of [false, true]) {
    if (partial) fs.writeFileSync(path.join(project, unicodePath), "Ordinary workshop notes.\n".repeat(40));
    const exit = partial ? 4 : 0, snapshot = partial ? after : before;
    if (partial) run(exit, "review-cli.js", "snapshot", project, "--config", config, "--output", snapshot);
    const savedBytes = fs.readFileSync(snapshot);
    for (const locale of Object.keys(expectedFonts)) for (const comparison of [false, true]) {
      const html = comparison
        ? run(exit, "review-cli.js", "compare", before, snapshot, "--format", "html", "--locale", locale)
        : run(exit, "cli.js", project, "--config", config, "--format", "html", "--locale", locale);
      assert.doesNotMatch(html, /@font-face|<script\b|<link\b/i, "reports do not import any font or external script");
      const file = path.join(root, [locale, partial ? "partial" : "complete", comparison ? "compare" : "scan"].join("-") + ".html");
      fs.writeFileSync(file, html, { flag: "wx" });
      reports.push({ locale, partial, comparison, file });
    }
    assert.deepEqual(fs.readFileSync(snapshot), savedBytes);
  }
  browser = await chromium.launch({ headless: true });
  for (const [width, size] of [[320, 32], [390, 16], [1280, 16]]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, offline: true, serviceWorkers: "block" });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { locale, partial, comparison, file } of reports) {
        const page = await context.newPage();
        try {
          const label = [locale, partial ? "partial" : "complete", comparison ? "compare" : "scan", width, size].join("/");
          const cdp = await context.newCDPSession(page);
          await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
          assert.equal(await page.locator("html").getAttribute("lang"), htmlDocumentLanguage(locale));
          assert.equal(await page.getByRole("heading", { name: contents[locale], level: 2, exact: true }).count(), 1);
          names++;
          const selected = [];
          for (const selector of ["#report-contents", comparison ? ".status" : ".coverage"]) {
            const fonts = await fontsFor(cdp, selector);
            const font = fonts.find(item => expectedFonts[locale].includes(item.familyName) && item.glyphCount > 0);
            assert.ok(font, label + " selects the correct installed script family in " + selector);
            selected.push(font);
            families.add(font.familyName);
            fontChecks++;
          }
          if (comparison && partial) {
            const fonts = await fontsFor(cdp, "code");
            if (locale !== "hi") {
              const allowed = locale === "zh" ? ["Noto Sans Mono CJK SC", "Microsoft YaHei"] : ["Noto Sans Mono CJK JP", "Yu Gothic"];
              const font = fonts.find(item => allowed.includes(item.familyName) && item.glyphCount > 0);
              assert.ok(font, label + " selects the matching Han monospace family");
              families.add(font.familyName);
              fontChecks++;
            }
          }
          assert.ok(await page.locator("span[lang=en]").count(), "original English evidence retains its language marker");
          assert.equal(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)), size);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + " no page overflow");
          const nav = page.getByRole("navigation", { name: htmlText(locale, "Report contents"), exact: true });
          const coverage = nav.locator('a[href="#report-coverage"]');
          await coverage.focus(); await page.keyboard.press("Enter");
          await page.waitForFunction(() => location.hash === "#report-coverage");
          assert.equal(await page.locator(":focus").getAttribute("id"), "report-coverage");
          const back = page.locator('a.report-return[href="#report-contents"]').first();
          await back.focus(); await page.keyboard.press("Enter");
          await page.waitForFunction(() => location.hash === "#report-contents");
          assert.equal(await page.locator(":focus").getAttribute("id"), "report-contents");
          keyboard++;
          if (width === 390) {
            const title = comparison
              ? await page.locator("h1").innerText()
              : htmlText(locale, "Repository health report");
            const advisory = await page.locator("main > p").last().innerText();
            for (const format of ["A4", "Letter"]) {
              const pdf = path.join(root, "report.pdf");
              await page.pdf({ path: pdf, format, preferCSSPageSize: true });
              const text = compact(poppler("pdftotext", "-layout", pdf, "-"));
              assert.ok(text.includes(compact(title)), label + " PDF contains the original localized title");
              assert.ok(text.includes(compact(advisory)), label + " PDF contains the complete localized advisory");
              if (partial) {
                assert.ok(text.includes(compact(unicodePath)), label + " PDF retains the original mixed-script path");
                pdfPaths++;
              }
              // The browser's PDF should actually embed a font selected for
              // the script, rather than silently substitute a missing glyph.
              const fonts = poppler("pdffonts", pdf);
              assert.ok(selected.some(font => font.postScriptName && fonts.includes(font.postScriptName)), label + " PDF contains the actual selected font");
              pdfFonts++;
              fs.unlinkSync(pdf);
              pdfs++;
            }
          }
          pages++;
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  console.log(JSON.stringify({
    status: "passed", locales: Object.keys(expectedFonts), pages, names, fontChecks,
    keyboard, pdfs, pdfFonts, pdfPaths, families: [...families], remote, chromium: browser.version()
  }));
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
