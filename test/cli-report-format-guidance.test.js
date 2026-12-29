import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("known report formats on the wrong CLI point to the correct command before reading inputs", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-format-guidance-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const cases = [
    ...["summary", "summary-md", "summary-json"].map(format =>
      [scan, ["missing-project", "--format=" + format], /veyrost-review compare --help/]),
    ...["svg", "badge"].map(format =>
      [review, ["compare", "missing-before.json", "missing-after.json", "--format", format], /veyrost-devkit --help/]),
  ];
  for (const [cli, args, expected] of cases) {
    const result = spawnSync(process.execPath, [cli, ...args, "-o", "unwritten.report"], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, expected);
    assert.doesNotMatch(result.stderr, /missing-project|missing-before|missing-after/);
    assert.equal(fs.existsSync(path.join(cwd, "unwritten.report")), false);
  }
});

test("format aliases in installed help produce equivalent reports without bypassing conflicts", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-format-aliases-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.writeFileSync(path.join(cwd, "README.md"), "# Fixture\n");
  const run = args => {
    const result = spawnSync(process.execPath, [scan, ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    return result;
  };
  const help = run(["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /terminal = text; md = markdown/);
  for (const [canonical, alias] of [["text", "terminal"], ["markdown", "md"]]) {
    const baseline = run([".", "--format", canonical]);
    const alternate = run([".", "--format", alias]);
    const multiple = run([".", "--format", canonical, "--format", alias]);
    assert.notEqual(baseline.stdout, "");
    assert.equal(alternate.status, baseline.status);
    assert.equal(multiple.status, baseline.status);
    // Report generation timestamps may differ between invocations.
    const normalize = value => value.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, "TIMESTAMP");
    assert.equal(normalize(alternate.stdout), normalize(baseline.stdout));
    assert.equal(normalize(multiple.stdout), normalize(baseline.stdout));
  }
  const conflict = run([".", "--format", "md", "--json"]);
  assert.equal(conflict.status, 2);
  assert.equal(conflict.stdout, "");
  assert.match(conflict.stderr, /Choose one report format/);
});
