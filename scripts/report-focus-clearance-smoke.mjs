#!/usr/bin/env node
// Actual offline keyboard anchor jumps at normal and enlarged default text.
// A focused heading must not lose the top of its visible focus outline at the
// viewport edge. Retain native heading semantics, contrast and print behavior.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HTML_LOCALES } from "../src/html-locale.js";

const repo = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
if (!process.env.DEVKIT_PLAYWRIGHT_DIR) throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require = createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR), "package.json"));
const { chromium } = require("playwright");
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-focus-clearance-"));
const project = path.join(root, "project"), config = path.join(root, "budget.json");
const before = path.join(root, "before.json"), after = path.join(root, "after.json");
let browser, remote = 0, pages = 0, printPages = 0, headingNames = 0;
const records = [];
function run(exit, bin, ...args) {
  const result = spawnSync(process.execPath, [path.join(repo, "src", bin), ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, exit, result.stderr || result.stdout);
  return result.stdout;
}
function contrast(foreground, backgrounds) {
  const parse = color => {
    if (color === "transparent") return { rgb: [0, 0, 0], alpha: 0 };
    const match = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
    assert.ok(match, "browser-computed RGB focus color");
    return { rgb: match.slice(1, 4).map(Number), alpha: match[4] === undefined ? 1 : Number(match[4]) };
  };
  const fg = parse(foreground);
  // Forced-color transparent surfaces can be rgba(255,255,255,0), not
  // necessarily transparent black. Resolve the actual ancestor backgrounds
  // before compositing a translucent focus color.
  let bg;
  for (const color of [...backgrounds].reverse()) {
    const layer = parse(color);
    if (layer.alpha === 1) bg = layer.rgb;
    else if (layer.alpha > 0 && bg) bg = layer.rgb.map((channel, i) => channel * layer.alpha + bg[i] * (1 - layer.alpha));
  }
  assert.ok(bg, "report has an opaque background for focus contrast measurement");
  const visible = fg.rgb.map((channel, i) => channel * fg.alpha + bg[i] * (1 - fg.alpha));
  const luminance = rgb => {
    const values = rgb.map(part => {
      const c = part / 255;
      return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    });
    return .2126 * values[0] + .7152 * values[1] + .0722 * values[2];
  };
  const [dark, light] = [luminance(visible), luminance(bg)].sort((a, b) => a - b);
  return (light + .05) / (dark + .05);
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
      const file = path.join(root, [locale, partial ? "partial" : "complete", comparison ? "compare" : "scan"].join("-") + ".html");
      fs.writeFileSync(file, html, { flag: "wx" });
      reports.push({ file, locale, partial, comparison });
    }
    assert.deepEqual(fs.readFileSync(snapshot), saved);
  }
  browser = await chromium.launch({ headless: true });
  // Normal mobile/desktop and the already-correct enlarged layout, plus both
  // forced-color palettes at normal text. All are actual browser settings.
  const cases = [
    [320, 16, "light", "none"], [390, 16, "dark", "none"], [1280, 16, "light", "none"],
    [320, 32, "light", "none"], [390, 32, "dark", "none"],
    [320, 16, "light", "active"], [320, 16, "dark", "active"]
  ];
  for (const [width, size, colorScheme, forcedColors] of cases) {
    const context = await browser.newContext({
      viewport: { width, height: 480 }, colorScheme, forcedColors, offline: true, serviceWorkers: "block"
    });
    await context.route(/^https?:/i, r => { remote++; return r.abort(); });
    try {
      for (const { file, locale, partial, comparison } of reports) {
        const page = await context.newPage();
        try {
          const label = [locale, partial ? "partial" : "complete", comparison ? "compare" : "scan", width, size, colorScheme, forcedColors].join("/");
          const cdp = await context.newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: Math.round(size * .75) } });
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 10000 });
          assert.equal(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)), size);
          const jump = async (link, hash) => {
            await link.focus(); await page.keyboard.press("Enter");
            await page.waitForFunction(h => location.hash === h, hash);
            const focused = page.locator(":focus");
            assert.equal(await focused.getAttribute("id"), hash.slice(1));
            assert.equal(await focused.evaluate(el => el.tagName), "H2");
            const title = await focused.innerText();
            assert.equal(await page.getByRole("heading", { level: 2, name: title, exact: true }).count(), 1);
            headingNames++;
            const m = await focused.evaluate(e => {
              const box = e.getBoundingClientRect(), style = getComputedStyle(e);
              const backgrounds = [];
              for (let element = e; element; element = element.parentElement) {
                backgrounds.push(getComputedStyle(element).backgroundColor);
              }
              return {
                top: box.top, bottom: box.bottom, left: box.left, right: box.right, viewport: innerHeight, viewportWidth: innerWidth,
                outline: parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
                outlineWidth: parseFloat(style.outlineWidth), style: style.outlineStyle,
                focusVisible: e.matches(":focus-visible"), foreground: style.outlineColor, backgrounds,
                scrollMargin: parseFloat(style.scrollMarginBlockStart)
              };
            });
            const ratio = contrast(m.foreground, m.backgrounds);
            assert.ok(ratio >= 3, label + " has a contrasting focus ring");
            assert.ok(m.style === "solid" && m.outlineWidth >= 2 && m.focusVisible, label + " retains visible keyboard focus");
            records.push({
              label, size, width, forcedColors, colorScheme, hash, contrast: ratio, ...m,
              clippedTop: m.top - m.outline < 0,
              clippedBottom: m.bottom + m.outline > m.viewport,
              clippedSide: m.left - m.outline < 0 || m.right + m.outline > m.viewportWidth
            });
          };
          const targets = comparison
            ? ["#report-coverage", "#report-persisting", "#report-checks"]
            : ["#report-coverage", "#report-checks", "#report-findings"];
          for (const hash of targets) {
            await jump(page.locator('nav a[href="' + hash + '"]'), hash);
            await jump(page.locator('a.report-return[href="#report-contents"]').first(), "#report-contents");
          }
          if (width === 320 && size === 16 && forcedColors === "none") {
            await page.emulateMedia({ media: "print" });
            const print = await page.locator(":focus").evaluate(e => ({
              outline: getComputedStyle(e).outlineStyle,
              margin: getComputedStyle(e).scrollMarginBlockStart
            }));
            assert.equal(print.outline, "none", "screen focus indicators do not appear in print");
            assert.equal(print.margin, "0px", "screen-only anchor clearance does not change print");
            printPages++;
          }
          pages++;
        } finally { await page.close(); }
      }
    } finally { await context.close(); }
  }
  assert.equal(remote, 0);
  const clipped = records.filter(r => r.clippedTop || r.clippedBottom || r.clippedSide);
  const normal = records.filter(r => r.size === 16 && r.forcedColors === "none");
  const enlarged = records.filter(r => r.size === 32);
  const forced = records.filter(r => r.forcedColors === "active");
  console.log(JSON.stringify({
    locales: HTML_LOCALES, pages, jumps: records.length, headingNames, printPages,
    normalJumps: normal.length, normalClipped: normal.filter(r => r.clippedTop).length,
    enlargedJumps: enlarged.length, enlargedClipped: enlarged.filter(r => r.clippedTop).length,
    forcedJumps: forced.length, forcedClipped: forced.filter(r => r.clippedTop).length,
    clipped: clipped.length, minTopClearance: Math.min(...records.map(r => r.top - r.outline)),
    minimumFocusContrast: Math.min(...records.map(r => r.contrast)),
    examples: clipped.slice(0, 3), remote, chromium: browser.version(), playwright: require("playwright/package.json").version
  }));
  assert.equal(clipped.length, 0, "keyboard anchor jumps keep the complete focus outline inside the viewport");
} finally {
  if (browser) await browser.close();
  fs.rmSync(root, { recursive: true, force: true });
}
