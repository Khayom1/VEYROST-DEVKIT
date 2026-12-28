import test from "node:test";
import assert from "node:assert/strict";
import { getExitCode, EXIT_CODES } from "../src/exit-codes.js";
const report=(severity,score=95)=>({schemaVersion:2,coverage:{complete:true,issues:[]},findings:severity?[{severity}]:[],summary:{score}});
test("high findings fail by default",()=>{
  assert.equal(getExitCode(report("high")),EXIT_CODES.FINDINGS);
  assert.equal(getExitCode(report("low")),EXIT_CODES.OK);
});
test("configured severity thresholds and strict scores are enforced",()=>{
  assert.equal(getExitCode(report("medium"),false,"medium"),EXIT_CODES.FINDINGS);
  assert.equal(getExitCode(report(null,70),true),EXIT_CODES.FINDINGS);
  assert.equal(getExitCode(null),EXIT_CODES.INTERNAL);
});

test("incomplete and legacy reports never become a clean gate",()=>{
  const partial=report(null,100);
  partial.coverage={complete:false,issues:[{code:"MAX_FILES",path:"."}]};
  assert.equal(getExitCode(partial,false,"none"),EXIT_CODES.INCOMPLETE);
  assert.equal(getExitCode(partial,true),EXIT_CODES.INCOMPLETE);
  assert.equal(getExitCode({schemaVersion:1,findings:[],summary:{score:100}},false,"none"),EXIT_CODES.INCOMPLETE);
  const inconsistent=report(null);
  inconsistent.coverage.issues.push({code:"READ_ERROR",path:"file.js"});
  assert.equal(getExitCode(inconsistent),EXIT_CODES.INCOMPLETE);
  assert.equal(getExitCode(report("high"),false,"none"),EXIT_CODES.OK);
});

test("all documented scanner severity gates are inclusive, including strict override and score boundary",()=>{
  const blocking = {
    critical: ["critical"],
    high: ["critical", "high"],
    medium: ["critical", "high", "medium"],
    low: ["critical", "high", "medium", "low"],
    none: [],
  };
  for (const [threshold, severities] of Object.entries(blocking)) {
    for (const severity of [null, "critical", "high", "medium", "low", "info"]) {
      for (const score of [79, 80]) {
        for (const strict of [false, true]) {
          const expected = strict ? score === 79 || blocking.low.includes(severity) :
            severities.includes(severity);
          const fixture = report(severity, score);
          assert.equal(getExitCode(fixture, strict, threshold),
            expected ? EXIT_CODES.FINDINGS : EXIT_CODES.OK,
            JSON.stringify({severity, score, strict, threshold}));
          const partial = {...fixture, coverage: {complete:false, issues:[]}};
          assert.equal(getExitCode(partial, strict, threshold), EXIT_CODES.INCOMPLETE,
            "coverage takes priority even when the threshold is disabled");
        }
      }
    }
  }
});
