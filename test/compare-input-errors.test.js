import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function run(args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

test("compare identifies the rejected input position without echoing paths or contents", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-input-error-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = fs.mkdirSync(path.join(root, "project"), { recursive: true });
  fs.writeFileSync(path.join(project, "README.md"), "# Demo\n");
  const good = path.join(root, "valid.json");
  const bad = path.join(root, "local-label.json");
  const missing = path.join(root, "missing-label.json");
  const output = path.join(root, "comparison.json");
  fs.writeFileSync(bad, '{"ordinary-fixture":');
  const capture = run(["snapshot", project, "--output", good]);
  assert.equal(capture.status, 0, capture.stderr);

  for (const [before, after, label, reason] of [
    [bad, good, "BEFORE.json", "input is not valid JSON"],
    [good, bad, "AFTER.json", "input is not valid JSON"],
    [missing, good, "BEFORE.json", "input path was not found; check that the snapshot exists"],
    [good, missing, "AFTER.json", "input path was not found; check that the snapshot exists"]
  ]) {
    const result = run(["compare", before, after, "--format", "json", "--output", output]);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "VEYROST REVIEW: " + label + ": Invalid snapshot: " + reason + ".\n");
    assert.equal(fs.existsSync(output), false);
  }
  const clean = run(["compare", good, good, "--format", "json"]);
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(clean.stderr, "");
  assert.equal(JSON.parse(clean.stdout).comparable, true);
});

test("compare identifies an explicitly empty snapshot path before opening either snapshot", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-empty-comparison-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const malformed = path.join(root, "malformed.fixture.json");
  const output = path.join(root, "must-not-be-created.json");
  fs.writeFileSync(malformed, '{"malformed":');
  const cases = [
    { inputs: ["", malformed], label: "BEFORE.json" },
    { inputs: [malformed, ""], label: "AFTER.json" },
    { inputs: ["", ""], label: "BEFORE.json" },
    { inputs: ["--", malformed, ""], label: "AFTER.json" }
  ];
  for (const { inputs, label } of cases) {
    const result = run(["compare", "--json", "--output", output, ...inputs]);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "VEYROST REVIEW: " + label + " path cannot be empty.\n");
    assert.equal(fs.existsSync(output), false);
  }
});

test("inspect distinguishes unavailable snapshot paths without exposing filenames", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-inspect-path-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, "private-file-marker.json");
  fs.writeFileSync(file, "{}");
  const cases = [
    [path.join(root, "private-missing-marker.json"), /input path was not found/],
    [path.join(file, "private-child-marker"), /a component of the input path is not a directory/]
  ];
  for (const [input, message] of cases) {
    const result = run(["inspect", input, "--json"]);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^VEYROST REVIEW: SNAPSHOT\.json: Invalid snapshot:/);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr, /private-|veyrost-inspect-path-/);
  }
});

test("a snapshot path with a symlink loop reports a bounded error before opening", async (t) => {
  const { runReview } = await import("../src/review-cli.js");
  const selected = path.resolve("private-loop-fixture", "saved.json");
  const original = fs.lstatSync;
  const lookup = t.mock.method(fs, "lstatSync", (target, ...args) => {
    if (target === selected) throw Object.assign(new Error("private OS path " + selected), {code: "ELOOP"});
    return original(target, ...args);
  });
  const open = fs.openSync;
  const opened = t.mock.method(fs, "openSync", (target, ...args) => {
    assert.notEqual(target, selected, "looped input must not be opened");
    return open(target, ...args);
  });
  try {
    for (const [args, label] of [
      [["inspect", selected, "--json"], "SNAPSHOT.json"],
      [["compare", selected, "never-read.json", "--json"], "BEFORE.json"]
    ]) {
      let stdout = "", stderr = "";
      const status = runReview(args, {
        stdout: {write: value => {stdout += value;}},
        stderr: {write: value => {stderr += value;}}
      });
      assert.equal(status, 2);
      assert.equal(stdout, "");
      assert.equal(stderr, "VEYROST REVIEW: " + label +
        ": Invalid snapshot: input path contains a symbolic-link loop; choose a path without a loop.\n");
      assert.doesNotMatch(stderr, /private-loop-fixture|never-read|private OS path/);
    }
  } finally {
    lookup.mock.restore();
    opened.mock.restore();
  }
});
