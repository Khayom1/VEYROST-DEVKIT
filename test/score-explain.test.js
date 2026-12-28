import test from "node:test";
import assert from "node:assert/strict";
import { getScoreGrade, explainScore } from "../src/score-explain.js";
test("maps score bands to stable grades",()=>{
  assert.equal(getScoreGrade(100).grade,"A");
  assert.equal(getScoreGrade(85).grade,"B");
  assert.equal(getScoreGrade(75).grade,"C");
  assert.equal(getScoreGrade(65).grade,"D");
  assert.equal(getScoreGrade(20).grade,"F");
});
test("clamps out-of-range scores",()=>{
  assert.equal(explainScore(120).score,100);
  assert.equal(explainScore(-10).score,0);
  assert.ok(explainScore(50).explanation.length>10);
});

test("documented grade boundaries are inclusive on the intended side",()=>{
  const bands = [[0, "F"], [59, "F"], [60, "D"], [69, "D"], [70, "C"],
    [79, "C"], [80, "B"], [89, "B"], [90, "A"], [100, "A"]];
  for (const [score, grade] of bands) {
    assert.equal(getScoreGrade(score).grade, grade, "grade boundary at " + score);
    assert.equal(explainScore(score).grade, grade, "explained grade boundary at " + score);
  }
});
