import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
test("attached values to switches receive precise guidance without exposing the value or starting the command", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-switch-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const marker = "fixture-private-value";
  const cases = [
    ...["--strict", "--json", "--help", "-h", "--version"].map(flag => [scan, [], flag]),
    ...["--json", "--help", "-h", "--version"].map(flag => [review, ["compare", "missing-before", "missing-after", "-o", "report.json"], flag]),
    ...["--help", "-h", "--version"].map(flag => [review, [], flag]),
    ...["--help", "-h"].map(flag => [review, ["guide"], flag])
  ];
  for (const [cli, prefix, flag] of cases) {
    for (const value of ["", marker]) {
      const result = spawnSync(process.execPath, [cli, ...prefix, flag + "=" + value], {cwd, encoding:"utf8", timeout:10000});
      assert.ifError(result.error);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, "");
      assert.ok(result.stderr.includes(flag + " does not take a value."), result.stderr);
      assert.ok(!result.stderr.includes(marker));
    }
  }
  assert.deepEqual(fs.readdirSync(cwd), []);
});

test("a dash-prefixed literal directory is still accepted after the separator", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-literal-switch-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const target = "--json=false";
  fs.mkdirSync(path.join(cwd, target));
  fs.writeFileSync(path.join(cwd, target, "README.md"), "# Local fixture\n");
  const result = spawnSync(process.execPath, [scan, "--json", "--", target], {cwd, encoding:"utf8", timeout:10000});
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).summary.filesScanned, 1);
});
