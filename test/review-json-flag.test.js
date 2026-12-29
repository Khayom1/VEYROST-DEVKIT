import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-json-flag-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  return {
    cwd,
    run: (...args) => {
      const result = spawnSync(process.execPath, [cli, ...args], {
        cwd, encoding: "utf8", timeout: 10000
      });
      assert.ifError(result.error);
      assert.equal(result.signal, null);
      return result;
    }
  };
}

test("--json matches --format json for complete and incomplete evidence", (t) => {
  const { cwd, run } = fixture(t);
  const project = path.join(cwd, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Local fixture\n");
  fs.writeFileSync(path.join(project, "notes.md"), "Local notes.\n");
  let result = run("snapshot", "project", "-o", "complete.json");
  assert.equal(result.status, 0, result.stderr);
  fs.writeFileSync(path.join(project, "veyrost.config.json"), '{"maxFiles":1}');
  result = run("snapshot", "project", "-o", "partial.json");
  assert.equal(result.status, 4, result.stderr);

  for (const [evidence, exit] of [["complete.json", 0], ["partial.json", 4]]) {
    const long = run("compare", evidence, evidence, "--fail-on=none", "--format=json");
    const short = run("compare", evidence, evidence, "--fail-on=none", "--json");
    assert.equal(short.status, exit, short.stderr);
    assert.equal(long.status, exit, long.stderr);
    assert.equal(short.stderr, "");
    assert.equal(short.stdout, long.stdout);
    assert.doesNotThrow(() => JSON.parse(short.stdout));
  }

  fs.copyFileSync(path.join(cwd, "complete.json"), path.join(cwd, "--json"));
  const positional = run("compare", "--format=json", "--", "--json", "complete.json");
  assert.equal(positional.status, 0, positional.stderr);
  assert.doesNotThrow(() => JSON.parse(positional.stdout));
});

test("snapshot explains its fixed JSON format and compare rejects a second format selection", (t) => {
  const { cwd, run } = fixture(t);
  const wrongCommand = run("snapshot", "-o", "should-not-exist.json", "--json");
  assert.equal(wrongCommand.status, 2);
  assert.equal(wrongCommand.stdout, "");
  assert.match(wrongCommand.stderr, /Snapshot output is already JSON/);
  const cases = [
    ["--json", "--format=html"],
    ["--format=json", "--json"],
    ["--json", "--json"],
    ["--json=false"]
  ];
  for (const flags of cases) {
    const invalid = run("compare", "before.json", "after.json", "-o", "should-not-exist.json", ...flags);
    assert.equal(invalid.status, 2);
    assert.equal(invalid.stdout, "");
    assert.match(invalid.stderr, /supplied more than once|--json does not take a value/);
  }
  assert.equal(fs.existsSync(path.join(cwd, "should-not-exist.json")), false);
  assert.match(run("compare", "--help").stdout, /--json.*--format json/);
  assert.doesNotMatch(run("snapshot", "--help").stdout, /--json/);
});
