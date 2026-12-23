import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("the scanner rejects more than one explicit config without saving a report", (t) => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-duplicate-config-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const project = path.join(dir, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Sample project\n");
  fs.writeFileSync(path.join(project, "first.json"), "{}\n");
  fs.writeFileSync(path.join(project, "-second.json"), "{}\n");
  const invoke = (args) => spawnSync(process.execPath, [scanner, project, "--json", ...args], {
    cwd: dir, encoding: "utf8",
  });
  const cases = [
    ["--config", "first.json", "--config", "first.json"],
    ["--config", "first.json", "--config=-second.json"],
    ["--config=-second.json", "--config", "first.json"],
  ];
  for (const [i, opts] of cases.entries()) {
    const output = path.join(dir, `unexpected-${i}.json`);
    const result = invoke([...opts, "--output", output]);
    assert.equal(result.status, 2, opts.join(" "));
    assert.match(result.stderr, /Specify the configuration file only once/);
    assert.doesNotMatch(result.stderr, /first\.json|-second\.json|unexpected-/);
    assert.equal(result.stdout, "");
    assert.equal(fs.existsSync(output), false);
  }
  for (const opts of [["--config", "first.json"], ["--config=-second.json"], []]) {
    const result = invoke(opts);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(JSON.parse(result.stdout).coverage.complete, true);
  }
});
