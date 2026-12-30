#!/usr/bin/env node
// Synthetic, offline report acceptance. This does not install a runtime dependency.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { analyzeRepository } from "../src/engine.js";
import { renderHtml } from "../src/html-report.js";
import { renderSvg } from "../src/svg-report.js";

const repo = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const dependencyRoot = process.env.DEVKIT_PLAYWRIGHT_DIR;
if (!dependencyRoot) throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require = createRequire(path.join(path.resolve(dependencyRoot), "package.json"));
const { chromium } = require("playwright");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-report-browser-"));
const project = path.join(temporary, "project");
const evidence = path.join(temporary, "evidence");
fs.mkdirSync(project);
fs.mkdirSync(evidence);
let browser;

function review(args, expectedExit) {
  const result = spawnSync(process.execPath, [path.join(repo, "src/review-cli.js"), ...args], {
    encoding: "utf8", timeout: 30000, maxBuffer: 4 * 1024 * 1024, cwd: repo
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, "CLI must finish without a signal");
  assert.equal(result.status, expectedExit, result.stderr || result.stdout);
  return result;
}
function save(name, html, extension = ".html") {
  const target = path.join(evidence, name + extension);
  fs.writeFileSync(target, html, { mode: 0o600, flag: "wx" });
  return target;
}

async function checkEarlyReturn(context, file, id, coverageComparison = null) {
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
    await page.locator('nav a[href="#' + id + '"]').focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(value => location.hash === "#" + value, id);
    assert.equal(await page.locator(":focus").getAttribute("id"), id);
    const start = "#" + id + " + .report-return-early";
    const early = page.locator(start);
    assert.equal(await early.innerText(), "Back to contents");
    const bounds = await early.boundingBox();
    assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 680, "the return is onscreen before scrolling");
    const listSuffix = coverageComparison === false ? " + p + ul" :
      id === "report-findings" ? " + .finding-severity-summary + ul" : " + ul";
    const listSelector = coverageComparison === true ? ".snapshot-coverage ul > li" :
      start + listSuffix + " > li";
    const entries = page.locator(listSelector);
    assert.ok(await entries.count() >= 10, "the fixture has a long evidence list");
    const endSelector = coverageComparison === true ? ".snapshot-coverage" :
      start + listSuffix;
    const end = page.locator(endSelector + " + a.report-return:not(.report-return-early)");
    assert.equal(await end.getAttribute("href"), "#report-contents");
    assert.ok((await end.boundingBox()).y > 680, "the original return link is below the viewport");
    await page.keyboard.press("Tab");
    assert.ok(await early.evaluate(link => link === document.activeElement && link.matches(":focus-visible")));
    assert.equal(await early.evaluate(link => getComputedStyle(link).outlineStyle), "solid");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => location.hash === "#report-contents");
    assert.equal(await page.locator(":focus").getAttribute("id"), "report-contents");
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").getAttribute("href"), "#report-coverage");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.emulateMedia({ media: "print" });
    assert.equal(await early.isVisible(), false);
    assert.equal(await end.isVisible(), false);
  } finally {
    await page.close();
  }
}

async function checkPrintedFindings(context, file, id, extractPdfText) {
  const page = await context.newPage();
  const normalize = text => text.replace(/\s+/g, " ").trim();
  try {
    await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
    const summary = id === "report-findings" ? " + .finding-severity-summary" : "";
    const entries = page.locator("#" + id + " + .report-return-early" + summary + " + ul > li");
    const expected = (await entries.allInnerTexts()).map(normalize);
    assert.ok(expected.length >= 10, "the print fixture has multiple findings");
    await page.emulateMedia({ media: "print" });
    const footer = normalize(await page.locator("main > p").last().innerText());
    let checkedFormats = 0;
    if (extractPdfText) {
      for (const format of ["A4", "Letter"]) {
        const pdf = path.join(evidence, path.basename(file, ".html") + "-" + format + ".pdf");
        await page.pdf({ path: pdf, format, preferCSSPageSize: true });
        const result = spawnSync("pdftotext", ["-layout", pdf, "-"], {
          encoding: "utf8", timeout: 15000, maxBuffer: 4 * 1024 * 1024
        });
        assert.ifError(result.error);
        assert.equal(result.status, 0, result.stderr);
        const pages = result.stdout.split("\f").map(normalize).filter(Boolean);
        assert.ok(pages.length > 1, "the test exercises genuine PDF page breaks");
        assert.notEqual(pages.at(-1), footer, "printing must not leave only the closing note on an extra page");
        const occurrences = new Map();
        for (const item of expected) occurrences.set(item, (occurrences.get(item) || 0) + 1);
        for (const [item, count] of occurrences) {
          const onPrintedPages = pages.reduce((total, text) => total + text.split(item).length - 1, 0);
          assert.equal(onPrintedPages, count,
            path.basename(file) + " " + format + " must preserve each occurrence together on a printed page");
        }
        checkedFormats += 1;
      }
    }
    assert.ok(await entries.evaluateAll(items => items.every(item => getComputedStyle(item).breakInside === "avoid")),
      "print requests keeping individual entries together");
    await page.emulateMedia({ media: "screen" });
    assert.ok(await entries.evaluateAll(items => items.every(item => getComputedStyle(item).breakInside === "auto")),
      "screen layout is unchanged");
    return checkedFormats;
  } finally {
    await page.close();
  }
}

function computedColor(color) {
  const channels = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d*\.?\d+))?\)$/);
  assert.ok(channels, "expected a computed RGB color, got " + color);
  return { rgb: channels.slice(1, 4).map(Number), alpha: Number(channels[4] ?? 1) };
}

function colorLuminance(rgb) {
  const [red, green, blue] = rgb.map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

// The verified grade or explicit provisional caveat must respect the reader's text size.
async function checkScanScoreLayout(page, label) {
  const score = await page.evaluate(() => {
    const value = document.querySelector(".score-value"), grade = document.querySelector(".score-grade");
    const lines = element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return new Set([...range.getClientRects()].filter(rect => rect.width > 0).map(rect => Math.round(rect.top))).size;
    };
    return { root: parseFloat(getComputedStyle(document.documentElement).fontSize),
      value: value.textContent, valueLines: lines(value), valueSize: parseFloat(getComputedStyle(value).fontSize),
      grade: grade.textContent, gradeLines: lines(grade), gradeSize: parseFloat(getComputedStyle(grade).fontSize),
      coverage: document.querySelector(".coverage").textContent,
      gradeFullyVisible: (() => {
        const range = document.createRange();
        range.selectNodeContents(grade);
        const bounds = grade.getBoundingClientRect();
        return [...range.getClientRects()].filter(rect => rect.width > 0).every(rect =>
          rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 &&
          rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1);
      })() };
  });
  assert.match(score.value, /^\d+\/100$/, label + " preserves the numeric score");
  const provisional = /^INCOMPLETE/.test(score.coverage);
  if (provisional) {
    assert.equal(score.grade, "Provisional score; grade not verified", label + " does not present an unverified letter grade");
  } else {
    assert.match(score.grade, /^Grade [A-F]$/, label + " preserves the verified grade");
  }
  assert.ok(score.gradeFullyVisible, label + " keeps the grade or caveat fully visible");
  assert.equal(score.valueLines, 1, label + " displays the numeric score on one line");
  assert.ok(score.valueSize >= score.root * 1.5, label + " retains the score's visual hierarchy");
  assert.equal(score.gradeSize, score.root, label + " honors the browser's base text size for the grade");
  // The longer provisional qualification may wrap at 200% text size;
  // preserve all its words rather than shrinking or truncating it.
  assert.ok(score.gradeLines >= 1, label + " contains visible qualification text");
  if (!provisional) assert.ok(score.gradeLines <= 2, label + " avoids breaking the grade into a tall headline");
}

