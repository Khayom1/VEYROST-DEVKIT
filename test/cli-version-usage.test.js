import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("scan and review point to standalone --version without starting a command", (t) => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-version-usage-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const resultFile = "must-not-be-created.json";
  const run = (cli, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    return result;
  };
  const mixed = [
    [scan, "--version", "."],
    [scan, "--json", "--version"],
    [review, "--version", "snapshot"],
    [review, "snapshot", "--output", resultFile, "--version"],
    [review, "compare", "missing-before.json", "missing-after.json", "--version"],
    [review, "inspect", "missing-snapshot.json", "--version"],
    [review, "guide", "--version"],
    [review, "guide", "--locale", "tg", "--version"],
    [review, "guide", "--locales", "--version"],
    [review, "guide", "--help", "--version"]
  ];
  for (const [cli, ...args] of mixed) {
    const result = run(cli, ...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Use --version by itself\./);
    assert.doesNotMatch(result.stderr, /missing-(?:before|after|snapshot)|must-not-be-created/);
  }
  assert.equal(fs.existsSync(path.join(cwd, resultFile)), false);
  for (const cli of [scan, review]) {
    const version = run(cli, "--version");
    assert.equal(version.status, 0, version.stderr);
    assert.match(version.stdout, /^\d+\.\d+\.\d+\n$/);
    assert.equal(version.stderr, "");
  }

  fs.mkdirSync(path.join(cwd, "--version"));
  fs.writeFileSync(path.join(cwd, "--version", "README.md"), "# Ordinary directory\n");
  const scanResult = run(scan, "--json", "--", "--version");
  assert.equal(scanResult.status, 0, scanResult.stderr);
  assert.equal(JSON.parse(scanResult.stdout).summary.filesScanned, 1);
  const snapshotResult = run(review, "snapshot", "--output", "snapshot.json", "--", "--version");
  assert.equal(snapshotResult.status, 0, snapshotResult.stderr);
  const snapshot = fs.readFileSync(path.join(cwd, "snapshot.json"), "utf8");
  assert.equal(JSON.parse(snapshot).report.summary.filesScanned, 1);
});
