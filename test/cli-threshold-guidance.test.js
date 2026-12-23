import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const scanHint = "Set failOn in veyrost.config.json or a --config file; --fail-on belongs to veyrost-review compare.";
const reviewHint = "--strict is a veyrost-devkit scanner option. Use veyrost-review compare --help for comparison thresholds.";

test("threshold options used on the wrong CLI point to the right tool", (t) => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-threshold-usage-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const output = path.join(cwd, "never-written.json");
  const cases = [
    [scanner, [".", "--fail-on", "private-example-level"], scanHint],
    [scanner, [".", "--fail-on=private-example-level"], scanHint],
    [review, ["snapshot", ".", "--strict"], reviewHint],
    [review, ["compare", "missing-before.json", "missing-after.json", "--strict"], reviewHint]
  ];
  for (const [cli, args, hint] of cases) {
    const result = spawnSync(process.execPath, [cli, ...args, "--output", output], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    const prefix = cli === scanner ? "VEYROST-DEVKIT: " : "VEYROST REVIEW: ";
    assert.equal(result.stderr, prefix + hint + "\n");
    assert.equal(fs.existsSync(output), false);
  }
});
