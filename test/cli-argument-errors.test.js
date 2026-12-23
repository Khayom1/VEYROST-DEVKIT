import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scanner usage errors explain invalid arguments without repeating arbitrary input", (t) => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-argument-errors-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const output = path.join(cwd, "never-written.json");
  const cases = [
    [["--example-unknown=ordinary-example-name"], /Unknown option/, ["example-unknown", "ordinary-example-name"]],
    [["--format=ordinary-example-format"], /Unsupported format/, ["ordinary-example-format"]],
    [["--format", "another-example-format"], /Unsupported format/, ["another-example-format"]],
    [["first-directory", "extra-example-path"], /Unexpected argument/, ["first-directory", "extra-example-path"]]
  ];
  for (const [args, category, forbidden] of cases) {
    const result = spawnSync(process.execPath, [scanner, ...args, "--output", output],
      { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, category);
    for (const value of forbidden) assert.ok(!result.stderr.includes(value), result.stderr);
    assert.match(result.stderr, /--help/);
    assert.equal(fs.existsSync(output), false);
  }
});
