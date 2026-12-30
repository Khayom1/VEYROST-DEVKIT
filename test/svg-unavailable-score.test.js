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
      assert.match(svg, /<text x="270" y="370"[^>]*>NOT AVAILABLE<\/text>/);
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
  assert.match(svg, /<text x="270" y="370"[^>]*>OUT OF 100<\/text>/);
});

test("SVG visible score caption distinguishes withheld provisional evidence from a verified or absent score", () => {
  for (const coverage of [undefined, {complete:false, issues:[{code:"LIMIT"}]}]) {
    const svg = renderSvg({...report, coverage, summary:{...report.summary, score:88}});
    assert.match(svg, /<text x="270" y="370"[^>]*>NOT VERIFIED<\/text>/);
    assert.match(svg, /Provisional observed score 88 out of 100/);
    assert.match(svg, /font-size="64" font-weight="800">\?<\/text>/);
    assert.doesNotMatch(svg, /<text x="270" y="370"[^>]*>OUT OF 100<\/text>/);
  }
});

test("standalone scorecard has a low-ink, stationary print presentation without losing evidence", () => {
  for (const [coverage, score] of [
    [{complete:true, issues:[]},88],
    [{complete:true, issues:[]},0],
    [{complete:false, issues:[{code:"LIMIT"}]},88],
    [undefined, undefined]
  ]) {
    const svg = renderSvg({...report, coverage, summary:{...report.summary,score}});
    const style = svg.match(/<style>([^<]+)<\/style>/)[1];
    const print = style.slice(style.indexOf("@media print{"));
    assert.match(print, /^@media print\{\.score-background\{fill:none\}/);
    assert.match(print, /text\{fill:#171717\}/);
    assert.match(print, /\.score-frame,\.score-arc,\.score-track\{stroke:#171717\}/);
    assert.match(print, /\.score-track\{stroke-width:4\}/);
    assert.match(print, /\.score-decoration\{display:none\}/);
    assert.match(print, /\.score-arc,\.pulse\{animation:none\}/);
    assert.doesNotMatch(print, /visibility:visible|display:none[^}]*\}text/);
    assert.match(svg, /<text class="score-provenance"/);
    assert.match(svg, /<desc id="desc">/);
    assert.equal(svg.includes('class="score-arc" visibility="hidden"'), score !== 88 || coverage?.complete !== true);
  }
});
