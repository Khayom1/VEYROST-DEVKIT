#!/usr/bin/env node
// Offline native accessibility-tree regression: the scrolling hint belongs
// only to a usable scroll region, not to ordinary desktop or printed tables.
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
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-table-hint-ax-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
let browser, remote = 0, pages = 0, names = 0, narrowDescriptions = 0, keyboard = 0,
  hiddenDescriptions = 0, desktopDescriptions = 0, printDescriptions = 0, compactDescriptions = 0, compactRegions = 0;
const wrong = [];
function run(status, bin, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src", bin), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, status, result.stderr || result.stdout);
  return result.stdout;
}
async function axNodes(cdp, selector, role) {
  const { root: document } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: document.nodeId, selector });
  return Promise.all(nodeIds.map(async nodeId => {
    const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
    const node = nodes.find(n => n.role?.value === role && !n.ignored);
    assert.ok(node, selector + " retains the native " + role + " role");
    return { name: node.name?.value || "", description: node.description?.value || "" };
  }));
}
try {
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary workshop notes\n");
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 128 }));
  const files = [];
  for (const partial of [false, true]) {
    if (partial) fs.writeFileSync(path.join(project, "notes.md"), "Ordinary workshop notes.\n".repeat(40));
    const snapshot = partial ? after : before, status = partial ? 4 : 0;
    run(status, "review-cli.js", "snapshot", project, "--config", config, "--output", snapshot);
    for (const locale of HTML_LOCALES) {
      for (const comparison of [false, true]) {
        const html = comparison
          ? run(status, "review-cli.js", "compare", before, snapshot, "--format", "html", "--locale", locale)
          : run(status, "cli.js", project, "--config", config, "--format", "html", "--locale", locale);
        const file = path.join(root, [locale, partial ? "partial" : "complete", comparison ? "compare" : "scan"].join("-") + ".html");
        fs.writeFileSync(file, html, { flag: "wx" });
        files.push({ file, locale, partial, comparison });
      }
    }
  }
  browser = await chromium.launch({ headless: true });
  // Separate media/layout states to make both the false desktop/print guidance
  // and the necessary narrow-screen description measurable on the same files.
  for (const [mode, width, size] of [["desktop", 1280, 16], ["narrow", 320, 32], ["narrow", 390, 32], ["print", 320, 32]]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, offline: true, serviceWorkers: "block" });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { file, locale, partial, comparison } of files) {
        const page = await context.newPage();
        try {
          const label = [locale, partial ? "partial" : "complete", comparison ? "compare" : "scan", mode, width].join("/");
          const cdp = await context.newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.emulateMedia({ media: mode === "print" ? "print" : "screen" });
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
          const t = key => htmlText(locale, key);
          const captions = comparison ? [t("Finding occurrences"), t("Before and after check results")] : [t("Repository health checks")];
          const expectedHint = t("Scroll sideways if needed to read all columns (Left/Right keys).");
          const regions = await axNodes(cdp, ".report-table-scroll", "region");
          const tables = await axNodes(cdp, ".report-table-scroll > table", "table");
          assert.deepEqual(regions.map(r => r.name), captions, label + " retains region names");
          assert.deepEqual(tables.map(r => r.name), captions, label + " retains native caption names");
          names += regions.length;
          // The evidence table's own coverage caveat is separate from the
          // scroll-region hint, and must survive in every layout and locale.
          if (partial) {
            const expected = comparison
              ? t("These check changes are provisional until both snapshots are complete and compatible.")
              : "(" + t("incomplete coverage") + ")";
            assert.equal(tables.at(-1).description, expected, label + " retains evidence confidence");
          } else assert.equal(tables.at(-1).description, "", label + " complete evidence has no caveat");
          for (const [index, description] of regions.map(r => r.description).entries()) {
            const region = page.locator(".report-table-scroll").nth(index);
            const hintId = await region.getAttribute("aria-describedby");
            const hint = page.locator("#" + hintId);
            assert.equal(await hint.count(), 1, label + " hint reference is valid");
            const metrics = await region.evaluate(el => ({ display: getComputedStyle(el).display, scroll: el.scrollWidth, width: el.clientWidth }));
            const compact = mode === "narrow" && hintId === "report-occurrences-scroll-help";
            if (mode === "narrow" && !compact) {
              assert.equal(metrics.display, "block");
              assert.ok(metrics.scroll > metrics.width, label + " really needs sideways scrolling");
              assert.ok(await hint.isVisible());
              assert.equal(description, expectedHint, label + " announces the visible localized hint");
              narrowDescriptions++;
              await region.focus();
              assert.ok(await region.evaluate(el => el === document.activeElement && el.matches(":focus-visible")));
              await page.keyboard.press("ArrowRight");
              await page.waitForFunction(i => document.querySelectorAll(".report-table-scroll")[i].scrollLeft > 0, index, { timeout: 3000 });
              keyboard++;
            } else {
              assert.equal(metrics.display, "contents");
              assert.equal(await hint.isVisible(), false, label + " no visible scrolling instructions");
              hiddenDescriptions++;
              if (compact) compactRegions++;
              if (description) {
                if (compact) compactDescriptions++;
                else if (mode === "desktop") desktopDescriptions++;
                else printDescriptions++;
                wrong.push(label + "/region-" + index);
              }
            }
          }
          pages++;
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  console.log(JSON.stringify({ locales: HTML_LOCALES, pages, names, narrowDescriptions, keyboard, hiddenDescriptions,
    desktopDescriptions, printDescriptions, compactRegions, compactDescriptions, wrong: wrong.slice(0, 4), remote, chromium: browser.version() }));
  assert.equal(wrong.length, 0, "Hidden scrolling instructions must not be announced for non-scrolling desktop/print/compact tables");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
