import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("relative config starts at the target while evidence paths start at the shell directory", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-cli-relative-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  const config = "settings/scan.json";
  fs.mkdirSync(path.join(project, "settings"), { recursive: true });
  fs.mkdirSync(path.join(root, "settings"));
  fs.mkdirSync(path.join(root, "review-artifacts"));
  fs.writeFileSync(path.join(project, "greeting.txt"), "Салом!\n");
  // Both files are valid so a wrong base is detected by the effective value.
  fs.writeFileSync(path.join(project, config), JSON.stringify({ maxFiles: 12, failOn: "none" }));
  fs.writeFileSync(path.join(root, config), JSON.stringify({ maxFiles: 123, failOn: "none" }));

  function run(cli, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  }
  const scan = "review-artifacts/scan.json";
  const before = "review-artifacts/before.json";
  const after = "review-artifacts/after.json";
  const comparison = "review-artifacts/review.json";
  const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

  run(scanner, "./project", "--config", config, "--format", "json", "--output", scan);
  run(review, "snapshot", "./project", "--config", config, "--output", before);
  run(review, "snapshot", "./project", "--config", config, "--output", after);
  run(review, "compare", before, after, "--format", "json", "--output", comparison);

  for (const coverage of [read(scan).coverage, read(before).report.coverage, read(after).report.coverage]) {
    assert.equal(coverage.complete, true);
    assert.equal(coverage.limits.maxFiles, 12);
  }
  assert.equal(read(comparison).status, "pass");
  assert.equal(fs.existsSync(path.join(project, "review-artifacts")), false);
});

test("scanner help explains the two relative path bases", () => {
  const result = spawnSync(process.execPath, [scanner, "--help"], {encoding: "utf8", timeout: 10000});
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Relative --config paths start at the target directory\./);
  assert.match(result.stdout, /Relative --output paths start at the current working directory\./);
});
