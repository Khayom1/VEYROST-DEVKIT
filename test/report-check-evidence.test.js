import assert from "node:assert/strict";
import test from "node:test";
import { formatTerminal } from "../src/report.js";
import { renderMarkdown } from "../src/markdown-report.js";
import { renderHtml } from "../src/html-report.js";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";
import { safeHtml } from "../src/review-render.js";

const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:1,checksPassed:0,
  checksTotal:1,findings:0},coverage:{complete:true,issues:[]},findings:[]};

test("check rows do not turn malformed booleans or point evidence into a verified result",()=>{
  for (const [passed,points,possible,expected,score] of [
    [true,5,5,"PASS","5/5"], [false,0,5,"REVIEW","0/5"],
    [false,5,5,"REVIEW","5/5"], ["false",0,5,"not available","0/5"],
    [undefined,5,5,"not available","5/5"], [1,5,5,"not available","5/5"],
    [true,3,5,"not available","3/5"], [true,undefined,5,"not available","not available"],
    [false,"private-marker\x1b[2J",5,"REVIEW","not available"],
    [false,-1,5,"REVIEW","not available"], [false,6,5,"REVIEW","not available"],
    [false,0,0,"REVIEW","not available"], [false,0,1001,"REVIEW","not available"],
    [false,0.5,5,"REVIEW","not available"], [null,NaN,null,"not available","not available"],
  ]) {
    const fixture={...base,checks:[{id:"readme",passed,points,possible}]};
    const original=JSON.stringify(fixture);
    const term=formatTerminal(fixture),md=renderMarkdown(fixture);
    assert.ok(term.includes(expected+"  readme ("+score+")"),term);
    assert.ok(md.includes(" | "+expected+" | "+score+" |"),md);
    assert.doesNotMatch(term+md,/private-marker|\x1b|undefined|NaN/);
    for (const locale of HTML_LOCALES) {
      const html=renderHtml(fixture,locale);
      const status=expected==="PASS"?"Passed":expected==="REVIEW"?"Review":"not available";
      const scoreLabel=score==="not available"?htmlText(locale,score):score;
      assert.ok(html.includes("<td>"+safeHtml(htmlText(locale,status))+"</td><td>"+safeHtml(scoreLabel)+"</td>"),locale+" "+expected+" "+score);
      assert.doesNotMatch(html,/private-marker|\x1b|undefined|NaN/);
    }
    assert.equal(JSON.stringify(fixture),original);
  }
});
