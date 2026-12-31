import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML supports round trips between contents and all section headings", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-navigation-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Navigation fixture\n");
  const snapshot = path.join(root, "snapshot.json");
  const htmlFile = path.join(root, "report.html");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result;
  };
  run("snapshot", project, "--output", snapshot);
  run("compare", snapshot, snapshot, "--format", "html", "--output", htmlFile);
  const html = fs.readFileSync(htmlFile, "utf8");
  const nav = html.match(/<nav aria-label="Report contents">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(nav, "HTML comparison has a named navigation landmark");
  const ids = [...nav.matchAll(/<a href="#([^"]+)">[^<]+<\/a>/g)].map((match) => match[1]);
  assert.ok(nav.includes('<h2 id="report-contents" tabindex="-1">In this report</h2>'), "return target is the focusable contents heading");
  assert.equal(html.split('id="report-contents"').length - 1, 1, "contents target is unique");
  assert.deepEqual(ids, [
    "report-coverage", "report-coverage-before", "report-coverage-after", "report-introduced", "report-worsened", "report-persisting",
    "report-resolved", "report-unobserved", "report-checks",
  ]);
  for (const id of ids) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id + " exists once");
    const tag = id.startsWith("report-coverage-") ? "h3" : "h2";
    assert.ok(html.includes("<" + tag + ' id="' + id + '" tabindex="-1">'), id + " targets a focusable heading");
  }
  assert.ok(nav.includes('<a href="#report-coverage-before">Before snapshot</a>'));
  assert.ok(nav.includes('<a href="#report-coverage-after">After snapshot</a>'));
  assert.match(html,/\.snapshot-coverage h3:focus-visible/);
  assert.ok(html.includes('@media screen{.snapshot-coverage h3[tabindex="-1"]{scroll-margin-block-start:8px}}'));
  assert.ok(html.includes("nav,.report-return{display:none}"), "print suppresses both return links");
  // The focused nested coverage destination should retain a visible
  // keyboard ring on screen, but never have its focus state printed.
  assert.match(html,/\.snapshot-coverage h3:focus-visible\{outline:2px solid/);
  const printStart = html.indexOf("@media print{@page");
  assert.ok(printStart >= 0);
  const printRules = html.slice(printStart).split("}</style>")[0];
  assert.ok(printRules.includes("nav,.report-return{display:none}h2:focus-visible,.snapshot-coverage h3:focus-visible{outline:none}"),
    "print removes focus decoration from both main and nested headings");
  const counts = JSON.parse(run("compare", snapshot, snapshot, "--format", "json").stdout).counts;
  const summary = html.match(/<table><caption>Finding occurrences<\/caption>([\s\S]*?)<\/table>/)?.[1];
  assert.ok(summary, "comparison includes the table of finding counts");
  const tableLinks = [...summary.matchAll(/<a class="comparison-jump" href="#report-([^"]+)">/g)].map((match) => match[1]);
  assert.ok(counts.persisting > 0, "fixture has existing debt to navigate");
  assert.deepEqual(tableLinks,
    ["introduced", "worsened", "persisting", "resolved", "unobserved"].filter(key => counts[key] > 0));
  const returns = '<a class="report-return" href="#report-contents">Back to contents</a>';
  const sections = ids.filter(id => !id.startsWith("report-coverage-"));
  for (const [i, id] of sections.entries()) {
    const start = html.indexOf('<h2 id="' + id + '"');
    const end = i + 1 < sections.length ? html.indexOf('<h2 id="' + sections[i + 1] + '"') : html.length;
    assert.equal(html.slice(start, end).split(returns).length - 1, id === "report-coverage" ? 2 : 1,
      id + " offers a return after each individual coverage side or other section");
  }
  assert.doesNotMatch(run("compare", snapshot, snapshot, "--format", "markdown").stdout, /Report contents|report-introduced|Back to contents/);
});
