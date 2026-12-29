import test from "node:test";
import assert from "node:assert/strict";
import { runReview } from "../src/review-cli.js";

function review(args) {
  let stdout = "", stderr = "";
  const status = runReview(args, {
    stdout: {write: value => {stdout += value;}},
    stderr: {write: value => {stderr += value;}},
  });
  return {status, stdout, stderr};
}

test("comparison explains incompatible locale and format even when inputs are missing", () => {
  for (const flags of [
    ["--locale", "tg", "--format", "json"],
    ["--format=markdown", "--locale=tg"],
    ["--locale", "tg", "--json"],
  ]) {
    for (const paths of [[], ["private-before.json"], ["private-before.json", "private-after.json"]]) {
      const result = review(["compare", ...flags, ...paths]);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /--locale requires --format html/);
      assert.doesNotMatch(result.stderr, /private-before|private-after/);
    }
  }
});

test("valid HTML locale still requires snapshot inputs, and help needs no files", () => {
  const missing = review(["compare", "--locale", "tg", "--format", "html"]);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /compare requires BEFORE.json and AFTER.json/);
  const help = review(["compare", "--locale", "tg", "--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /VEYROST REVIEW COMPARE/);
  assert.equal(help.stderr, "");
});
