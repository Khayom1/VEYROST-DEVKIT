import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { renderHtml } from "../src/html-report.js";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));

function assertNavigation(html, sections, state = "") {
  const nav = html.match(/<nav aria-label="Report contents">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(nav, "scan report has a named navigation landmark");
  assert.ok(nav.includes('<h2 id="report-contents" tabindex="-1">In this report</h2>'));
  const targets = [...nav.matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)].map(([, id, title]) => [id, title]);
  assert.deepEqual(targets, sections.map(([id,title])=>[id,title+(state&&id!=="report-coverage"?" ("+state+")":"")]));
  const back = '<a class="report-return" href="#report-contents">Back to contents</a>';
  for (const [i, [id, title]] of sections.entries()) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1);
    const qualifier = state && id !== "report-coverage" ? ' <small class="report-section-coverage" id="' + id + '-coverage">(' + state + ')</small>' : "";
    const heading = '<h2 id="' + id + '" tabindex="-1">' + title + qualifier + '</h2>';
    assert.ok(html.includes(heading), id + " targets a focusable heading");
    const next = sections[i + 1]?.[0];
    const end = next ? html.indexOf('<h2 id="' + next + '"') : html.length;
    assert.equal(html.slice(html.indexOf(heading), end).split(back).length - 1, 1);
  }
}

test("actual scan HTML links to coverage, checks and findings even when scan is incomplete", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-scan-navigation-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary project\n");
  const config = path.join(root, "limit.json");
  fs.writeFileSync(config, JSON.stringify({ maxFileBytes: 1 }));
  for (const [extra, expected, label] of [[[], 0, "COMPLETE for the declared scan policy"], [["--config", config], 4, "INCOMPLETE:"]]) {
    const run = spawnSync(process.execPath, [cli, project, "--format", "html", ...extra], { encoding: "utf8", timeout: 10000 });
    assert.ifError(run.error);
    assert.equal(run.status, expected, run.stderr);
    assert.ok(run.stdout.includes(label), "coverage status is still visible");
    assert.match(run.stdout, /@media screen and \(prefers-color-scheme:light\)/);
    const time = run.stdout.match(/Captured: <time datetime="([^"]+)">([^<]+)<\/time>/);
    assert.ok(time, "browser output exposes the actual capture time");
    assert.equal(new Date(time[1]).toISOString(), time[1]);
    assert.equal(time[2], time[1].replace("T", " ").replace(/Z$/, " UTC"));
    const title = expected === 0 ? "Coverage complete" : "Coverage incomplete";
    assert.ok(run.stdout.includes("<title>" + title + " — VEYROST-DEVKIT report</title>"),
      "browser tabs identify the scan's coverage state");
    assertNavigation(run.stdout, [["report-coverage", "Coverage"], ["report-checks", "Checks"], ["report-findings", "Findings"]], expected === 4 ? "incomplete coverage" : "");
  }
});

test("a scan without coverage metadata has no dead coverage link", () => {
  const html = renderHtml({ tool: "Fixture", generatedAt: "", checks: [], findings: [], summary: {} });
  assert.ok(html.includes("INCOMPLETE / UNKNOWN coverage"));
  assert.ok(html.includes("<title>Coverage unknown — Fixture report</title>"));
  assert.doesNotMatch(html, /report-coverage/);
  assertNavigation(html, [["report-checks", "Checks"], ["report-findings", "Findings"]], "unknown coverage");
});
