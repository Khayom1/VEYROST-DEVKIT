import assert from "node:assert/strict";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {renderSvg} from "../src/svg-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";
import {htmlUi} from "../src/review-render.js";

const base={tool:"VEYROST-DEVKIT",summary:{
  score:88,grade:"B",filesScanned:9876,checksPassed:1,checksTotal:2,findings:0,
  severity:{critical:0,high:0}},checks:[],findings:[]};

test("all human reports use one enumerated count when the coverage record exists",()=>{
  for(const [counts,expected] of [
    [{filesDiscovered:12,filesRead:3,bytesRead:27},"12"],
    [{filesDiscovered:0,filesRead:0,bytesRead:0},"0"],
    [{filesRead:3,bytesRead:27},"not available"],
    [{filesDiscovered:"invalid",filesRead:3,bytesRead:27},"not available"]
  ]){
    const report={...base,coverage:{complete:false,issues:[],counts}};
    const original=JSON.stringify(report);
    const text=formatTerminal(report),md=renderMarkdown(report),svg=renderSvg(report);
    assert.ok(text.includes("Files enumerated: "+expected));
    assert.ok(md.includes("| Files enumerated | "+expected+" |"));
    assert.ok(svg.includes("Files enumerated: "+expected+"."));
    assert.doesNotMatch(text+md+svg,/9,876|invalid/);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(report,locale);
      const label=expected==="not available"?htmlText(locale,expected):expected;
      assert.ok(html.includes(htmlUi(locale,"{files} files enumerated · {passed}/{total} checks passed · {findings} findings",
        {files:label,passed:"1",total:"2",findings:"0"})),locale);
      assert.doesNotMatch(html,/9,876|>invalid</);
    }
    assert.equal(JSON.stringify(report),original);
  }
});

test("legacy summary-only output retains a recorded enumerated count without inventing file reads",()=>{
  const report={...base,coverage:{complete:true,issues:[]}};
  assert.match(formatTerminal(report),/Files enumerated: 9,876/);
  assert.match(renderMarkdown(report),/Files enumerated \| 9,876/);
  assert.match(renderHtml(report),/9,876 files enumerated/);
  assert.match(renderSvg(report),/9,876 FILES ENUMERATED/);
  assert.match(renderSvg(report),/Files read: not available/);
});
