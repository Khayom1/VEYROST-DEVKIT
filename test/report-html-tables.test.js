import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-tables-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Example repository\n");
  return { root, project };
}

function run(cli, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

function assertTables(html, expected) {
  const tables = [...html.matchAll(/<table>([\s\S]*?)<\/table>/g)].map((match) => match[1]);
  assert.equal(tables.length, expected.length);
  for (const [i, [caption, headings]] of expected.entries()) {
    const table = tables[i];
    assert.ok(table.startsWith("<caption>" + caption + "</caption>"), caption + " names the table");
    const head = /<thead>([\s\S]*?)<\/thead>/.exec(table)?.[1];
    assert.ok(head, caption + " has a header group");
    assert.deepEqual([...head.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((match) => match[1]), headings);
    const rows = [...table.matchAll(/<tr>(<th scope="row">[\s\S]*?)<\/tr>/g)];
    assert.ok(rows.length > 0, caption + " has row headers");
    assert.equal(rows.length, (table.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1].match(/<tr>/g) ?? []).length);
  }
}
function assertThemeChoice(html) {
  const controls = html.match(/<fieldset class="report-theme">([\s\S]*?)<\/fieldset>/)?.[1];
  assert.ok(controls?.startsWith("<legend>Report colors</legend>"));
  assert.deepEqual([...controls.matchAll(/<label><input type="radio" name="report-theme" id="report-theme-([^"]+)"( checked)?>([^<]+)<\/label>/g)]
    .map(([, id, selected, label]) => [id, Boolean(selected), label]),
  [["system", true, "System"], ["light", false, "Light"], ["dark", false, "Dark"]]);
}

test("scan HTML names its health-check table and identifies headers on both axes", (t) => {
  const { project } = fixture(t);
  const html = run(scanner, project, "--format", "html");
  assertTables(html, [
    ["Repository health checks", ["Rule", "Status", "Points"]],
  ]);
  assert.match(html, /<th scope="row">README<\/th>/);
  assert.match(html, /<th scope="row">Project documentation <small>\(project-docs\)<\/small><\/th>/);
  assertThemeChoice(html);
});

test("comparison HTML names findings and check-change tables and identifies headers", (t) => {
  const { root, project } = fixture(t);
  const snapshot = path.join(root, "snapshot.json");
  run(review, "snapshot", project, "--output", snapshot);
  const html = run(review, "compare", snapshot, snapshot, "--format", "html");
  assertTables(html, [
    ["Finding occurrences", ["Classification", "Count"]],
    ["Before and after check results", ["Check", "Before", "After", "Change"]],
  ]);
  assert.match(html, /<th scope="row">Automated tests <small>\(tests\)<\/small><\/th>/);
  assert.match(html, /<th scope="row">CI workflow <small>\(ci\)<\/small><\/th>/);
  assertThemeChoice(html);
});

test("HTML groups large coverage totals without rounding or changing the saved evidence", (t) => {
  const { root, project } = fixture(t);
  const payload = "Garden note.\n".repeat(1000);
  fs.writeFileSync(path.join(project, "README.md"), payload);
  const bytes = Buffer.byteLength(payload);
  const grouped = bytes.toLocaleString("en-US");
  assert.notEqual(grouped, String(bytes));
  assert.ok(run(scanner, project, "--format", "html").includes(" · " + grouped + " bytes read"));
  const snapshot = path.join(root, "snapshot.json");
  run(review, "snapshot", project, "--output", snapshot);
  const args = ["compare", snapshot, snapshot, "--format"];
  const comparison = run(review, ...args, "html");
  assert.equal(comparison.split(" · " + grouped + " bytes").length - 1, 2);
  assert.equal(JSON.parse(run(review, ...args, "json")).before.coverage.counts.bytesRead, bytes);
  assert.match(run(review, ...args, "text"), new RegExp("\\b" + bytes + " bytes"));
});

test("long HTML findings have a return link before and after the list without adding one to empty sections", (t) => {
  const { root, project } = fixture(t);
  const snapshot = path.join(root, "snapshot.json");
  run(review, "snapshot", project, "--output", snapshot);
  const classes = 'class="report-return report-return-early"';
  const link = '<a ' + classes + ' href="#report-contents">Back to contents</a>';
  const endLink = '<a class="report-return" href="#report-contents">Back to contents</a>';
  for (const [html, id] of [
    [run(scanner, project, "--format", "html"), "report-findings"],
    [run(review, "compare", snapshot, snapshot, "--format", "html"), "report-persisting"]
  ]) {
    const start = html.indexOf('<h2 id="' + id + '" tabindex="-1">');
    assert.ok(start >= 0, id + " remains a focusable heading target");
    const headingEnd = html.indexOf("</h2>", start) + "</h2>".length;
    const listEnd = html.indexOf("</ul>", headingEnd) + "</ul>".length;
    const section = html.slice(headingEnd, listEnd);
    assert.ok((section.match(/<li(?: |>)/g) || []).length >= 10, "fixture must contain a long list");
    assert.ok(section.startsWith(link + "<ul>"), "return link is reachable before reading the long list");
    assert.ok(html.startsWith(endLink, listEnd), "the original end link is preserved");
    assert.equal(html.split(classes).length - 1, 1, "no extra link is added to empty or short sections");
  }
});
