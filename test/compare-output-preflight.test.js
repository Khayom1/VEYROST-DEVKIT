import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("compare validates an explicit output before reading snapshot files", (t) => {
  const rawRoot = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-output-preflight-"));
  t.after(() => fs.rmSync(rawRoot, { recursive: true, force: true }));
  const root = fs.realpathSync(rawRoot);
  const project = fs.mkdirSync(path.join(root, "project"), { recursive: true });
  fs.writeFileSync(path.join(project, "README.md"), "# Demo project\n");
  fs.writeFileSync(path.join(root, "existing.json"), "keep this original file\n");
  const run = (args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  };

  const invalidOutputs = [
    ["existing.json", /Output already exists/],
    ["missing-dir/destination.json", /Output directory is unavailable/],
  ];
  for (const [name, reason] of invalidOutputs) {
    const result = run(["compare", "missing-before.json", "missing-after.json", "--output", name]);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, reason);
    assert.doesNotMatch(result.stderr, /BEFORE\.json|AFTER\.json/);
  }
  assert.equal(fs.readFileSync(path.join(root, "existing.json"), "utf8"), "keep this original file\n");
  assert.equal(fs.existsSync(path.join(root, "missing-dir")), false);

  const capture = run(["snapshot", project, "--output", "input.json"]);
  assert.equal(capture.status, 0, capture.stderr);
  const wrongInput = run(["compare", "input.json", "missing-after.json", "--output", "review.json"]);
  assert.equal(wrongInput.status, 2, wrongInput.stderr);
  assert.match(wrongInput.stderr, /AFTER\.json: Invalid snapshot/);
  assert.equal(fs.existsSync(path.join(root, "review.json")), false);

  const args = ["compare", "input.json", "input.json", "--format", "json"];
  const streamed = run(args);
  assert.equal(streamed.status, 0, streamed.stderr);
  assert.equal(JSON.parse(streamed.stdout).comparable, true);
  const saved = run([...args, "--output", "review.json"]);
  assert.equal(saved.status, 0, saved.stderr);
  assert.equal(fs.readFileSync(path.join(root, "review.json"), "utf8"), streamed.stdout);
});
