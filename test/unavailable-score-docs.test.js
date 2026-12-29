import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const guide = fs.readFileSync(new URL("../docs/scoring.md", import.meta.url), "utf8");
const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scoring guide separates actual zero, missing score and provisional coverage", () => {
  const section = guide.split("### Recorded zero is different from an unavailable score")[1];
  assert.match(section, /recorded zero is a real observed value/);
  assert.match(section, /Incomplete or unknown coverage, numeric score/);
  assert.match(section, /Score absent, null or invalid/);
  assert.match(section, /withhold an unavailable\s+score and grade rather than substituting zero/);
  assert.match(section, /badge with an unavailable score shows `UNAVAILABLE`/);
  assert.match(section, /Older images can display a\s+number for malformed evidence/);
  assert.match(section, /finite number\s+in the inclusive range 0–100/);
  assert.match(section, /numeric-looking string such as `"88"`/);
  assert.match(section, /terminal, Markdown and HTML display\s+an unavailable score and grade without a numeric scale/);
  assert.match(section, /compact badge also rejects finite values outside 0–100/);
  assert.match(section, /valid recorded score of 100 remains 100/);
  assert.match(section, /score, coverage and tool version before drawing a conclusion/);
  assert.match(section, /not a rewrite of captured\s+evidence/);
});

test("actual scanner records a bounded numeric score in local JSON", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-score-guide-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  fs.writeFileSync(path.join(root, "README.md"), "# Synthetic project\n");
  const result = spawnSync(process.execPath, [scanner, root, "--json"], {encoding:"utf8", timeout:30000});
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.coverage.complete, true);
  assert.ok(Number.isInteger(report.summary.score));
  assert.ok(report.summary.score >= 0 && report.summary.score <= 100);
});
