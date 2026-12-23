import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("complete snapshots can be compared with different file budgets", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-budgets-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "project"));
  fs.mkdirSync(path.join(root, "review-artifacts"));
  fs.writeFileSync(path.join(root, "project", "a.txt"), "A first note.\n");
  fs.writeFileSync(path.join(root, "project", "b.txt"), "A second note.\n");

  function run(...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: root, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  }

  function capture(label, maxFiles, expectedExit) {
    const config = `review-artifacts/${label}-config.json`;
    const output = `review-artifacts/${label}.json`;
    fs.writeFileSync(path.join(root, config), JSON.stringify({ maxFiles }));
    const result = run("snapshot", "./project", "--config", `../${config}`, "--output", output);
    assert.equal(result.status, expectedExit, result.stderr || result.stdout);
    const snapshot = JSON.parse(fs.readFileSync(path.join(root, output), "utf8"));
    assert.equal(snapshot.report.coverage.limits.maxFiles, maxFiles);
    return { output, coverage: snapshot.report.coverage };
  }

  const before = capture("before", 2, 0);
  const after = capture("after", 4, 0);
  assert.equal(before.coverage.complete, true);
  assert.equal(after.coverage.complete, true);
  assert.equal(after.coverage.policyFingerprint, before.coverage.policyFingerprint);
  assert.equal(before.coverage.counts.filesRead, 2);
  assert.equal(after.coverage.counts.filesRead, 2);

  const comparison = run("compare", before.output, after.output, "--format", "json");
  assert.equal(comparison.status, 0, comparison.stderr || comparison.stdout);
  const result = JSON.parse(comparison.stdout);
  assert.equal(result.status, "pass");
  assert.equal(result.comparable, true);
  assert.deepEqual(result.reasons, []);
  assert.deepEqual(result.before.coverage, before.coverage);
  assert.deepEqual(result.after.coverage, after.coverage);

  const limited = capture("limited", 1, 4);
  const blocked = run("compare", limited.output, after.output, "--format", "json");
  assert.equal(blocked.status, 4, blocked.stderr || blocked.stdout);
  const blockedResult = JSON.parse(blocked.stdout);
  assert.equal(blockedResult.comparable, false);
  assert.deepEqual(blockedResult.reasons, ["BEFORE_INCOMPLETE"]);
});
