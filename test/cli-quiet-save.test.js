import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scanner quiet saves preserve reports and gate exit codes without printing paths", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-quiet-save-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cwd, "project"));
  fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Local fixture\n");
  fs.writeFileSync(path.join(cwd, "project", "notes.txt"), "ordinary text\n");
  fs.writeFileSync(path.join(cwd, "partial.json"), '{"maxFiles":1,"failOn":"none"}');
  const run = (...args) => {
    const r = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(r.error);
    assert.equal(r.signal, null);
    return r;
  };
  for (const [name, expected, options] of [
    ["complete", 0, []], ["strict", 1, ["--strict"]], ["incomplete", 4, ["--config", path.join(cwd, "partial.json")]]
  ]) {
    const loud = run("project", "--json", "-o", name + "-normal.json", ...options);
    const quiet = run("project", "--json", "-o", name + "-quiet.json", "--quiet-save", ...options);
    assert.equal(loud.status, expected, loud.stderr);
    assert.match(loud.stdout, /Report written to/);
    assert.equal(quiet.status, expected, quiet.stderr);
    assert.equal(quiet.stdout, "");
    assert.equal(quiet.stderr, "");
    const a = JSON.parse(fs.readFileSync(path.join(cwd, name + "-normal.json"), "utf8"));
    const b = JSON.parse(fs.readFileSync(path.join(cwd, name + "-quiet.json"), "utf8"));
    assert.deepEqual(a.summary, b.summary);
    assert.deepEqual(a.coverage, b.coverage);
    assert.deepEqual(a.findings, b.findings);
    assert.equal(a.repository, b.repository);
  }
  const existing = fs.readFileSync(path.join(cwd, "complete-quiet.json"), "utf8");
  const refused = run("project", "--quiet-save", "-o", "complete-quiet.json");
  assert.equal(refused.status, 2);
  assert.equal(refused.stdout, "");
  assert.match(refused.stderr, /Output already exists/);
  assert.equal(fs.readFileSync(path.join(cwd, "complete-quiet.json"), "utf8"), existing);
  const inside = run("project", "--quiet-save", "-o", "project/inside.json");
  assert.equal(inside.status, 2);
  assert.equal(inside.stdout, "");
  assert.match(inside.stderr, /outside the scanned repository/);
  assert.equal(fs.existsSync(path.join(cwd, "project", "inside.json")), false);
  const help = run("--help");
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--quiet-save.*--output/);
});

test("scanner rejects quiet-save without a destination or with an assigned value", t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-quiet-args-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  for (const [args, expected] of [
    [["--quiet-save", "--json"], /--quiet-save requires --output/],
    [["--quiet-save=false", "-o", "unused.json"], /--quiet-save does not take a value/],
    [["--quiet-save", "--quiet-save", "-o", "unused.json"], /only once/]
  ]) {
    const r = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(r.error);
    assert.equal(r.status, 2);
    assert.equal(r.stdout, "");
    assert.match(r.stderr, expected);
    assert.equal(fs.existsSync(path.join(cwd, "unused.json")), false);
  }
});