async function checkScreenContrast(page, sample, scheme, expectedTheme = scheme) {
  await page.emulateMedia({ colorScheme: scheme });
  const palette = await page.evaluate(comparison => {
    const style = selector => getComputedStyle(document.querySelector(selector));
    const main = style("main");
    const canvas = main.backgroundColor === "rgba(0, 0, 0, 0)"
      ? style("body").backgroundColor : main.backgroundColor;
    const status = style(comparison ? ".status" : ".coverage");
    return { canvas, pairs: [
      ["main text", main.color, canvas],
      ["heading", style("h1").color, canvas],
      ["contents link", style("nav a").color, canvas],
      ["report color choice", style(".report-theme label").color, canvas],
      ["coverage or status", status.color, status.backgroundColor]
    ] };
  }, Boolean(sample.comparison));
  const canvasLightness = colorLuminance(computedColor(palette.canvas).rgb);
  assert.ok(expectedTheme === "light" ? canvasLightness > 0.8 : canvasLightness < 0.15,
    sample.name + " uses a " + expectedTheme + " canvas");
  for (const [role, foreground, background] of palette.pairs) {
    const colors = [foreground, background].map(color => computedColor(color));
    assert.ok(colors.every(color => color.alpha === 1), role + " uses opaque, measurable colors");
    const [dark, light] = colors.map(color => colorLuminance(color.rgb)).sort((a, b) => a - b);
    assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, sample.name + " " + expectedTheme + " " + role + " has 4.5:1 contrast");
  }
}

async function checkForcedFocus(page, name) {
  const ring = await page.evaluate(() => {
    const focus = document.activeElement;
    const outline = getComputedStyle(focus);
    return {
      focusVisible: focus.matches(":focus-visible"),
      style: outline.outlineStyle,
      width: parseFloat(outline.outlineWidth),
      offset: parseFloat(outline.outlineOffset),
      foreground: outline.outlineColor,
      // Navigation and section backgrounds are transparent; the offset ring sits over the page canvas.
      background: getComputedStyle(document.body).backgroundColor
    };
  });
  assert.ok(ring.focusVisible, name + " receives visible keyboard focus");
  assert.equal(ring.style, "solid", name + " keeps a solid focus outline");
  assert.ok(ring.width >= 2 && ring.offset >= 1, name + " keeps a separated focus outline");
  const ink = computedColor(ring.foreground);
  const canvas = computedColor(ring.background);
  assert.equal(canvas.alpha, 1, "the page canvas must be opaque");
  // Chromium can use a semitransparent system focus color; measure after compositing over the canvas.
  const outline = ink.rgb.map((channel, i) => channel * ink.alpha + canvas.rgb[i] * (1 - ink.alpha));
  const [dark, light] = [colorLuminance(outline), colorLuminance(canvas.rgb)].sort((a, b) => a - b);
  const contrast = (light + 0.05) / (dark + 0.05);
  assert.ok(contrast >= 3, name + " outline contrasts with the forced-color canvas (" + contrast.toFixed(2) + ":1)");
}

