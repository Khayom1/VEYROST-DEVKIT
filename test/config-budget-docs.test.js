import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const guide = fs.readFileSync(new URL("../docs/review.md", import.meta.url), "utf8");

test("documented config preflight succeeds but admitted configuration can exceed scan budget", t => {
  assert.match(guide, /Selecting an identical external copy with `--config` does not remove/);
  assert.match(guide, /incomplete evidence \(exit 4\)[\s\S]*?MAX_FILE_BYTES/);
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-budget-docs-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  const original = '{"maxFileBytes":32}'.padEnd(64, " ");
  const originalPath = path.join(project, "veyrost.config.json");
  fs.writeFileSync(originalPath, original);
  fs.writeFileSync(path.join(root, "same.json"), original);
  fs.writeFileSync(path.join(root, "larger.json"), '{"maxFileBytes":64}');
  const capture = (name, config, exit) => {
    const file = path.join(root, name + ".json");
    const args = ["snapshot", "project", "--output", file];
    if (config) args.push("--config", config);
    const result = spawnSync(process.execPath, [review, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, exit, result.stderr);
    return JSON.parse(fs.readFileSync(file, "utf8")).report.coverage;
  };
  const initial = capture("initial", null, 4);
  const copiedPolicy = capture("copied", "../same.json", 4);
  const recovered = capture("recovered", "../larger.json", 0);
  for (const partial of [initial, copiedPolicy]) {
    assert.equal(partial.complete, false);
    assert.deepEqual(partial.issues, [{ code: "MAX_FILE_BYTES", path: "veyrost.config.json" }]);
    assert.equal(partial.counts.filesRead, 0);
    assert.equal(partial.counts.filesDiscovered, 1);
    assert.equal(partial.counts.failedReads, 1);
    assert.equal(partial.counts.bytesRead, 0);
    assert.equal(partial.policyFingerprint, recovered.policyFingerprint);
  }
  assert.equal(recovered.complete, true);
  assert.equal(recovered.counts.filesRead, 1);
  assert.equal(recovered.counts.bytesRead, 64);
  assert.equal(fs.readFileSync(originalPath, "utf8"), original);
  const compared = spawnSync(process.execPath, [review, "compare", "initial.json", "recovered.json", "--fail-on", "none", "--format", "json"],
    { cwd: root, encoding: "utf8", timeout: 10000 });
  assert.ifError(compared.error);
  assert.equal(compared.status, 4, compared.stderr);
  assert.deepEqual(JSON.parse(compared.stdout).reasons, ["BEFORE_INCOMPLETE"]);
});
