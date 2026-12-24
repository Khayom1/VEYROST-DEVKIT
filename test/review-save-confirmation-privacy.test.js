import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("portable evidence excludes the absolute local save confirmation path", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-handoff-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = "example source";
  const artifacts = "local handoff folder";
  fs.mkdirSync(path.join(root, project));
  fs.mkdirSync(path.join(root, artifacts));
  fs.writeFileSync(path.join(root, project, "README.md"), "# Ordinary sample project\n");
  const capture = path.join(artifacts, "before.json");
  const comparison = path.join(artifacts, "comparison.json");
  const scannerReport = path.join(artifacts, "scanner.txt");

  const saved = (cli, args, file, prefix) => {
    const result = spawnSync(process.execPath, [cli, ...args, "--output", file],
      { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    const absolute = path.join(root, file);
    assert.equal(result.stdout.split("\n")[0], prefix + absolute);
    const body = fs.readFileSync(absolute, "utf8");
    // The save message is separate from even the compact human-readable
    // scanner report. Ordinary full scanner JSON retains its repository path.
    assert(!body.includes(root));
    assert(!body.includes(artifacts));
    return body;
  };

  const snapshot = JSON.parse(saved(review, ["snapshot", project], capture, "Snapshot written to "));
  assert.equal(snapshot.kind, "veyrost-review-snapshot");
  const compared = JSON.parse(saved(review, ["compare", capture, capture, "--format", "json"],
    comparison, "Review written to "));
  assert.equal(compared.status, "pass");
  assert.match(saved(scanner, [project, "--format", "text"], scannerReport, "Report written to "), /VEYROST/);
});
