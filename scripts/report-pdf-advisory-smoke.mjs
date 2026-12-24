#!/usr/bin/env node
// Native offline PDF pagination regression. The final advisory must remain
// readable without creating a page that contains no evidence. Requires the
// optional local Chromium/Playwright and pdftotext used by the browser suite.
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
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-pdf-advisory-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json"), before = path.join(root, "before.json");
let browser, remote = 0, count = 0, evidenceChecks = 0, advisoryChecks = 0, completeReports = 0, partialReports = 0;
const records = [];
const normalize = text => text.replace(/\s+/g, " ").trim();
// PDF extraction can insert whitespace at CJK line boundaries or between
// shaped Devanagari clusters. Check the actual Unicode text, not Poppler's
// inferred whitespace, for these three scripts only; preserve old checks.
const extractedKey = (text, locale) => ["zh", "hi", "ja"].includes(locale)
  ? normalize(text).normalize("NFC").replace(/\s/gu, "") : normalize(text);

function run(exit, bin, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src", bin), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, exit, result.stderr || result.stdout);
  return result.stdout;
}
try {
  const poppler = spawnSync("pdftotext", ["-v"], { encoding: "utf8", timeout: 5000 });
  assert.ifError(poppler.error);
  assert.equal(poppler.status, 0, "pdftotext is required for this PDF regression");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary workshop notes\n");
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 128 }));
  run(0, "review-cli.js", "snapshot", project, "--config", config, "--output", before);
  const initial = fs.readFileSync(before);
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true, serviceWorkers: "block" });
  await context.route(/^https?:/i, r => { remote++; return r.abort(); });
  const page = await context.newPage();
  // Different ordinary evidence volumes deliberately cross natural page breaks.
  // No actual repositories, sensitive material or external services are used.
  for (const target of [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30]) {
    for (let n = count; n < target; n++) {
      fs.writeFileSync(path.join(project, "workshop-notes-" + String(n + 1).padStart(2, "0") + ".md"),
        "Ordinary workshop notes.\n".repeat(25));
    }
    count = target;
    const exit = count ? 4 : 0, after = count ? path.join(root, "after-" + count + ".json") : before;
    if (count) run(exit, "review-cli.js", "snapshot", project, "--config", config, "--output", after);
    const snapshotBytes = fs.readFileSync(after);
    const command = ["compare", before, after];
    const machine = run(exit, "review-cli.js", ...command, "--format", "json");
    assert.equal(JSON.parse(machine).status, count ? "incomplete" : "pass");
    for (const locale of HTML_LOCALES) for (const comparison of [false, true]) {
      const label = [count, locale, comparison ? "compare" : "scan"].join("/");
      const html = comparison
        ? run(exit, "review-cli.js", ...command, "--format", "html", "--locale", locale)
        : run(exit, "cli.js", project, "--config", config, "--format", "html", "--locale", locale);
      const file = path.join(root, "report.html");
      fs.writeFileSync(file, html);
      await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
      const footer = normalize(await page.locator("main > p").last().innerText());
      assert.equal(footer, normalize(htmlText(locale, comparison
        ? "Generated locally. Evidence digests detect accidental changes; they do not authenticate a scan. Scores are advisory."
        : "Advisory results only. Not a security certification.")));
      const finalCheck = comparison
        ? normalize(await page.locator(".report-table-scroll > table").last().locator("tbody tr").last().locator("th small").innerText())
        : "";
      if (comparison) assert.ok(finalCheck, label + " has a canonical final check ID");
      const evidence = await page.locator(comparison ? ".comparison-finding p" : "main > ul:last-of-type > li > p")
        .allTextContents();
      assert.ok(evidence.length > 0, label + " has actual ordinary findings to preserve");
      for (const format of ["A4", "Letter"]) {
        const pdf = path.join(root, "report.pdf");
        await page.pdf({ path: pdf, format, preferCSSPageSize: true });
        const extracted = spawnSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8", timeout: 10000 });
        assert.ifError(extracted.error);
        assert.equal(extracted.status, 0, extracted.stderr);
        fs.unlinkSync(pdf);
        const pages = extracted.stdout.split("\f").map(normalize);
        if (pages.at(-1) === "") pages.pop(); // Poppler's final form feed is not a blank page.
        assert.ok(pages.length > 1 && pages.every(Boolean), label + " exercises real nonblank pages");
        const text = extractedKey(pages.join(" "), locale), tail = extractedKey(pages.at(-1), locale), footerKey = extractedKey(footer, locale);
        assert.equal(text.split(footerKey).length, 2, label + " retains the complete localized advisory exactly once");
        advisoryChecks++;
        for (const item of evidence) {
          assert.ok(text.includes(extractedKey(item, locale)), label + " retains each existing finding paragraph");
          evidenceChecks++;
        }
        for (let n = 1; n <= count; n++) {
          const name = "workshop-notes-" + String(n).padStart(2, "0") + ".md";
          assert.ok(text.includes(name), label + " retains the original coverage path");
          evidenceChecks++;
        }
        // Also catch a final page containing only a split-off suffix of the note.
        const orphan = footerKey.endsWith(tail);
        const finalCheckOnAdvisoryPage = comparison ? tail.includes(extractedKey(finalCheck, locale)) : null;
        records.push({ label, format, pages: pages.length, orphan, finalCheckOnAdvisoryPage });
        if (exit) partialReports++; else completeReports++;
      }
    }
    assert.deepEqual(fs.readFileSync(after), snapshotBytes);
    assert.deepEqual(fs.readFileSync(before), initial);
    assert.equal(run(exit, "review-cli.js", ...command, "--format", "json"), machine);
  }
  await context.close();
  assert.equal(remote, 0);
  const orphans = records.filter(record => record.orphan);
  const sharedFinalChecks = records.filter(record => record.finalCheckOnAdvisoryPage === true).length;
  const comparisonPdfs = records.filter(record => record.finalCheckOnAdvisoryPage !== null).length;
  console.log(JSON.stringify({
    locales: HTML_LOCALES, pdfs: records.length, completeReports, partialReports,
    pages: records.reduce((sum, record) => sum + record.pages, 0), advisoryChecks, evidenceChecks,
    orphanPages: orphans.length, sharedFinalChecks, comparisonPdfs, orphans, records, remote, chromium: browser.version()
  }));
  assert.equal(orphans.length, 0, "No PDF should end with a page containing only the closing advisory");
  assert.equal(sharedFinalChecks, comparisonPdfs, "Each comparison advisory shares its final PDF page with an actual final check row");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
