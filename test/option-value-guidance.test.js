import test from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "../src/args.js";
import { parseReviewArgs } from "../src/review-cli.js";

test("missing scanner enumerated values point to supported choices, not paths", () => {
  for (const option of ["--format", "--locale"]) {
    for (const tail of [[option], [option, "--help"], [option + "="]]) {
      assert.throws(() => parseArgs(tail), error => {
        assert.match(error.message, /requires a value.*--help/);
        assert.doesNotMatch(error.message, /dash-prefixed paths/);
        return true;
      });
    }
  }
});

test("missing comparison enum values use choice guidance instead of path syntax", () => {
  for (const option of ["--format", "--locale", "--fail-on"]) {
    for (const tail of [[option], [option, "--help"], [option + "="]]) {
      assert.throws(() => parseReviewArgs(["compare", ...tail]), error => {
        assert.match(error.message, /requires a value.*--help/);
        assert.doesNotMatch(error.message, /dash-prefixed paths/);
        return true;
      });
    }
  }
});

test("missing path values retain precise guidance and valid path syntax", () => {
  for (const option of ["--output", "-o", "--config"]) {
    assert.throws(() => parseArgs([option]), /dash-prefixed paths/);
    assert.throws(() => parseReviewArgs(["snapshot", option]), /dash-prefixed paths/);
  }
  assert.equal(parseArgs(["--output=-report.txt"]).output, "-report.txt");
  assert.equal(parseReviewArgs(["snapshot", "--output=-report.json"]).output, "-report.json");
});
