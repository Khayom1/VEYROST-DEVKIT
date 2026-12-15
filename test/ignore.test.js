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

test("wildcards preserve component boundaries, double-star paths and literal punctuation",()=>{
  const rules=parseIgnorePatterns("src/*.js\nassets/**/file?.json\nfile[1].txt");
  assert.equal(isIgnored("src/main.js",rules),true);
  assert.equal(isIgnored("src/deep/main.js",rules),false);
  assert.equal(isIgnored("assets/a/b/file1.json",rules),true);
  assert.equal(isIgnored("assets/file1.json",rules),false);
  assert.equal(isIgnored("file[1].txt",rules),true);
  assert.equal(isIgnored("file1.txt",rules),false);
  assert.equal(isIgnored("other/src/main.js",rules),false);
});
test("adversarial wildcard patterns finish without native regexp backtracking",()=>{
  const rules=parseIgnorePatterns("*a".repeat(100)+"X");
  const budget={steps:0};
  assert.equal(isIgnored("a".repeat(200),rules,budget),false);
  assert.ok(budget.steps>0&&budget.steps<10000000);
});
test("shared and standalone ignore helpers enforce bounded policy and matching work",()=>{
  const rules=parseIgnorePatterns("*.log");
  assert.throws(()=>isIgnored("file.log",rules,{steps:10000000}),(error)=>error.code==="MAX_IGNORE_STEPS");
  assert.throws(()=>parseIgnorePatterns("a\n".repeat(1001)),(error)=>error.code==="INVALID_IGNORE_FILE");
  assert.throws(()=>parseIgnorePatterns("a".repeat(1025)),(error)=>error.code==="INVALID_IGNORE_FILE");
  assert.throws(()=>isIgnored("a".repeat(4097),rules),(error)=>error.code==="INVALID_IGNORE_FILE");
});
