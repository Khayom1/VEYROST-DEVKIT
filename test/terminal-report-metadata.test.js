import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("human terminal and saved text reports identify when and with which version they were produced", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-text-metadata-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local fixture\n");
  const run = (args) => {
    const result = spawnSync(process.execPath, [scanner, ...args],
      { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  const version = run(["--version"]).trim();
  const start = Date.now();
  const displayed = run([project, "--format", "text"]);
  const filename = path.join(root, "report.txt");
  const confirmation = run([project, "--output", filename]);
  assert.match(confirmation, /Report written to /);
  const saved = fs.readFileSync(filename, "utf8");
  const end = Date.now();
  for (const report of [displayed, saved]) {
    const capture = report.match(/^Captured \(UTC\): (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)$/m);
    assert.ok(capture, "a human report must carry the capture timestamp");
    assert.ok(Date.parse(capture[1]) >= start && Date.parse(capture[1]) <= end);
    assert.ok(report.includes("Tool version: " + version + "\n"));
  }
});
