import test from "node:test";
import assert from "node:assert/strict";
import { renderSvg } from "../src/svg-report.js";

const report = {
  tool: "VEYROST-DEVKIT",
  summary: {score: 0, grade: "F", filesScanned: 0, checksPassed: 0, checksTotal: 1}
};

test("SVG never invents a score or grade from absent or invalid measurements", () => {
  for (const coverage of [undefined, {complete:false, issues:[]}, {complete:true, issues:[]}]) {
    for (const score of [undefined, null, "", "88", false, -1, 101, NaN, Infinity]) {
      const svg = renderSvg({...report, coverage, summary: {...report.summary, score}});
      const desc = svg.match(/<desc id="desc">([^<]+)<\/desc>/)[1];
      assert.match(desc, /score (?:is )?not available/i);
      assert.match(desc, /No verified grade was assigned/);
      assert.doesNotMatch(desc, /\d+ out of 100|grade F\b/);
      assert.match(svg, /class="score-arc" visibility="hidden"/);
      assert.match(svg, /font-size="64" font-weight="800">\?<\/text>/);
      assert.match(svg, /font-size="92" font-weight="800">\?<\/text>/);
      if (coverage?.complete === true) assert.match(svg, /SCORE UNAVAILABLE/);
      else assert.match(svg, coverage ? /INCOMPLETE SCAN/ : /UNKNOWN COVERAGE/);
    }
  }
});

test("a genuinely recorded zero remains a zero, not unavailable", () => {
  const svg = renderSvg({...report, coverage:{complete:true, issues:[]}});
  assert.match(svg, /Repository health score 0 out of 100, grade F/);
  assert.match(svg, /font-size="64" font-weight="800">0<\/text>/);
  assert.doesNotMatch(svg, /SCORE UNAVAILABLE/);
});
