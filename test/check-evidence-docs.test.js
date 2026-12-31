import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { formatTerminal } from "../src/report.js";
import { renderMarkdown } from "../src/markdown-report.js";
import { renderHtml } from "../src/html-report.js";
import * as renderer from "../src/review-render.js";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";

test("scoring guide distinguishes raw points from the recorded Boolean",()=>{
  const guide=fs.readFileSync(new URL("../docs/scoring.md",import.meta.url),"utf8").replace(/\s+/g," ");
  for(const phrase of [
    'A string such as `"false"` is not a recorded Boolean',
    "explicit Boolean false remains **REVIEW**",
    "possible points from 1 through 1000",
    "A claimed pass with only 3/5 points is not a verified passing check",
    "Do not infer a check passed solely because the displayed points are equal",
    "not snapshot validation, a recomputed score, or a changed gate decision"
  ]) assert.ok(guide.includes(phrase),phrase);
});

test("current or older direct renderers match version-aware examples without modifying evidence",()=>{
  const newer=typeof renderer.recordedCheckEvidence==="function";
  const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:1,checksPassed:0,
    checksTotal:1,findings:0,severity:{critical:0,high:0}},coverage:{complete:true,issues:[],counts:{filesRead:1,filesDiscovered:1,bytesRead:10}},findings:[]};
  for(const [passed,points,possible,status,score] of [
    ["false",0,5,"not available","0/5"],
    [true,3,5,"not available","3/5"],
    [false,-1,5,"REVIEW","not available"],
    [true,5,5,"PASS","5/5"],
    [false,0,5,"REVIEW","0/5"]
  ]){
    const report={...base,checks:[{id:"readme",passed,points,possible}]};
    const original=JSON.stringify(report);
    const expected=newer?status:(passed?"PASS":"REVIEW");
    const expectedScore=newer?score:points+"/"+possible;
    assert.ok(formatTerminal(report).includes(expected+"  readme ("+expectedScore+")"));
    assert.ok(renderMarkdown(report).includes(" | "+expected+" | "+expectedScore+" |"));
    for(const locale of HTML_LOCALES){
      const label=htmlText(locale,expected==="PASS"?"Passed":expected==="REVIEW"?"Review":"not available");
      const raw=expectedScore==="not available"?htmlText(locale,expectedScore):expectedScore;
      assert.ok(renderHtml(report,locale).includes("<td>"+renderer.safeHtml(label)+"</td><td>"+renderer.safeHtml(raw)+"</td>"),locale);
    }
    assert.equal(JSON.stringify(report),original);
  }
});
