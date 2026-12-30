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

test("inspection explains incompatible locale/JSON before missing or unreadable inputs", () => {
  for (const flags of [
    ["--locale", "tg", "--format", "json"],
    ["--format=json", "--locale=tg"],
    ["--locale", "tg", "--json"],
    ["--json", "--locale=ja"],
  ]) {
    for (const paths of [[], [""], ["private-snapshot.json"], ["private-snapshot.json", "extra.json"]]) {
      const result = review(["inspect", ...flags, ...paths]);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /--locale is available for inspect text or Markdown only/);
      assert.doesNotMatch(result.stderr, /private-snapshot|extra\.json/);
    }
  }
});

test("valid inspect aliases retain the missing-input and standalone help contracts", () => {
  for (const format of ["text", "terminal", "markdown", "md"]) {
    const missing = review(["inspect", "--locale", "tg", "--format", format]);
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /requires exactly one SNAPSHOT\.json/);
    assert.equal(missing.stdout, "");
  }
  const help = review(["inspect", "--locale", "tg", "--format", "json", "--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /VEYROST REVIEW INSPECT/);
  assert.equal(help.stderr, "");
});

test("quiet-save misuse receives a destination or format diagnostic before missing inputs", () => {
  for (const [command, flags, inputSets] of [
    ["inspect", ["--quiet-save"], [[], [""], ["private-snapshot.json"]]],
    ["inspect", ["--quiet-save", "--json", "--output", "private-result.json"], [[], ["private-snapshot.json"]]],
    ["compare", ["--quiet-save", "--format", "summary"], [[], ["private-before.json"], ["private-before.json", "private-after.json"]]],
    ["compare", ["--quiet-save", "--format", "html", "--output", "private-result.json"], [[], ["private-before.json"], ["private-before.json", "private-after.json"]]],
  ]) {
    for (const paths of inputSets) {
      const result = review([command, ...flags, ...paths]);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /--quiet-save requires --output FILE/);
      assert.doesNotMatch(result.stderr, /private-/);
    }
  }
});

test("valid quiet-save presentation still requests input, and help stays independent", () => {
  for (const [command, format, diagnostic] of [
    ["inspect", "md", /requires exactly one SNAPSHOT\.json/],
    ["compare", "summary-md", /requires BEFORE\.json and AFTER\.json/],
  ]) {
    const result = review([command, "--quiet-save", "--format", format, "--output", "unused.md"]);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, diagnostic);
    const help = review([command, "--quiet-save", "--help"]);
    assert.equal(help.status, 0);
    assert.equal(help.stderr, "");
  }
});
