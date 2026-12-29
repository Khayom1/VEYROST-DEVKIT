import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const guide = fs.readFileSync(new URL("../docs/report-selection.md", import.meta.url), "utf8");

test("inspection guidance distinguishes recorded grade from verified presentation", t => {
  assert.match(guide, /recent text inspection renderers display the\s+observed score with `grade not verified`/);
  assert.match(guide, /Older text renderers may still show the recorded letter grade/);
  assert.match(guide, /recorded `score.grade` and `score.value`; check `score.provisional`\s+and `coverage.complete`/);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-inspection-docs-"));
  t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
  fs.mkdirSync(path.join(cwd, "project"));
  fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Local example\n");
  fs.writeFileSync(path.join(cwd, "project", "notes.md"), "Local notes.\n".repeat(200));
  fs.writeFileSync(path.join(cwd, "budget.json"), '{"maxFileBytes":32}');
  const run = (...args) => {
    const r = spawnSync(process.execPath, [review, ...args], {cwd, encoding: "utf8", timeout: 10000});
    assert.ifError(r.error);
    return r;
  };
  assert.equal(run("snapshot", "project", "--config", path.join(cwd, "budget.json"), "--output", "partial.json").status, 4);
  const inspection = run("inspect", "partial.json");
  assert.equal(inspection.status, 4);
  assert.match(inspection.stdout, /PROVISIONAL/);
  const json = run("inspect", "partial.json", "--json");
  assert.equal(json.status, 4);
  const recorded = JSON.parse(json.stdout);
  assert.equal(recorded.coverage.complete, false);
  assert.equal(recorded.score.provisional, true);
  assert.equal(typeof recorded.score.value, "number");
  assert.equal(typeof recorded.score.grade, "string");
  assert.equal(typeof recorded.findings, "number");
});
