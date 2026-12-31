import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML explains which snapshots need recapturing and why", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-reasons-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "garden");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Neighborhood garden\n");
  const before = path.join(root, "before.json");
  const budget = path.join(root, "small-budget.json");
  const policy = path.join(root, "new-policy.json");
  const incomplete = path.join(root, "incomplete.json");
  const different = path.join(root, "different.json");
  fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 8 }));
  fs.writeFileSync(policy, JSON.stringify({ ignorePatterns: ["unrelated/**"] }));
  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      encoding: "utf8", timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result.stdout;
  }
  run(0, "snapshot", project, "--output", before);
  run(4, "snapshot", project, "--config", budget, "--output", incomplete);
  run(0, "snapshot", project, "--config", policy, "--output", different);

  const args = (baseline, candidate) => ["compare", baseline, candidate, "--fail-on", "none", "--format"];
  const passing = run(0, ...args(before, before), "html");
  assert.doesNotMatch(passing, /Why this comparison cannot pass/);
  assert.doesNotMatch(passing, /report-check-confidence/);
  const beforeIncomplete = run(4, ...args(incomplete, before), "html");
  assert.match(beforeIncomplete, /before snapshot is incomplete\. Check its coverage issues and capture the original baseline again\. <code>BEFORE_INCOMPLETE<\/code>/);
  const afterIncomplete = run(4, ...args(before, incomplete), "html");
  assert.match(afterIncomplete, /after snapshot is incomplete\. Check its coverage issues and capture the candidate again\. <code>AFTER_INCOMPLETE<\/code>/);

  const incompatible = run(4, ...args(incomplete, different), "html");
  const reasons = incompatible.match(/<ul class="comparison-reasons">(.*?)<\/ul>/)?.[1];
  assert.ok(reasons, "reasons are grouped in a list");
  assert.deepEqual([...reasons.matchAll(/<code>(.*?)<\/code>/g)].map((match) => match[1]),
    ["BEFORE_INCOMPLETE", "POLICY_MISMATCH"]);
  assert.match(reasons, /The scan policies differ\. Capture the baseline and candidate with the same scan rules and scope\./);
  for (const report of [beforeIncomplete, afterIncomplete, incompatible]) {
    assert.match(report, /id="report-checks" tabindex="-1">Check changes \(provisional\)<\/h2><p id="report-check-confidence" class="status">These check changes are provisional until both snapshots are complete and compatible\.<\/p>/);
    assert.match(report, /<table aria-describedby="report-check-confidence">/);
  }
  const recovery = [
    [incomplete, before, ["BEFORE_INCOMPLETE"], ["capture the original baseline again."]],
    [before, incomplete, ["AFTER_INCOMPLETE"], ["capture the candidate again."]],
    [incomplete, different, ["BEFORE_INCOMPLETE", "POLICY_MISMATCH"],
      ["capture the original baseline again.", "with the same scan rules and scope."]],
  ];
  for (const [baseline, candidate, codes, actions] of recovery) {
    for (const format of ["text", "markdown"]) {
      const result = run(4, ...args(baseline, candidate), format);
      const explanation = result.split("Why this comparison cannot pass:")[1].split("Snapshot provenance")[0];
      for (const [index, code] of codes.entries()) {
        assert.ok(explanation.includes(format === "markdown" ? code.replaceAll("_", "\\_") : code));
        assert.ok(explanation.includes(actions[index]));
      }
    }
  }
  for (const format of ["text", "markdown"]) {
    assert.doesNotMatch(run(0, ...args(before, before), format), /Why this comparison cannot pass/);
  }
  const json = JSON.parse(run(4, ...args(incomplete, different), "json"));
  assert.deepEqual(json.reasons, ["BEFORE_INCOMPLETE", "POLICY_MISMATCH"]);
});
