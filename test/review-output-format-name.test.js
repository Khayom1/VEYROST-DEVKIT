import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("the destination filename does not choose a scanner or comparison report format", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-format-name-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Example local project\n");
  const run = (cli, args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: root, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result;
  };
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

  const explicit = /Output filename extensions do not select a format\. Use --format \(default text\) or --json\./;
  assert.match(run(scanner, ["--help"]).stdout, explicit);
  assert.match(run(review, ["inspect", "--help"]).stdout, explicit);
  assert.match(run(review, ["compare", "--help"]).stdout, explicit);
  assert.match(run(review, ["snapshot", "--help"]).stdout, /Snapshot evidence is always JSON; no format flag is needed\. Its filename extension does not select a format\./);

  run(scanner, [project, "--output", "scanner-looking.json"]);
  assert.match(read("scanner-looking.json"), /VEYROST/);
  assert.throws(() => JSON.parse(read("scanner-looking.json")), SyntaxError);
  run(scanner, [project, "--format", "json", "--output", "scanner.data"]);
  assert.ok(JSON.parse(read("scanner.data")).summary);

  // A snapshot is always its portable JSON envelope regardless of its name.
  run(review, ["snapshot", project, "--output", "capture.data"]);
  assert.equal(JSON.parse(read("capture.data")).kind, "veyrost-review-snapshot");

  const inspect = ["inspect", "capture.data"];
  run(review, [...inspect, "--output", "inspection-looking.json"]);
  assert.throws(() => JSON.parse(read("inspection-looking.json")), SyntaxError);
  run(review, [...inspect, "--format", "json", "--output", "inspection.data"]);
  const compact=JSON.parse(read("inspection.data"));
  assert.ok(compact.coverage);
  assert.notEqual(compact.kind, "veyrost-review-snapshot");
  run(review, [...inspect, "--format", "markdown", "--output", "inspection.txt"]);
  assert.match(read("inspection.txt"), /^# /);

  const compare = ["compare", "capture.data", "capture.data"];
  const streamed = run(review, compare);
  run(review, [...compare, "--output", "comparison-looking.json"]);
  assert.equal(read("comparison-looking.json"), streamed.stdout);
  assert.throws(() => JSON.parse(read("comparison-looking.json")), SyntaxError);

  run(review, [...compare, "--format", "json", "--output", "comparison.data"]);
  const structured = JSON.parse(read("comparison.data"));
  assert.equal(structured.status, "pass");
  assert.equal(structured.exitCode, 0);
  run(review, [...compare, "--format", "html", "--output", "comparison.txt"]);
  assert.match(read("comparison.txt"), /^<!doctype html>/i);
});