try {
  fs.writeFileSync(path.join(project, "README.md"), "# Browser acceptance\n\nInstallation, usage, and maintenance for a synthetic repository.\n".repeat(16));
  const before = path.join(evidence, "before.json");
  const after = path.join(evidence, "after.json");
  review(["snapshot", project, "--output", before], 0);
  const directory = "nested-" + "a".repeat(90);
  const filename = "credential-" + "b".repeat(90) + ".js";
  fs.mkdirSync(path.join(project, directory));
  // Synthetic detector fixture assembled at runtime. No real credential is used.
  const token = ["ghp_", "ZYXWVUTSRQPONMLKJIHGFEDCBA123456789"].join("");
  fs.writeFileSync(path.join(project, directory, filename), "const synthetic = " + JSON.stringify(token) + ";\n");
  review(["snapshot", project, "--output", after], 0);
  const comparison = path.join(evidence, "comparison.html");
  review(["compare", before, after, "--format", "html", "--output", comparison], 1);

  const lowBudgetConfig = path.join(evidence, "low-budget.json");
  const partial = path.join(evidence, "partial.json");
  const partialComparison = path.join(evidence, "partial-comparison.html");
  fs.writeFileSync(lowBudgetConfig, JSON.stringify({ maxFileBytes: 8 }));
  review(["snapshot", project, "--config", lowBudgetConfig, "--output", partial], 4);
  review(["compare", before, partial, "--format", "html", "--output", partialComparison], 4);

  const report = analyzeRepository(project);
  assert.equal(report.coverage.complete, true);
  const complete = save("complete", renderHtml(report));
  const incompleteReport = analyzeRepository(project, { maxFileBytes: 8, failOn: "none" });
  assert.equal(incompleteReport.coverage.complete, false);
  const incomplete = save("incomplete", renderHtml(incompleteReport));

  const attack = '<img src="https://invalid.example/fixture" onerror="globalThis.__DEVKIT_XSS=1">';
  const hostileReport = structuredClone(report);
  hostileReport.tool = "Synthetic <tool> & report";
  hostileReport.generatedAt = "<script>globalThis.__DEVKIT_XSS=1</script>";
  hostileReport.findings[0].title = attack;
  hostileReport.findings[0].message = "Literal markup: " + attack;
  hostileReport.findings[0].recommendation = "Review " + "<script>globalThis.__DEVKIT_XSS=1</script>";
  hostileReport.findings[0].location.file = directory + "/" + filename + attack;
  const hostile = save("hostile-text", renderHtml(hostileReport));
  const completeSvg = save("complete-score", renderSvg(report), ".svg");
  const incompleteSvg = save("incomplete-score", renderSvg(incompleteReport), ".svg");
  const zeroReport = { ...report, summary: { ...report.summary, score: 0 } };
  const zeroSvg = save("zero-score", renderSvg(zeroReport), ".svg");

  // An ordinary README-only project produces a long list of benign documentation and project checks.
  const longProject = path.join(temporary, "readme-only-project");
  fs.mkdirSync(longProject);
  fs.writeFileSync(path.join(longProject, "README.md"), "# Example repository\n");
  const scanOutput = spawnSync(process.execPath,
    [path.join(repo, "src/cli.js"), longProject, "--format", "html"],
    { encoding: "utf8", timeout: 30000, cwd: repo });
  assert.ifError(scanOutput.error);
  assert.equal(scanOutput.status, 0, scanOutput.stderr);
  const longScan = save("long-scan", scanOutput.stdout);
  const longSnapshot = path.join(evidence, "long-snapshot.json");
  const longComparison = path.join(evidence, "long-comparison.html");
  review(["snapshot", longProject, "--output", longSnapshot], 0);
  review(["compare", longSnapshot, longSnapshot, "--format", "html", "--output", longComparison], 0);

  // A deliberately small read budget produces coverage notices for ordinary local documents.
  const coverageProject = path.join(temporary, "coverage-project");
  fs.mkdirSync(coverageProject);
  for (let i = 1; i <= 80; i += 1) {
    fs.writeFileSync(path.join(coverageProject, "ordinary-document-" + i + ".md"), "# A normal local text document\n");
  }
  const coverageOutput = spawnSync(process.execPath,
    [path.join(repo, "src/cli.js"), coverageProject, "--config", lowBudgetConfig, "--format", "html"],
    { encoding: "utf8", timeout: 30000, cwd: repo });
  assert.ifError(coverageOutput.error);
  assert.equal(coverageOutput.status, 4, coverageOutput.stderr);
  const longCoverageScan = save("long-coverage-scan", coverageOutput.stdout);
  const coverageSnapshot = path.join(evidence, "long-coverage-snapshot.json");
  const longCoverageComparison = path.join(evidence, "long-coverage-comparison.html");
  review(["snapshot", coverageProject, "--config", lowBudgetConfig, "--output", coverageSnapshot], 4);
  review(["compare", coverageSnapshot, coverageSnapshot, "--format", "html", "--output", longCoverageComparison], 4);

  const responsiveSvgs = [];
  for (const partial of [false, true]) {
    const svgOutput = spawnSync(process.execPath, [path.join(repo, "src/cli.js"), longProject,
      "--format", "svg", ...(partial ? ["--config", lowBudgetConfig] : [])],
      { encoding: "utf8", timeout: 30000, cwd: repo });
    assert.ifError(svgOutput.error);
    assert.equal(svgOutput.status, partial ? 4 : 0, svgOutput.stderr);
    responsiveSvgs.push({ file: save(partial ? "responsive-incomplete" : "responsive-complete", svgOutput.stdout, ".svg"), partial });
  }
  const embeddedSvgPage = save("embedded-scorecards", '<!doctype html><html lang="en"><body style="margin:0">' +
    responsiveSvgs.map(({file}) => '<img alt="Local scorecard" style="display:block;max-width:100%;height:auto" src="' + path.basename(file) + '">').join("") + "</body></html>");

  browser = await chromium.launch({ headless: true });
  const pages = [
    { name: "complete", file: complete, expected: /Findings/i, title: "Coverage complete — VEYROST-DEVKIT report" },
    { name: "incomplete", file: incomplete, expected: /INCOMPLETE/i, title: "Coverage incomplete — VEYROST-DEVKIT report" },
    { name: "comparison", file: comparison, expected: /introduced|new findings/i, comparison: true },
    { name: "partial-comparison", file: partialComparison, expected: /comparison is provisional/i, comparison: true },
    { name: "hostile-text", file: hostile, expected: /Literal markup:/i, title: "Coverage complete — Synthetic <tool> & report report" }
  ];
  let checkedPages = 0;
  let checkedColorSchemes = 0;
  let checkedThemeChoices = 0;
  let checkedPrintPages = 0;
  let checkedForcedColorPages = 0;
  let checkedEarlyReturns = 0;
  let checkedCoverageReturns = 0;
  let checkedPrintedFindings = 0;
  let checkedPrintedFindingPdfs = 0;
  const pdfTextTool = spawnSync("pdftotext", ["-v"], { encoding: "utf8", timeout: 5000 });
  const extractPdfText = !pdfTextTool.error && pdfTextTool.status === 0;
  const browserErrors = [];
  const remoteRequests = [];
  let checkedResponsiveSvgPages = 0;
  let checkedEmbeddedScorecards = 0;
  let checkedMobileSvgPages = 0;
  for (const width of [320, 640, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 720 }, reducedMotion: "reduce", serviceWorkers: "block", offline: true });
    await context.route(/^https?:/i, async route => {
      remoteRequests.push({ page: "responsive-svg", width });
      await route.abort();
    });
    try {
      for (const {file, partial} of responsiveSvgs) {
        const page = await context.newPage();
        page.on("pageerror", error => browserErrors.push(error.message));
        await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
        const dimensions = await page.evaluate(() => {
          const root = document.documentElement;
          const box = root.getBoundingClientRect();
          const text = [...root.querySelectorAll("text")].map(node => {
            const r = node.getBoundingClientRect();
            return { label: node.textContent, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
          });
          const status = root.querySelector(".score-status-label");
          return { width: box.width, height: box.height, right: box.right, bottom: box.bottom,
            documentWidth: root.scrollWidth, intrinsicWidth: root.getAttribute("width"),
            intrinsicHeight: root.getAttribute("height"), viewBox: root.getAttribute("viewBox"), text,
            status: status?.textContent, statusFont: status && parseFloat(getComputedStyle(status).fontSize) * status.getScreenCTM().a };
        });
        assert.equal(dimensions.width, Math.min(width, 960), "standalone SVG fits the viewport");
        assert.equal(dimensions.height, Math.min(width, 960) * 540 / 960, "scorecard retains its aspect ratio");
        assert.ok(dimensions.documentWidth <= width, "standalone SVG must not cause horizontal overflow");
        assert.equal(dimensions.intrinsicWidth, "960");
        assert.equal(dimensions.intrinsicHeight, "540");
        assert.equal(dimensions.viewBox, "0 0 960 540");
        for (const text of dimensions.text) {
          assert.ok(text.left >= 0 && text.right <= dimensions.right && text.top >= 0 && text.bottom <= dimensions.bottom,
            "all scorecard text, including the grade, stays inside the visible card");
        }
        if (partial) assert.equal(dimensions.status, "INCOMPLETE SCAN");
        if (width === 320) assert.ok(dimensions.statusFont >= 13, "the status label remains legible on a small screen");
        await page.close();
        checkedResponsiveSvgPages += 1;
      }
      const embedded = await context.newPage();
      embedded.on("pageerror", error => browserErrors.push(error.message));
      await embedded.goto(pathToFileURL(embeddedSvgPage).href, { waitUntil: "load", timeout: 15000 });
      const images = await embedded.locator("img").evaluateAll(async items => {
        await Promise.all(items.map(img => img.decode()));
        return items.map(img => ({naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
          width: img.getBoundingClientRect().width, height: img.getBoundingClientRect().height}));
      });
      assert.equal(images.length, 2);
      for (const img of images) {
        assert.equal(img.naturalWidth, 960, "the intrinsic embedded image width is unchanged");
        assert.equal(img.naturalHeight, 540, "the intrinsic embedded image height is unchanged");
        assert.equal(img.width, Math.min(width, 960));
        assert.equal(img.height, Math.min(width, 960) * 540 / 960);
        checkedEmbeddedScorecards += 1;
      }
      await embedded.close();
    } finally {
      await context.close();
    }
  }
  // Mobile browsers can use a wide initial layout viewport and zoom it to the actual display.
  // Check the displayed status size, not just the unscaled SVG's font or layout viewport.
  {
    const context = await browser.newContext({ viewport: { width: 320, height: 680 }, deviceScaleFactor: 2,
      isMobile: true, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block", offline: true });
    await context.route(/^https?:/i, async route => {
      remoteRequests.push({ page: "mobile-svg" });
      await route.abort();
    });
    try {
      for (const {file, partial} of responsiveSvgs) {
        const page = await context.newPage();
        page.on("pageerror", error => browserErrors.push(error.message));
        await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
        const sizes = await page.evaluate(() => {
          const svg = document.documentElement, status = svg.querySelector(".score-status-label");
          const box = svg.getBoundingClientRect();
          const label = status.getBoundingClientRect();
          const scale = visualViewport.scale;
          return { coarse: matchMedia("(pointer:coarse)").matches, viewport: visualViewport.width * scale,
            cardWidth: box.width * scale, documentWidth: svg.scrollWidth * scale,
            status: status.textContent, labelRight: label.right * scale,
            labelSize: parseFloat(getComputedStyle(status).fontSize) * status.getScreenCTM().a * scale };
        });
        assert.ok(sizes.coarse, "mobile emulation has a coarse touch pointer");
        assert.ok(sizes.cardWidth <= sizes.viewport + 1 && sizes.cardWidth >= sizes.viewport * 0.95);
        assert.ok(sizes.documentWidth <= sizes.viewport + 1 && sizes.labelRight <= sizes.viewport + 1);
        assert.ok(sizes.labelSize >= 13, "status stays readable after the mobile browser's initial scaling");
        if (partial) assert.equal(sizes.status, "INCOMPLETE SCAN");
        checkedMobileSvgPages += 1;
        await page.close();
      }
    } finally {
      await context.close();
    }
  }
  let checkedLargeDefaultTextPages = 0;
  // Respect an actual browser default text-size preference of 200%, not just device density.
  for (const width of [320, 640]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", offline: true });
    await context.route(/^https?:/i, async route => {
      remoteRequests.push({ page: "large-default-text", width });
      await route.abort();
    });
    try {
      for (const file of [longScan, longComparison, longCoverageScan, longCoverageComparison]) {
        const page = await context.newPage();
        page.on("pageerror", error => browserErrors.push(error.message));
        try {
          await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
          const session = await context.newCDPSession(page);
          await session.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 24 } });
          const sizes = await page.evaluate(() => ({
            root: getComputedStyle(document.documentElement).fontSize,
            body: getComputedStyle(document.body).fontSize,
            heading: getComputedStyle(document.querySelector("h1")).fontSize,
            cell: getComputedStyle(document.querySelector("table td")).fontSize,
            viewport: innerWidth,
            document: document.documentElement.scrollWidth,
            bodyWidth: document.body.scrollWidth
          }));
          const label = path.basename(file) + " at " + width + " CSS px";
          assert.equal(sizes.root, "32px", "Chromium must apply the larger default font preference");
          assert.equal(sizes.body, sizes.root, label + " must honor the reader's default text size");
          assert.equal(sizes.cell, sizes.root, label + " table text must also enlarge");
          assert.ok(parseFloat(sizes.heading) > 32, label + " heading should retain its hierarchy");
          assert.ok(sizes.document <= sizes.viewport + 1 && sizes.bodyWidth <= sizes.viewport + 1,
            label + " must still reflow without horizontal scrolling: " + JSON.stringify(sizes));
          if (await page.locator(".score").count()) await checkScanScoreLayout(page, label);
          for (const table of await page.getByRole("table").all()) {
            const headers = await table.evaluate(element => [...element.querySelectorAll("thead th")].map(header => {
              const range = document.createRange();
              range.selectNodeContents(header);
              return { text: header.textContent, lines: new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size };
            }));
            for (const header of headers) {
              assert.equal(header.lines, 1, label + " must keep column heading " + header.text + " readable");
            }
            const region = table.locator("..");
            const name = await table.locator("caption").innerText();
            assert.equal(await page.getByRole("region", { name, exact: true }).count(), 1);
            const hint = await region.getAttribute("aria-describedby");
            assert.ok(hint && await page.locator("#" + hint).isVisible(), "visible scroll guidance is associated with the region");
            assert.ok(await region.evaluate(element => element.scrollWidth > element.clientWidth),
              "only the table has local horizontal scrolling");
            assert.ok(await table.getByRole("rowheader").count() > 0, "native table headers remain available");
          }
          await page.locator('nav a[href="#report-checks"]').focus();
          await page.keyboard.press("Enter");
          await page.waitForFunction(() => location.hash === "#report-checks");
          assert.equal(await page.locator(":focus").getAttribute("id"), "report-checks");
          await page.keyboard.press("Tab");
          const focused = page.locator(":focus");
          assert.ok(await focused.evaluate(element => element.classList.contains("report-table-scroll") && element.matches(":focus-visible")));
          assert.equal(await focused.evaluate(element => getComputedStyle(element).outlineStyle), "solid");
          await page.keyboard.press("ArrowRight");
          await page.waitForFunction(() => document.activeElement.scrollLeft > 0);
          assert.equal(await page.evaluate(() => window.scrollX), 0, "keyboard scrolling stays inside the table");
          checkedLargeDefaultTextPages += 1;
        } finally {
          await page.close();
        }
      }
    } finally {
      await context.close();
    }
  }
  // A 640-device-pixel surface at 2x scale still offers only 320 CSS pixels.
  // Test effective layout width and density separately, rather than treating DPR as browser zoom.
  const viewports = [[320, 1], [320, 2], [360, 1], [1280, 1]];
  for (const [width, deviceScaleFactor] of viewports) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor, serviceWorkers: "block" });
    await context.route(/^https?:/i, async route => {
      remoteRequests.push({ page: route.request().resourceType(), width });
      await route.abort();
    });
    try {
      for (const sample of pages) {
        const page = await context.newPage();
        page.on("pageerror", error => browserErrors.push(error.message));
        page.on("dialog", dialog => dialog.dismiss());
        await page.goto(pathToFileURL(sample.file).href, { waitUntil: "load", timeout: 15000 });
        for (const scheme of ["light", "dark"]) {
          await checkScreenContrast(page, sample, scheme);
          checkedColorSchemes += 1;
        }
        const body = await page.locator("body").innerText();
        assert.match(body, sample.expected, sample.name + " must expose its result as visible text");
        assert.equal(await page.locator("h1").count(), 1, sample.name + " has one primary heading");
        assert.equal(await page.locator("main").count(), 1, sample.name + " has a main landmark");
        assert.ok(await page.locator("h1").isVisible(), sample.name + " heading is visible");
        const title = await page.title();
        assert.ok(title.trim().length > 0, sample.name + " has a page title");
        if (sample.title) assert.equal(title, sample.title, "coverage appears in the tab title");
        assert.ok(await page.locator("html").getAttribute("lang"), sample.name + " declares language");
        assert.ok(await page.locator('meta[name="viewport"]').count(), sample.name + " declares viewport");
        assert.equal(await page.locator("script,iframe,object,embed,img").count(), 0, sample.name + " contains no injected executable or external elements");
        assert.equal(await page.evaluate(() => globalThis.__DEVKIT_XSS), undefined, "markup stays literal");
        const dimensions = await page.evaluate(() => ({
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth
        }));
        assert.ok(dimensions.document <= dimensions.viewport + 1 && dimensions.body <= dimensions.viewport + 1,
          sample.name + " must fit " + width + "px without horizontal scrolling: " + JSON.stringify(dimensions));
        assert.ok(!body.includes(token), sample.name + " must not reveal the matched synthetic credential");
        if (!sample.comparison) await checkScanScoreLayout(page, sample.name + " at " + width + " CSS px");
        if (sample.name === "complete" || sample.name === "incomplete") {
          const fixture = sample.name === "complete" ? report : incompleteReport;
          const counts = ["critical", "high", "medium", "low", "info"]
            .filter(level => fixture.summary.severity[level] > 0)
            .map(level => level[0].toUpperCase() + level.slice(1) + ": " + fixture.summary.severity[level]);
          assert.ok(counts.length > 0, "fixture has observed findings");
          const summary = page.locator(".finding-severity-summary");
          assert.ok(await summary.isVisible(), "the severity split is visible before the details");
          assert.equal(await summary.innerText(), "Observed findings by severity: " + counts.join(" · "));
        }

        if (sample.name === "hostile-text") {
          assert.ok(body.includes(attack), "escaped markup remains readable");
          assert.match(body, /Captured: not available/);
          assert.equal(await page.locator("time").count(), 0);
        }
        if (sample.name === "complete" || sample.name === "incomplete") {
          const expected = sample.name === "complete" ? report.generatedAt : incompleteReport.generatedAt;
          const time = page.locator("time");
          assert.equal(await time.getAttribute("datetime"), expected);
          assert.equal(await time.innerText(), expected.replace("T", " ").replace(/Z$/, " UTC"));
          assert.ok(await time.isVisible());
        }
        if (sample.name === "complete" || sample.name === "comparison") {
          const bytes = report.coverage.counts.bytesRead.toLocaleString("en-US");
          assert.ok(bytes.includes(","), "browser fixture has a large coverage count");
          const totals = sample.comparison ? page.locator(".snapshot-coverage").nth(1) : page.locator("#report-coverage + p");
          assert.ok((await totals.innerText()).includes(" · " + bytes + " bytes"), "HTML displays the exact count with a thousands separator");
        }
        if (sample.name === "partial-comparison") {
          const reasons = page.getByRole("list").filter({ hasText: "The after snapshot is incomplete." });
          assert.equal(await reasons.count(), 1, "comparison reasons are a readable list");
          const reason = reasons.getByRole("listitem");
          assert.equal(await reason.innerText(),
            "The after snapshot is incomplete. Check its coverage issues and capture the candidate again. AFTER_INCOMPLETE");
          const checksHeading = page.getByRole("heading", { name: "Check changes (provisional)", exact: true });
          assert.ok(await checksHeading.isVisible(), "direct links to check changes retain the caveat");
          const table = page.getByRole("table", { name: "Before and after check results" });
          assert.equal(await table.getAttribute("aria-describedby"), "report-check-confidence");
          const note = page.locator("#report-checks + #report-check-confidence");
          assert.ok(await note.isVisible());
          assert.match(await note.innerText(), /provisional until both snapshots are complete and compatible/);
        }
        if (sample.name === "comparison") {
          const table = page.getByRole("table", { name: "Before and after check results" });
          assert.equal(await table.getAttribute("aria-describedby"), null, "complete comparisons need no caveat");
          const finding = page.getByRole("listitem").filter({ hasText: "Contribution guide missing" });
          assert.equal(await finding.count(), 1, "a comparison finding remains a list item");
          const lines = await finding.locator(":scope > p").allInnerTexts();
          assert.deepEqual(lines, [
            "INFO — Contribution guide missing",
            "DOC010 · repository",
            "CONTRIBUTING.md was not found.",
            "Recommendation: Document setup, tests and contribution expectations.",
          ], "the recommendation is a distinct paragraph after the evidence");
        }
        const tableSpecs = sample.comparison
          ? [["Finding occurrences", ["Classification", "Count"]], ["Before and after check results", ["Check", "Before", "After", "Change"]]]
          : [["Repository health checks", ["Rule", "Status", "Points"]]];
        assert.equal(await page.getByRole("table").count(), tableSpecs.length);
        const checksTable = page.getByRole("table", {
          name: sample.comparison ? "Before and after check results" : "Repository health checks",
        });
        assert.ok(await checksTable.getByRole("rowheader", { name: "Project documentation (project-docs)", exact: true }).isVisible());
        assert.ok(await checksTable.getByRole("rowheader", { name: "README", exact: true }).isVisible());
        for (const [caption, headings] of tableSpecs) {
          const table = page.getByRole("table", { name: caption, exact: true });
          assert.ok(await table.isVisible(), "table exposes its visible caption as its name");
          assert.equal(await table.locator("..").evaluate(element => getComputedStyle(element).display), "contents",
            "ordinary viewports retain the original native table layout");
          assert.deepEqual(await table.getByRole("columnheader").allTextContents(), headings);
          assert.ok(await table.getByRole("rowheader").count() > 0, "table has row headers in the accessibility tree");
          if (width <= 360) {
            const layout = await table.evaluate(element => {
              const tableWidth = element.getBoundingClientRect().width;
              const headers = [...element.querySelectorAll("thead th")].map(header => {
                const range = document.createRange();
                range.selectNodeContents(header);
                const lines = new Set([...range.getClientRects()].map(rect => Math.round(rect.top)));
                return { text: header.textContent, lines: lines.size };
              });
              return { tableWidth, headers };
            });
            assert.ok(layout.tableWidth >= width - 56, sample.name + " leaves enough room for its evidence");
            for (const header of layout.headers) {
              assert.equal(header.lines, 1, sample.name + " preserves column heading " + header.text + " at " + width + " CSS px");
            }
          }
        }
        {
          const navigation = page.getByRole("navigation", { name: "Report contents" });
          const links = navigation.getByRole("link");
          const targets = sample.comparison
            ? ["coverage","coverage-before","coverage-after","introduced","worsened","persisting","resolved","unobserved","checks"]
            : ["coverage","checks","findings"];
          assert.deepEqual(await links.evaluateAll(items => items.map(link => link.getAttribute("href"))),
            targets.map(id => "#report-" + id), "contents expose every section and direct snapshot destinations");
          for (const key of targets) {
            const tag = key.startsWith("coverage-") ? "h3" : "h2";
            const fragment = "#report-" + key;
            assert.equal(await page.locator(tag + fragment + '[tabindex="-1"]').count(), 1,
              fragment + " targets one focusable heading");
          }
          const destination = sample.comparison ? "report-coverage" : "report-findings";
          const steps = sample.comparison ? 1 : targets.length;
          for (let i = 0; i < steps; i += 1) await page.keyboard.press("Tab");
          assert.equal(await page.locator(":focus").getAttribute("href"), "#" + destination);
          assert.equal(await page.locator(":focus").evaluate((link) => getComputedStyle(link).outlineStyle), "solid");
          await page.keyboard.press("Enter");
          await page.waitForFunction(expected => location.hash === "#" + expected, destination);
          assert.equal(await page.locator(":focus").getAttribute("id"), destination);
          assert.equal(await page.locator("a.report-return:not(.report-return-early)").count(), sample.comparison ? 8 : 3);
          await page.keyboard.press("Tab");
          assert.equal(await page.locator(":focus").getAttribute("href"), "#report-contents");
          await page.keyboard.press("Enter");
          await page.waitForFunction(() => location.hash === "#report-contents");
          assert.equal(await page.locator(":focus").getAttribute("id"), "report-contents");
          await page.keyboard.press("Tab");
          assert.equal(await page.locator(":focus").getAttribute("href"), "#report-coverage", "the contents links are reachable again");
          if (sample.comparison) {
            for (const side of ["before","after"]) {
              const id = "report-coverage-" + side;
              await navigation.locator('a[href="#' + id + '"]').focus();
              await page.keyboard.press("Enter");
              await page.waitForFunction(expected => location.hash === "#" + expected, id);
              assert.equal(await page.locator(":focus").getAttribute("id"), id);
              const returns = side === "before"
                ? page.locator(".snapshot-coverage").first().locator("a.report-return:not(.report-return-early)")
                : page.locator(".snapshot-coverage + a.report-return:not(.report-return-early)");
              assert.equal(await returns.count(), 1, side + " has one final return");
              await returns.focus();
              await page.keyboard.press("Enter");
              await page.waitForFunction(() => location.hash === "#report-contents");
              assert.equal(await page.locator(":focus").getAttribute("id"), "report-contents");
            }
            // The last Return link focuses the contents heading, not its
            // first link. Prove continued sequential keyboard navigation.
            await page.keyboard.press("Tab");
            assert.equal(await page.locator(":focus").getAttribute("href"), "#report-coverage");
          }
        }
        if (sample.comparison) {
          const summary = page.getByRole("table", { name: "Finding occurrences" });
          const rows = summary.locator("tbody tr");
          const keys = ["introduced", "worsened", "persisting", "resolved", "unobserved"];
          assert.equal(await rows.count(), keys.length);
          for (const [index, row] of (await rows.all()).entries()) {
            const count = Number(await row.getByRole("cell").innerText());
            const jump = row.getByRole("rowheader").getByRole("link");
            assert.equal(await jump.count(), count ? 1 : 0,
              "only nonempty classifications link from the summary");
            if (count) assert.equal(await jump.getAttribute("href"), "#report-" + keys[index]);
          }
          if (sample.name === "comparison") {
            const firstJump = summary.getByRole("link").first();
            const target = await firstJump.getAttribute("href");
            assert.equal(target, "#report-introduced", "the first nonempty classification can be reached");
            // Focus is on the first contents link. Visit and verify every
            // remaining link in order, including direct Before/After coverage.
            const navigation = page.getByRole("navigation", { name: "Report contents" });
            const contentsLinks = navigation.getByRole("link");
            assert.equal(await contentsLinks.count(), 9);
            assert.equal(await page.locator(":focus").getAttribute("href"), await contentsLinks.first().getAttribute("href"));
            for (const link of (await contentsLinks.all()).slice(1)) {
              await page.keyboard.press("Tab");
              assert.equal(await page.locator(":focus").getAttribute("href"), await link.getAttribute("href"));
            }
            await page.keyboard.press("Tab");
            const colors = page.getByRole("group", { name: "Report colors" });
            assert.equal(await page.locator(":focus").getAttribute("id"), "report-theme-system");
            await page.keyboard.press("ArrowRight");
            assert.ok(await colors.getByRole("radio", { name: "Light" }).isChecked());
            assert.equal(await page.locator(":focus").evaluate(element => getComputedStyle(element).outlineStyle), "solid");
            await checkScreenContrast(page, sample, "dark", "light");
            await page.keyboard.press("ArrowRight");
            assert.ok(await colors.getByRole("radio", { name: "Dark" }).isChecked());
            await checkScreenContrast(page, sample, "light", "dark");
            await page.keyboard.press("ArrowRight");
            assert.ok(await colors.getByRole("radio", { name: "System" }).isChecked());
            await page.keyboard.press("Tab");
            assert.equal(await page.locator(":focus").getAttribute("href"), target);
            assert.equal(await page.locator(":focus").evaluate(
              element => getComputedStyle(element).outlineStyle), "solid");
            await page.keyboard.press("Enter");
            await page.waitForFunction((fragment) => location.hash === fragment, target);
            assert.equal(await page.locator(":focus").getAttribute("id"), target.slice(1));
          }
          const score = page.locator(".score-change");
          assert.ok(await score.isVisible(), "comparison exposes readable score evidence");
          const scoreText = await score.innerText();
          assert.match(scoreText, /Before \d+\/100; after \d+\/100\./);
          if (sample.name === "partial-comparison") {
            assert.match(scoreText, /Observed scores \(provisional\).*not a verified score change/);
            assert.doesNotMatch(scoreText, /increased|decreased|no change/i);
          } else {
            assert.match(scoreText, /Health score:.*(?:Increased by \d+ points?|Decreased by \d+ points?|No change)\./);
          }
          const coverage = page.locator(".snapshot-coverage");
          const before = coverage.nth(0);
          const after = coverage.nth(1);
          assert.equal(await coverage.count(), 2);
          assert.ok(await before.getByRole("heading", { name: "Before snapshot", level: 3 }).isVisible());
          assert.ok(await after.getByRole("heading", { name: "After snapshot", level: 3 }).isVisible());
          assert.match(await before.innerText(), /COMPLETE · /);
          assert.equal(await before.getByRole("list").count(), 0);
          if (sample.name === "partial-comparison") {
            assert.match(await after.innerText(), /INCOMPLETE · /);
            assert.ok((await after.getByRole("listitem").count()) > 0, "coverage issues are grouped only with After");
          } else {
            assert.match(await after.innerText(), /COMPLETE · /);
            assert.equal(await after.getByRole("list").count(), 0);
          }
        }
        const colors = page.getByRole("group", { name: "Report colors" });
        const systemColors = colors.getByRole("radio", { name: "System" });
        assert.ok(await systemColors.isChecked());
        await colors.getByRole("radio", { name: "Light" }).check();
        await checkScreenContrast(page, sample, "dark", "light");
        await colors.getByRole("radio", { name: "Dark" }).check();
        await checkScreenContrast(page, sample, "light", "dark");
        await systemColors.check();
        await checkScreenContrast(page, sample, "light");
        checkedThemeChoices += 3;
        checkedPages += 1;

        const evidenceText = () => page.locator("main").evaluate((main) => {
          const text = child => child.innerText.replace(/\s+/g, " ").trim();
          const isEvidence = child => !child.matches("nav,.report-return,.report-theme,.report-table-hint");
          // Snapshot coverage now contains its own Return link. Walk
          // those structural containers as well, retaining all visible
          // evidence rather than stripping any arbitrary text.
          const collect = child => child.matches("section,.snapshot-coverage")
            ? [...child.children].filter(isEvidence).flatMap(collect) : [text(child)];
          return [...main.children].filter(isEvidence).flatMap(collect);
        });
        await colors.getByRole("radio", { name: "Dark" }).check();
        const screenEvidence = await evidenceText();
        await page.emulateMedia({ media: "print" });
        const print = await page.evaluate((comparison) => {
          const style = (selector) => getComputedStyle(document.querySelector(selector));
          const status = style(comparison ? ".status" : ".coverage");
          return {
            background: style("body").backgroundColor,
            foreground: style("body").color,
            heading: style("h1").color,
            cardBackground: style("main").backgroundColor,
            statusBackground: status.backgroundColor,
            statusBorder: status.borderLeftStyle,
            statusBorderWidth: parseFloat(status.borderLeftWidth),
            headerGroup: style("thead").display,
            rowBreak: style("tr").breakInside,
            navigation: style("nav").display,
            focusedHeadingOutline: style("#report-coverage").outlineStyle
          };
        }, Boolean(sample.comparison));
        assert.equal(print.background, "rgb(255, 255, 255)", sample.name + " prints on white");
        assert.equal(print.foreground, "rgb(23, 23, 23)", sample.name + " prints dark evidence");
        assert.equal(print.heading, print.foreground);
        assert.equal(print.cardBackground, "rgba(0, 0, 0, 0)");
        assert.equal(print.statusBackground, "rgba(0, 0, 0, 0)");
        assert.equal(print.statusBorder, "solid", "status keeps a visible boundary without color");
        assert.ok(print.statusBorderWidth >= 2);
        assert.equal(print.headerGroup, "table-header-group");
        assert.equal(print.rowBreak, "avoid");
        assert.equal(print.navigation, "none");
        assert.equal(await colors.isVisible(), false, "print omits the display controls");
        assert.ok(await page.locator(".report-table-scroll").evaluateAll(regions =>
          regions.every(region => getComputedStyle(region).display === "contents")), "print retains natural table pagination");
        assert.ok(await page.locator(".report-table-hint").evaluateAll(hints =>
          hints.every(hint => getComputedStyle(hint).display === "none")), "print omits table scrolling hints");
        assert.equal(await page.locator(".report-return:not(.report-return-early)").count(), sample.comparison ? 8 : 3);
        assert.ok(await page.locator(".report-return").evaluateAll(
          links => links.every(link => getComputedStyle(link).display === "none")), "return links are not printed");
        assert.equal(print.focusedHeadingOutline, "none", "screen focus ring is not printed");
        if (!sample.comparison) {
          const scorePrint = await page.locator(".score").evaluate(element => ({
            value: getComputedStyle(element.querySelector(".score-value")).fontSize,
            grade: getComputedStyle(element.querySelector(".score-grade")).fontSize,
            body: getComputedStyle(document.body).fontSize, breakInside: getComputedStyle(element).breakInside
          }));
          assert.equal(scorePrint.value, "32px", "print retains a clear numeric score");
          assert.equal(scorePrint.grade, scorePrint.body, "print grade uses readable body text size");
          assert.equal(scorePrint.breakInside, "avoid", "print keeps the score with its qualifier");
        }
        assert.deepEqual(await evidenceText(), screenEvidence, "print preserves all evidence except screen navigation");
        assert.match(await page.locator("body").innerText(), sample.expected);
        checkedPrintPages += 1;
        await page.close();

        if (sample.comparison) {
          const forcedPage = await context.newPage();
          forcedPage.on("pageerror", error => browserErrors.push(error.message));
          try {
            await forcedPage.emulateMedia({ forcedColors: "active" });
            await forcedPage.goto(pathToFileURL(sample.file).href, { waitUntil: "load", timeout: 15000 });
            assert.ok(await forcedPage.evaluate(() => matchMedia("(forced-colors: active)").matches));
            const navigation = forcedPage.getByRole("navigation", { name: "Report contents" });
            const links = navigation.getByRole("link");
            // Visit every section link with a real Tab key; Enter on the last link moves focus to its heading.
            for (const link of await links.all()) {
              await forcedPage.keyboard.press("Tab");
              assert.equal(await forcedPage.locator(":focus").getAttribute("href"), await link.getAttribute("href"));
              await checkForcedFocus(forcedPage, await link.innerText());
            }
            await forcedPage.keyboard.press("Tab");
            assert.equal(await forcedPage.locator(":focus").getAttribute("id"), "report-theme-system");
            await checkForcedFocus(forcedPage, "report color choice");
            const summaryLinks = forcedPage.getByRole("table", { name: "Finding occurrences" }).getByRole("link");
            if (await summaryLinks.count()) {
              await forcedPage.keyboard.press("Tab");
              assert.equal(await forcedPage.locator(":focus").getAttribute("href"),
                await summaryLinks.first().getAttribute("href"));
              await checkForcedFocus(forcedPage, "finding summary link");
              await forcedPage.keyboard.press("Shift+Tab");
            }
            await forcedPage.keyboard.press("Shift+Tab");
            const fragment = await links.last().getAttribute("href");
            await forcedPage.keyboard.press("Enter");
            await forcedPage.waitForFunction(expected => location.hash === expected, fragment);
            assert.equal(await forcedPage.locator(":focus").getAttribute("id"), fragment.slice(1));
            await checkForcedFocus(forcedPage, "destination heading");
            await forcedPage.keyboard.press("Tab");
            assert.equal(await forcedPage.locator(":focus").getAttribute("href"), "#report-contents");
            await checkForcedFocus(forcedPage, "return link");
            await forcedPage.keyboard.press("Enter");
            await forcedPage.waitForFunction(() => location.hash === "#report-contents");
            assert.equal(await forcedPage.locator(":focus").getAttribute("id"), "report-contents");
            await checkForcedFocus(forcedPage, "contents heading");
            checkedForcedColorPages += 1;
          } finally {
            await forcedPage.close();
          }
        }
      }
      if (width === 320) {
        for (const [file, id] of [[longScan, "report-findings"], [longComparison, "report-persisting"]]) {
          await checkEarlyReturn(context, file, id);
          checkedEarlyReturns += 1;
        }
        for (const [file, comparison] of [[longCoverageScan, false], [longCoverageComparison, true]]) {
          await checkEarlyReturn(context, file, "report-coverage", comparison);
          checkedCoverageReturns += 1;
        }
      }
      if (width === 1280) {
        for (const [file, id] of [[longScan, "report-findings"], [longComparison, "report-persisting"]]) {
          checkedPrintedFindingPdfs += await checkPrintedFindings(context, file, id, extractPdfText);
          checkedPrintedFindings += 1;
        }
      }
    } finally {
      await context.close();
    }
  }
  let checkedForcedColorSvgs = 0;
  for (const colorScheme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, colorScheme,
      forcedColors: "active", reducedMotion: "reduce", serviceWorkers: "block", offline: true });
    await context.route(/^https?:/i, async route => {
      remoteRequests.push({ page: "forced-color-svg", colorScheme });
      await route.abort();
    });
    try {
      for (const [file, hasProgress] of [[responsiveSvgs[0].file, true], [responsiveSvgs[1].file, false], [zeroSvg, false]]) {
        const page = await context.newPage();
        page.on("pageerror", error => browserErrors.push(error.message));
        await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
        const palette = await page.evaluate(() => {
          const svg = document.documentElement;
          const sample = document.createElementNS("http://www.w3.org/2000/svg", "text");
          sample.setAttribute("fill", "CanvasText");
          sample.style.backgroundColor = "Canvas";
          svg.append(sample);
          const system = { canvas: getComputedStyle(sample).backgroundColor, ink: getComputedStyle(sample).fill };
          sample.remove();
          const background = svg.querySelector("rect");
          const arc = svg.querySelector(".score-arc");
          const track = [...svg.querySelectorAll("circle")].find(node =>
            node.getAttribute("cx") === "270" && node.getAttribute("r") === "112" && !node.classList.contains("score-arc"));
          return {
            system, active: matchMedia("(forced-colors:active)").matches,
            background: getComputedStyle(background).fill,
            labels: [...svg.querySelectorAll("text")].map(node => getComputedStyle(node).fill),
            track: getComputedStyle(track).stroke, trackWidth: parseFloat(getComputedStyle(track).strokeWidth),
            arc: getComputedStyle(arc).stroke, arcWidth: parseFloat(getComputedStyle(arc).strokeWidth),
            arcVisibility: getComputedStyle(arc).visibility,
            decorations: [...svg.querySelectorAll(".score-decoration")].map(node => getComputedStyle(node).display)
          };
        });
        assert.ok(palette.active, "Chromium actually applies forced-colors");
        assert.equal(palette.background, palette.system.canvas, "the card honors the user's system canvas");
        assert.ok(palette.labels.every(fill => fill === palette.system.ink), "all text honors the user's system text color");
        assert.equal(palette.track, palette.system.ink, "the full-scale track is visible in the chosen palette");
        assert.equal(palette.arc, palette.system.ink, "the progress arc is visible without relying on a separate color");
        const [dark, light] = [computedColor(palette.system.ink).rgb, computedColor(palette.system.canvas).rgb]
          .map(colorLuminance).sort((a, b) => a - b);
        assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, "the tested high-contrast system palette has readable text and ring");
        assert.ok(palette.arcWidth >= palette.trackWidth * 3 && palette.trackWidth > 0, "width distinguishes progress from the track");
        assert.equal(palette.arcVisibility, hasProgress ? "visible" : "hidden", "high contrast preserves withheld/zero progress");
        assert.ok(palette.decorations.length > 0 && palette.decorations.every(display => display === "none"),
          "unnecessary ornamentation is omitted in forced colors");
        checkedForcedColorSvgs += 1;
        await page.close();
      }
    } finally {
      await context.close();
    }
  }
  let checkedSvgPages = 0;
  for (const reducedMotion of ["reduce", "no-preference"]) {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, reducedMotion, serviceWorkers: "block" });
    await context.route(/^https?:/i, async route => {
      remoteRequests.push({ page: "svg", motion: reducedMotion });
      await route.abort();
    });
    try {
      for (const [file, fixture] of [[completeSvg, report], [incompleteSvg, incompleteReport], [zeroSvg, zeroReport]]) {
        const complete = fixture.coverage.complete;
        const score = complete ? fixture.summary.score : 0;
        const page = await context.newPage();
        page.on("pageerror", error => browserErrors.push(error.message));
        await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 15000 });
        const name = complete ? fixture.tool + " health score" : "Incomplete " + fixture.tool + " health scorecard";
        const observedScore = fixture.summary.score;
        const scoreDetail = complete ? "Repository health score " + observedScore + " out of 100, grade " + fixture.summary.grade + "." :
          "INCOMPLETE scan. Provisional observed score " + observedScore + " out of 100. No verified grade was assigned.";
        // Derive the entire expected accessible description from the source fixture,
        // never from the SVG or a rendered node. The independent counts must
        // match the visible evidence, including the incomplete scan.
        const { filesDiscovered, filesRead } = fixture.coverage.counts;
        const { checksPassed, checksTotal } = fixture.summary;
        assert.ok([filesDiscovered, filesRead, checksPassed, checksTotal].every(Number.isInteger));
        const description = scoreDetail + " Captured UTC: " + new Date(fixture.generatedAt).toISOString() +
          " · Tool version: " + fixture.version + ". Files enumerated: " + filesDiscovered +
          ". Files read: " + filesRead + ". Checks passed: " + checksPassed + " of " + checksTotal + ". Generated locally.";
        // The Chromium accessibility tree must expose the succinct name separately from the score detail.
        const ax = await context.newCDPSession(page);
        try {
          const { root } = await ax.send("DOM.getDocument");
          const { nodeId } = await ax.send("DOM.querySelector", { nodeId: root.nodeId, selector: "svg" });
          const { nodes: [node] } = await ax.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
          assert.equal(node.ignored, false);
          assert.equal(node.role.value, "image");
          assert.equal(node.name.value, name);
          assert.equal(node.description.value, description);
        } finally {
          await ax.detach();
        }
        assert.equal(await page.locator("script,animate,iframe,object,embed,image").count(), 0);
        const animation = await page.evaluate(() => {
          const arc = document.querySelector(".score-arc");
          const reference = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          reference.setAttribute("r", "112");
          reference.setAttribute("cx", "270");
          reference.setAttribute("cy", "324");
          document.documentElement.append(reference);
          try {
            const box = arc.getBBox();
            // A finite CSS reveal can be sampled at its final state without a timer.
            for (const effect of arc.getAnimations()) {
              if (effect.animationName === "scoreReveal") effect.finish();
            }
            const pulse = document.querySelector(".pulse");
            const decoration = pulse.getAnimations().find(effect => effect.animationName === "pulse");
            const pulseEndMs = decoration ? decoration.effect.getComputedTiming().endTime : null;
            // Advance to the natural end without a real-time sleep.
            if (decoration && Number.isFinite(pulseEndMs)) decoration.finish();
            return {
              pulseEndMs,
              pulseState: decoration?.playState ?? "disabled",
              pulseRadius: parseFloat(getComputedStyle(pulse).r),
              tag: arc.localName,
              radius: Number(arc.getAttribute("r")),
              computedRadius: Number.parseFloat(getComputedStyle(arc).r),
              width: box.width, height: box.height,
              arc: getComputedStyle(arc).animationName,
              arcVisibility: getComputedStyle(arc).visibility,
              pulse: getComputedStyle(document.querySelector(".pulse")).animationName,
              dash: arc.getAttribute("stroke-dasharray").split(/\s+/).map(Number),
              computedDash: getComputedStyle(arc).strokeDasharray.split(/[,\s]+/).filter(Boolean).map(Number.parseFloat),
              circumference: arc.getTotalLength(),
              referenceCircumference: reference.getTotalLength()
            };
          } finally {
            reference.remove();
          }
        });
        console.log(JSON.stringify({ suite: "svg-geometry", complete, reducedMotion, ...animation }));
        assert.equal(animation.tag, "circle");
        assert.equal(animation.radius, 112);
        assert.equal(animation.computedRadius, 112);
        assert.equal(animation.width, 224);
        assert.equal(animation.height, 224);
        assert.equal(animation.arc, reducedMotion === "reduce" ? "none" : "scoreReveal");
        assert.equal(animation.pulse, reducedMotion === "reduce" ? "none" : "pulse");
        if (reducedMotion === "reduce") {
          assert.equal(animation.pulseEndMs, null, "decorative pulse is never started in reduced motion");
          assert.equal(animation.pulseState, "disabled");
        } else {
          assert.ok(animation.pulseEndMs > 0 && animation.pulseEndMs <= 5000,
            "decorative pulse must stop within five seconds; browser effect ends after " + animation.pulseEndMs + "ms");
          assert.equal(animation.pulseState, "finished");
        }
        assert.equal(animation.pulseRadius, 8, "the dot stays at its normal radius after motion");
        const circumference = 2 * Math.PI * 112;
        // SVG2 getTotalLength is a user-agent approximation, not an exact 2πr API.
        // Compare independent circles within this browser; check authored score math separately.
        // https://www.w3.org/TR/SVG2/types.html#InterfaceSVGGeometryElement
        assert.ok(Number.isFinite(animation.circumference) && animation.circumference > 0);
        assert.ok(Math.abs(animation.circumference - animation.referenceCircumference) < 0.001,
          "score circle and independent r112 reference must have the same browser geometry");
        const expectedDash = complete ? score / 100 * circumference : 0;
        assert.equal(animation.arcVisibility, expectedDash > 0 ? "visible" : "hidden", "the rounded stroke cannot paint a progress dot when no progress is shown");
        assert.ok(Math.abs(animation.dash[0] - expectedDash) < 0.001);
        assert.ok(Math.abs(animation.dash[1] - circumference) < 0.001);
        assert.ok(Math.abs(animation.computedDash[0] - expectedDash) < 0.01);
        assert.ok(Math.abs(animation.computedDash[1] - circumference) < 0.01);
        if (!complete) assert.match(await page.locator("svg").textContent(), /INCOMPLETE/);
        checkedSvgPages += 1;
        await page.close();
      }
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(remoteRequests, [], "standalone reports require no remote resources");
  assert.deepEqual(browserErrors, [], "report pages have no runtime errors");
  console.log(JSON.stringify({
    suite: "report-browser-smoke", status: "passed", browser: browser.version(),
    playwright: require("playwright/package.json").version, node: process.version,
    htmlPages: checkedPages, largeDefaultTextPages: checkedLargeDefaultTextPages, colorSchemeChecks: checkedColorSchemes, themeChoices: checkedThemeChoices, printPages: checkedPrintPages, forcedColorPages: checkedForcedColorPages, earlyReturnChecks: checkedEarlyReturns, earlyCoverageReturnChecks: checkedCoverageReturns, printedFindingChecks: checkedPrintedFindings, printedFindingPdfs: checkedPrintedFindingPdfs, pdfTextToolAvailable: extractPdfText, svgPages: checkedSvgPages, forcedColorSvgs: checkedForcedColorSvgs, responsiveSvgPages: checkedResponsiveSvgPages, embeddedScorecards: checkedEmbeddedScorecards, mobileSvgPages: checkedMobileSvgPages, viewports, remoteRequests: 0,
    reducedMotion: ["reduce", "no-preference"],
    coverage: "real offline Chromium; synthetic files; complete/incomplete/comparison/hostile-text, narrow reflow and larger browser default text, forced-color keyboard focus, print evidence and SVG motion/score geometry",
    limitations: "not a physical phone, screen-reader audit, or Firefox/WebKit run"
  }));
} finally {
  if (browser) await browser.close();
  fs.rmSync(temporary, { recursive: true, force: true });
}
