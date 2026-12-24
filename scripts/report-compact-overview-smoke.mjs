#!/usr/bin/env node
// Real offline comparison overview at 200% default text. A two-column count
// table should keep its classification and corresponding number in view,
// unlike the detailed check tables that still need local horizontal scrolling.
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
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-compact-overview-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
const groups = [
  ["introduced", "Introduced"], ["worsened", "Worsened"], ["persisting", "Persisting debt"],
  ["resolved", "Resolved"], ["unobserved", "Unobserved — resolution unconfirmed"]
];
const regionSelector = "#report-occurrences-scroll-help + .report-table-scroll";
let browser, remote = 0, pages = 0, names = 0, printPages = 0, stressCounts = 0;
const records = [];
function run(exit, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src/review-cli.js"), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, exit, result.stderr || result.stdout);
  return result.stdout;
}
async function ax(cdp, selector, role) {
  const { root: document } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: document.nodeId, selector });
  assert.ok(nodeId);
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  const node = nodes.find(item => item.role?.value === role && !item.ignored);
  assert.ok(node, selector + " preserves native " + role + " role");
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
    run(exit, "snapshot", project, "--config", config, "--output", snapshot);
    const args = ["compare", before, snapshot];
    const machine = run(exit, ...args, "--format", "json");
    const canonical = JSON.parse(machine), original = fs.readFileSync(snapshot);
    for (const locale of HTML_LOCALES) {
      const html = run(exit, ...args, "--format", "html", "--locale", locale);
      const file = path.join(root, locale + "-" + (partial ? "partial" : "complete") + ".html");
      fs.writeFileSync(file, html, { flag: "wx" });
      reports.push({ file, locale, partial, canonical });
    }
    assert.equal(run(exit, ...args, "--format", "json"), machine);
    assert.deepEqual(fs.readFileSync(snapshot), original);
  }
  browser = await chromium.launch({ headless: true });
  for (const [width, size] of [[320, 32], [390, 32], [640, 32], [320, 16], [1280, 16]]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, offline: true, serviceWorkers: "block" });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { file, locale, partial, canonical } of reports) {
        const page = await context.newPage();
        try {
          const label = [locale, partial ? "partial" : "complete", width, size].join("/");
          const cdp = await context.newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
          const region = page.locator(regionSelector), table = region.locator("table");
          const caption = htmlText(locale, "Finding occurrences");
          assert.equal(await page.getByRole("table", { name: caption, exact: true }).count(), 1);
          assert.equal((await ax(cdp, regionSelector, "region")).name, caption);
          assert.equal((await ax(cdp, regionSelector + " table", "table")).name, caption);
          names++;
          const rowNames = await table.getByRole("rowheader").allTextContents();
          assert.deepEqual(rowNames, groups.map(([, title]) => htmlText(locale, title)));
          const values = await table.getByRole("cell").allTextContents();
          assert.deepEqual(values, groups.map(([key]) => String(canonical[key].length)), label + " retains actual canonical counts");
          assert.equal(await table.getByRole("columnheader").count(), 2);
          assert.equal(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)), size);
          const hint = page.locator("#report-occurrences-scroll-help");
          if (size === 32) {
            const metrics = await region.evaluate(el => {
              const table = el.querySelector("table"), display = getComputedStyle(el).display;
              if (display !== "contents") el.scrollLeft = el.scrollWidth;
              const box = display === "contents" ? table.getBoundingClientRect() : el.getBoundingClientRect();
              const range = cell => {
                const r = document.createRange(); r.selectNodeContents(cell);
                return [...r.getClientRects()].filter(rect => rect.width > 0);
              };
              const full = cell => range(cell).every(r => r.left >= box.left - 1 && r.right <= box.right + 1);
              const any = cell => range(cell).some(r => r.right > box.left && r.left < box.right);
              return {
                display, pageWidth: document.documentElement.scrollWidth,
                rows: [...table.querySelectorAll("tbody tr")].map(row => ({
                  label: full(row.firstElementChild), anyLabel: any(row.firstElementChild),
                  count: full(row.lastElementChild), countLines: range(row.lastElementChild).length,
                  height: row.getBoundingClientRect().height
                })),
                headers: [...table.querySelectorAll("thead th")].every(full)
              };
            });
            assert.equal(metrics.pageWidth, width, label + " keeps page reflow");
            const description = (await ax(cdp, regionSelector, "region")).description;
            const hidden = !await hint.isVisible();
            // Tab from the selected theme radio should reach an actual count
            // detail link rather than a pointless empty scroll region.
            await page.locator("#report-theme-system").focus();
            await page.keyboard.press("Tab");
            const focus = page.locator(":focus");
            const detailLink = await focus.evaluate(el => el.matches(".comparison-jump"));
            if (detailLink) {
              const href = await focus.getAttribute("href");
              await page.keyboard.press("Enter");
              await page.waitForFunction(hash => location.hash === hash, href);
              assert.equal(await page.locator(":focus").getAttribute("id"), href.slice(1));
            }
            if (metrics.display === "contents") {
              // Exercise a long benign display number without changing the
              // saved report or machine output; restore the DOM immediately.
              const stress = await table.locator("tbody tr td").first().evaluate(el => {
                const saved = el.textContent;
                try {
                  el.textContent = "123456";
                  const r = document.createRange(); r.selectNodeContents(el);
                  const rects = [...r.getClientRects()].filter(x => x.width > 0);
                  const box = el.closest("table").getBoundingClientRect();
                  return rects.length === 1 && rects.every(x => x.left >= box.left - 1 && x.right <= box.right + 1);
                } finally { el.textContent = saved; }
              });
              assert.ok(stress, label + " retains a six-digit count on one line at 200% text");
              stressCounts++;
            }
            records.push({ label, width, ...metrics, description, hidden, detailLink });
            if (width === 320) {
              await page.emulateMedia({ media: "print" });
              assert.equal(await region.evaluate(el => getComputedStyle(el).display), "contents");
              assert.equal(await hint.isVisible(), false);
              assert.equal(await table.locator("caption").evaluate(el => getComputedStyle(el).position), "static");
              assert.deepEqual(await table.getByRole("cell").allTextContents(), values);
              assert.deepEqual(await table.getByRole("rowheader").allTextContents(), rowNames);
              printPages++;
            }
          } else {
            // The normal responsive and desktop layouts are not part of the
            // fix; the previous screen-only table behavior remains intact.
            const expected = width === 320 && locale !== "en" ? "block" : "contents";
            assert.equal(await region.evaluate(el => getComputedStyle(el).display), expected);
          }
          pages++;
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  const rows = records.flatMap(r => r.rows);
  const phone = records.filter(r => r.width <= 390), phoneRows = phone.flatMap(r => r.rows);
  const missing = rows.filter(row => !row.label || !row.count);
  const wrong = records.filter(r => r.display !== "contents" || !r.hidden || r.description || !r.detailLink || !r.headers);
  console.log(JSON.stringify({
    locales: HTML_LOCALES, pages, names, printPages, enlargedTables: records.length, pairedRows: rows.length - missing.length,
    missingPairs: missing.length, phoneMissingPairs: phoneRows.filter(row => !row.label || !row.count).length,
    phoneMissingAllLabel: phoneRows.filter(row => !row.anyLabel).length,
    unnecessaryScrollOrFocus: wrong.length, maxRowHeight: Math.max(...rows.map(row => row.height)), stressCounts, remote, chromium: browser.version()
  }));
  assert.equal(missing.length, 0, "each visible overview count retains its complete corresponding row label");
  assert.equal(wrong.length, 0, "compact overview needs no misleading scroll instruction or empty keyboard stop");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
