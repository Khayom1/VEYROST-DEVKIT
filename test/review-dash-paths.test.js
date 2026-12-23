import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("real review CLI compares dash-prefixed snapshots and saves a dash-prefixed report", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-dash-paths-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "-project"));
  fs.writeFileSync(path.join(root, "-project", "notes.txt"), "Garden measurements\n");

  const run = (expectedStatus, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
    return result;
  };
  run(0, "snapshot", "--output=-before.json", "--", "-project");
  run(0, "snapshot", "./-project", "--output", "./-after.json");

  const rejected = run(2, "compare", "--format", "json", "--output=-review.json", "-before.json", "-after.json");
  assert.match(rejected.stderr, /unsupported option/i);
  assert.equal(fs.existsSync(path.join(root, "-review.json")), false);

  run(0, "compare", "--format", "json", "--output=-review.json", "--", "-before.json", "-after.json");
  const saved = fs.readFileSync(path.join(root, "-review.json"), "utf8");
  const { stdout } = run(0, "compare", "./-before.json", "./-after.json", "--format", "json");
  assert.equal(saved, stdout);

  const comparison = JSON.parse(saved);
  assert.equal(comparison.status, "pass");
  assert.equal(comparison.comparable, true);
  assert.equal(comparison.exitCode, 0);
});
