import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function fixture(t) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-empty-target-")));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const cwd = path.join(base, "project fixture");
  fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(cwd, "README.md"), "# Local fixture\n");

  function run(cli, args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  }

  return { base, cwd, run };
}

test("scanner rejects an explicitly empty directory instead of scanning the current directory", (t) => {
  const { cwd, run } = fixture(t);
  for (const args of [["--json", ""], ["--json", "--", ""]]) {
    const result = run(scanner, args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Target directory cannot be empty\. Omit it or use \./);
  }
  for (const args of [["--json"], [".", "--json"]]) {
    const result = run(scanner, args);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).repository, cwd);
  }
});

test("snapshot rejects an explicitly empty directory without saving evidence", (t) => {
  const { base, run } = fixture(t);
  const output = path.join(base, "before.json");
  for (const target of [[""], ["--", ""]]) {
    const result = run(review, ["snapshot", "--output", output, ...target]);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Target directory cannot be empty\. Omit it or use \./);
    assert.equal(fs.existsSync(output), false);
  }
  for (const target of [[], ["."]]) {
    const result = run(review, ["snapshot", "--output", output, ...target]);
    assert.equal(result.status, 0, result.stderr);
    const saved = JSON.parse(fs.readFileSync(output, "utf8"));
    assert.equal(saved.report.coverage.complete, true);
    fs.unlinkSync(output);
  }
});
