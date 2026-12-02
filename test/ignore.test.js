import test from "node:test";
import assert from "node:assert/strict";
import { parseIgnorePatterns, isIgnored } from "../src/ignore.js";
test("matches common file and directory ignore patterns",()=>{
  const rules=parseIgnorePatterns("*.log\ncoverage/\n.env");
  assert.equal(isIgnored("debug.log",rules),true);
  assert.equal(isIgnored("reports/debug.log",rules),true);
  assert.equal(isIgnored("coverage",rules),true);
  assert.equal(isIgnored("coverage/lcov.info",rules),true);
  assert.equal(isIgnored("src/coverage",rules),true);
  assert.equal(isIgnored("src/coverage/lcov.info",rules),true);
  assert.equal(isIgnored("coverage-old/lcov.info",rules),false);
  assert.equal(isIgnored(".env",rules),true);
  assert.equal(isIgnored("src/index.js",rules),false);
});
test("trailing-slash patterns with a path only match that directory subtree",()=>{
  const rules=parseIgnorePatterns("build/output/");
  assert.equal(isIgnored("build/output",rules),true);
  assert.equal(isIgnored("build/output/report.json",rules),true);
  assert.equal(isIgnored("build/output-old/report.json",rules),false);
  assert.equal(isIgnored("other/build/output/report.json",rules),false);
});
test("later negation patterns restore an explicitly included file",()=>{
  const rules=parseIgnorePatterns("*.log\n!important.log");
  assert.equal(isIgnored("debug.log",rules),true);
  assert.equal(isIgnored("important.log",rules),false);
});
test("empty and comment-only lines are ignored",()=>{
  assert.equal(parseIgnorePatterns("# comment\n\n").length,0);
});
