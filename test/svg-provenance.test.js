import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { renderSvg } from "../src/svg-report.js";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const sample = {
  tool: "VEYROST-DEVKIT", generatedAt: "2026-12-28T10:15:30Z", version: "0.1.2-fixture",
  summary: { score: 88, grade: "B", label: "Good", filesScanned: 4, checksPassed: 2, checksTotal: 3 },
  coverage: { complete: true, issues: [] }
};

test("standalone scorecard carries recorded UTC time and actual tool version in visible and accessible text", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-svg-provenance-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cwd, "project"));
  fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Ordinary local fixture\n");
  const run = (...args) => {
    const r = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(r.error);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  const version = run("--version").trim();
  const svg = run("project", "--format", "svg");
  const label = svg.match(/<text class="score-provenance"[^>]*>([^<]+)<\/text>/)?.[1];
  assert.ok(label, "capture metadata is visible");
  assert.match(label, /Captured UTC: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/);
  assert.ok(label.endsWith(" · Tool version: " + version));
  assert.ok(svg.match(/<desc id="desc">([^<]+)<\/desc>/)?.[1].includes(label));
  assert.ok(!svg.includes(cwd));

  const partial = renderSvg({ ...sample, coverage: { complete: false, issues: [{ code: "LIMIT" }] } });
  assert.match(partial, /No verified grade was assigned\./);
  assert.match(partial, /Captured UTC: 2026-12-28T10:15:30\.000Z · Tool version: 0\.1\.2-fixture/);
});

test("scorecard does not invent absent or malformed capture metadata", () => {
  for (const generatedAt of [undefined, "2026-02-30T10:00:00Z", "2026-12-28", "not a date"]) {
    const svg = renderSvg({ ...sample, generatedAt, version: undefined });
    assert.match(svg, /Captured UTC: not available · Tool version: not available/);
  }
  const unusual = renderSvg({ ...sample, version: "<markup>" });
  assert.match(unusual, /Tool version: not available/);
  assert.doesNotMatch(unusual, /<markup>/);
});

test("scorecard retains a long snapshot-valid tool version on separate visible footer lines", () => {
  const version = "999.999.999-" + "W".repeat(32);
  const svg = renderSvg({...sample, version});
  assert.match(svg, /<tspan x="64" y="510">Captured UTC: 2026-12-28T10:15:30\.000Z<\/tspan>/);
  assert.ok(svg.includes('<tspan x="64" y="528">Tool version: ' + version + '</tspan>'));
  assert.ok(svg.match(/<desc id="desc">([^<]+)<\/desc>/)?.[1].includes("Tool version: " + version));
  const invalid = renderSvg({...sample, version: version + "W"});
  assert.match(invalid, /Tool version: not available/);
  assert.doesNotMatch(invalid, /<tspan x="64" y="528">/);
});
