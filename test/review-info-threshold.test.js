import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("info is a comparison-only threshold, independent of snapshot config", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-info-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const baseline = path.join(root, "baseline");
  const candidate = path.join(root, "candidate");
  fs.mkdirSync(baseline);
  fs.mkdirSync(candidate);
  for (const project of [baseline, candidate]) {
    fs.writeFileSync(path.join(project, "README.md"), "# Local garden notes\n");
  }
  fs.writeFileSync(path.join(baseline, "CONTRIBUTING.md"), "# Contributing\n\nAdd short garden notes and review them together.\n");
  const before = path.join(root, "before.json");
  const after = path.join(root, "after.json");
  const none = path.join(root, "scanner-none.json");
  const info = path.join(root, "invalid-scanner-info.json");
  const rejected = path.join(root, "rejected.json");
  fs.writeFileSync(none, JSON.stringify({ failOn: "none" }));
  fs.writeFileSync(info, JSON.stringify({ failOn: "info" }));

  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      encoding: "utf8", timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result.stdout;
  }

  // Both captures are complete; scanner configuration is not a review gate.
  run(0, "snapshot", baseline, "--config", none, "--output", before);
  run(0, "snapshot", candidate, "--config", none, "--output", after);
  assert.equal(run(2, "snapshot", candidate, "--config", info, "--output", rejected), "");
  assert.equal(fs.existsSync(rejected), false);

  const args = ["compare", before, after, "--format", "json"];
  const ordinary = JSON.parse(run(0, ...args, "--fail-on", "low"));
  const inclusive = JSON.parse(run(1, ...args, "--fail-on", "info"));
  assert.equal(ordinary.comparable, true);
  assert.equal(inclusive.comparable, true);
  assert.deepEqual(ordinary.introduced.map(({ ruleId, severity }) => [ruleId, severity]), [["DOC010", "info"]]);
  assert.deepEqual(inclusive.introduced, ordinary.introduced, "both thresholds use the same observed evidence");
  assert.deepEqual(ordinary.gate, { threshold: "low", failedFindings: 0 });
  assert.deepEqual(inclusive.gate, { threshold: "info", failedFindings: 1 });
});
