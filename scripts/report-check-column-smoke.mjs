#!/usr/bin/env node
// Real offline table readability: when space allows, keep each detailed
// check name in view while reading the later columns. Verify reachability
// of every original cell, native semantics, keyboard scrolling and print.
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
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-check-column-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
const selector = "#report-checks-scroll-help + .report-table-scroll";
let browser, remote = 0, pages = 0, printPages = 0, scrolls = 0, nativeNames = 0,
  extremePages = 0, extremeCells = 0, extremeReachable = 0;
const records = [];
function run(exit, bin, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src", bin), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, exit, result.stderr || result.stdout);
  return result.stdout;
}
async function ax(cdp, query, role) {
  const { root: document } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: document.nodeId, selector: query });
  assert.ok(nodeId);
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  const node = nodes.find(item => item.role?.value === role && !item.ignored);
  assert.ok(node, query + " retains native " + role);
  return { name: node.name?.value || "", description: node.description?.value || "" };
}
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
    for (const locale of HTML_LOCALES) for (const comparison of [false, true]) {
      const html = comparison
        ? run(exit, "review-cli.js", "compare", before, snapshot, "--format", "html", "--locale", locale)
        : run(exit, "cli.js", project, "--config", config, "--format", "html", "--locale", locale);
      const file = path.join(root, [locale, partial, comparison].join("-") + ".html");
      fs.writeFileSync(file, html, { flag: "wx" });
      reports.push({ file, locale, partial, comparison });
    }
    assert.deepEqual(fs.readFileSync(snapshot), saved);
  }
  browser = await chromium.launch({ headless: true });
  const cases = [
    [320, 16, "light", "none"], [390, 16, "dark", "none"], [480, 16, "dark", "none"],
    [640, 32, "light", "none"], [320, 32, "light", "none"], [390, 32, "dark", "none"],
    [1280, 16, "light", "none"], [320, 16, "light", "active"], [640, 32, "dark", "active"],
    [1200, 64, "light", "none"]
  ];
  for (const [width, size, colorScheme, forcedColors] of cases) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme, forcedColors, offline: true, serviceWorkers: "block" });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { file, locale, partial, comparison } of reports) {
        const page = await context.newPage();
        try {
          const label = [locale, partial, comparison, width, size, colorScheme, forcedColors].join("/");
          const cdp = await context.newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
          const region = page.locator(selector), table = region.locator("table");
          const caption = htmlText(locale, comparison ? "Before and after check results" : "Repository health checks");
          const hint = page.locator("#report-checks-scroll-help");
          const native = await ax(cdp, selector + " table", "table");
          assert.equal(native.name, caption);
          assert.equal(native.description, partial ? (comparison
            ? htmlText(locale, "These check changes are provisional until both snapshots are complete and compatible.")
            : "(" + htmlText(locale, "incomplete coverage") + ")") : "");
          assert.equal((await ax(cdp, selector, "region")).name, caption);
          assert.equal(await table.getByRole("columnheader").count(), comparison ? 4 : 3);
          const labels = await table.getByRole("rowheader").allTextContents();
          const values = await table.getByRole("cell").allTextContents();
          assert.ok(labels.length > 0);
          assert.equal(values.length, labels.length * (comparison ? 3 : 2));
          nativeNames += labels.length + 2;
          assert.equal(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)), size);
          const eligible = (size === 16 && width <= 480 && locale !== "en") || (size === 32 && width === 640);
          // A large viewport can still have a constrained table because the
          // report itself caps its width. At 400% default text, test ordinary
          // unpinned cell reachability rather than forcing labels into it.
          const extreme = size === 64 && width === 1200;
          const overflow = await region.evaluate(el => getComputedStyle(el).display === "block" && el.scrollWidth > el.clientWidth + 1);
          const description = (await ax(cdp, selector, "region")).description;
          if (overflow) {
            assert.ok(await hint.isVisible());
            assert.equal(description, htmlText(locale, "Scroll sideways if needed to read all columns (Left/Right keys)."));
            await region.focus();
            await page.keyboard.press("ArrowRight");
            await page.waitForFunction(() => document.activeElement.scrollLeft > 0, null, { timeout: 3000 });
            assert.equal(await page.evaluate(() => scrollX), 0);
            scrolls++;
          }
          const metrics = await region.evaluate((el, eligible) => {
            const table = el.querySelector("table");
            const scroll = getComputedStyle(el).display === "block";
            const bounds = scroll ? el.getBoundingClientRect() : table.getBoundingClientRect();
            const rows = [...table.querySelectorAll("tr")];
            const rangeRects = cell => {
              const range = document.createRange(); range.selectNodeContents(cell);
              return [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0);
            };
            const extent = cell => {
              const rects = rangeRects(cell);
              return { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)) };
            };
            const inside = (cell, left, right) => {
              const rects = rangeRects(cell);
              return rects.length > 0 && rects.every(r => r.left >= left - 1 && r.right <= right + 1);
            };
            const luminance = color => {
              const rgb = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
              if (!rgb) return null;
              return rgb.slice(1).map(x => Number(x) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
                .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
            };
            const contrast = (fg, bg) => {
              const a = luminance(fg), b = luminance(bg);
              return a === null || b === null ? 0 : (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
            };
            if (scroll) el.scrollLeft = el.scrollWidth;
            const positions = rows.map(row => {
              const first = row.firstElementChild, last = row.lastElementChild;
              const style = getComputedStyle(first), sticky = style.position === "sticky";
              const label = inside(first, bounds.left, bounds.right);
              const afterLabel = sticky ? Math.max(bounds.left, first.getBoundingClientRect().right) : bounds.left;
              const value = inside(last, afterLabel, bounds.right);
              const small = first.querySelector("small");
              const divider = getComputedStyle(first, "::after");
              const boundary = divider.content !== "none" && divider.borderInlineEndStyle === "solid" &&
                parseFloat(divider.borderInlineEndWidth) >= 1 && divider.pointerEvents === "none";
              const ratio = sticky ? Math.min(contrast(style.color, style.backgroundColor), small
                ? contrast(getComputedStyle(small).color, style.backgroundColor) : Infinity,
                contrast(divider.borderInlineEndColor, style.backgroundColor)) : null;
              return { sticky, boundary, label, value, height: row.getBoundingClientRect().height, ratio };
            });
            // Each cell must be fully readable somewhere in the scroll range,
            // not simply present underneath an opaque pinned row header.
            let reachable = 0, cells = 0, hitChecks = 0;
            if (eligible) for (const row of rows) {
              const first = row.firstElementChild;
              row.scrollIntoView({ block: "center", inline: "nearest" });
              if (scroll) el.scrollLeft = 0;
              const max = scroll ? el.scrollWidth - el.clientWidth : 0;
              const left = getComputedStyle(first).position === "sticky" ? first.getBoundingClientRect().right : bounds.left;
              for (const cell of [...row.children].slice(1)) {
                cells++;
                if (scroll) el.scrollLeft = 0;
                const { left: start, right: end } = extent(cell);
                // Find a scroll position that does not hide any of this
                // cell's text behind the first column or beyond the edge.
                const low = Math.max(0, Math.ceil(end - bounds.right));
                const high = Math.min(max, Math.floor(start - left));
                if (low > high + 1) continue;
                if (scroll) el.scrollLeft = Math.max(0, Math.min(max, Math.round((low + high) / 2)));
                if (!inside(cell, left, bounds.right)) continue;
                const rects = rangeRects(cell);
                const unobscured = rects.every(r => {
                  const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
                  return hit?.closest("td,th") === cell;
                });
                if (!unobscured) continue;
                reachable++; hitChecks += rects.length;
              }
            }
            if (scroll) el.scrollLeft = el.scrollWidth;
            const caption = inside(table.querySelector("caption"), bounds.left, bounds.right);
            return { positions, reachable, cells, hitChecks, caption, scroll, max: scroll ? el.scrollWidth - el.clientWidth : 0,
              pageWidth: document.documentElement.scrollWidth };
          }, eligible || extreme);
          if (!extreme) assert.equal(metrics.pageWidth, width, label + " keeps whole-page reflow");
          // In non-eligible layouts the existing native table, including
          // the narrow 200% scroll behavior, must not acquire sticky cells.
          if (!eligible) assert.ok(metrics.positions.every(r => !r.sticky && !r.boundary), label + " leaves the original layout");
          if (eligible) records.push({ label, width, size, forcedColors, ...metrics });
          if (extreme) {
            assert.ok(overflow, label + " keeps ordinary local scrolling at the report width cap");
            assert.equal(metrics.reachable, metrics.cells, label + " leaves all existing data reachable");
            extremePages++;
            extremeCells += metrics.cells;
            extremeReachable += metrics.reachable;
          }
          if (width === 320 && size === 16 && forcedColors === "none") {
            await page.emulateMedia({ media: "print" });
            assert.equal(await region.evaluate(el => getComputedStyle(el).display), "contents");
            assert.equal(await hint.isVisible(), false);
            assert.ok(await table.locator("tr > :first-child").evaluateAll(cells => cells.every(cell => {
              const css = getComputedStyle(cell);
              return css.position === "static" && css.backgroundColor === "rgba(0, 0, 0, 0)" && getComputedStyle(cell, "::after").content === "none";
            })));
            assert.deepEqual(await table.getByRole("rowheader").allTextContents(), labels);
            assert.deepEqual(await table.getByRole("cell").allTextContents(), values);
            printPages++;
          }
          pages++;
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  const positions = records.flatMap(r => r.positions);
  const normal = records.filter(r => r.forcedColors === "none");
  const scrolling = normal.filter(r => r.max > 1);
  const failures = records.filter(r => r.positions.some(p => !p.label || !p.value || !p.sticky || !p.boundary || p.ratio < 4.5) ||
    r.reachable !== r.cells || !r.caption);
  console.log(JSON.stringify({
    locales: HTML_LOCALES, pages, nativeNames, printPages, scrolls, eligible: records.length,
    extremePages, extremeCells, extremeReachable,
    normalTables: normal.length, normalScrollingTables: scrolling.length,
    normalScrollingPairs: scrolling.flatMap(r => r.positions).filter(p => p.label && p.value).length,
    normalScrollingRows: scrolling.flatMap(r => r.positions).length,
    labelledPairs: positions.filter(p => p.label && p.value).length, rows: positions.length,
    reachableCells: records.reduce((sum, r) => sum + r.reachable, 0), cells: records.reduce((sum, r) => sum + r.cells, 0),
    hitChecks: records.reduce((sum, r) => sum + r.hitChecks, 0),
    maximumRowHeight16: Math.max(...records.filter(r => r.size === 16).flatMap(r => r.positions.map(p => p.height))),
    maximumRowHeight32: Math.max(...records.filter(r => r.size === 32).flatMap(r => r.positions.map(p => p.height))),
    boundaries: positions.filter(p => p.boundary).length,
    minimumStickyContrast: Math.min(...positions.filter(p => p.sticky).map(p => p.ratio)),
    failures: failures.length, examples: failures.slice(0, 3), remote, chromium: browser.version(), playwright: require("playwright/package.json").version
  }));
  assert.equal(failures.length, 0, "detailed check labels and every value stay readable without overlay, while captions and native layout survive");
  assert.ok(records.every(r => r.positions.every(p => p.height <= r.size * 1.6 * 6 + 20)), "avoid excessively tall rows");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
