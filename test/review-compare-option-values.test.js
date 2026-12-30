import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runReview } from "../src/review-cli.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function review(args) {
  let stdout = "", stderr = "";
  const status = runReview(args, {
    stdout: {write: (value) => {stdout += value;}},
    stderr: {write: (value) => {stderr += value;}},
  });
  return {status, stdout, stderr};
}

test("explicit unsupported comparison values fail before missing inputs or help", () => {
  const cases = [
    [["--format", "private-example"], /Comparison format must be/],
    [["--format=private-example"], /Comparison format must be/],
    [["--format=svg"], /whole-project scanner formats/],
    [["--format=badge"], /whole-project scanner formats/],
    [["--fail-on", "private-example"], /fail-on must be/],
    [["--fail-on=private-example"], /fail-on must be/],
  ];
  for (const [options, message] of cases) {
    for (const suffix of [[], ["--help"], ["missing-before.json", "missing-after.json"]]) {
      const result = review(["compare", ...options, ...suffix]);
      assert.equal(result.status, 2, result.stdout + result.stderr);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, message);
      assert.doesNotMatch(result.stderr, /private-example|missing-before\.json/);
    }
  }
});

test("comparison help accepts valid format and threshold without snapshot paths", () => {
  for (const format of ["terminal", "md", "json", "summary-json", "html"]) {
    const result = review(["compare", "--format", format, "--fail-on", "info", "--help"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /VEYROST REVIEW COMPARE/);
  }
});


test("real CLI rejects invalid threshold before reading input files", () => {
  const result = spawnSync(process.execPath, [cli, "compare", "--fail-on=private-example"],
    { encoding: "utf8", timeout: 30000 });
  assert.ifError(result.error);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /fail-on must be/);
  assert.doesNotMatch(result.stderr, /private-example/);
});

test("invalid format explains the accepted short aliases in the actual CLI", () => {
  const result = spawnSync(process.execPath, [cli, "compare", "--format=private-example"],
    { encoding: "utf8", timeout: 30000 });
  assert.ifError(result.error);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Aliases: terminal for text; md for markdown\./);
  assert.doesNotMatch(result.stderr, /private-example/);
});
