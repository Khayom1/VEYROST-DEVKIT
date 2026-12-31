import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {renderSvg} from "../src/svg-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";
import {htmlUi} from "../src/review-render.js";

const report={tool:"VEYROST-DEVKIT",summary:{score:88,grade:"B"},checks:[],findings:[],
  coverage:{complete:true,issues:[]}};

test("human report summaries distinguish unavailable counts from recorded zero",()=>{
  for(const value of [undefined,null,"123","private-marker",-1,NaN,1.5]){
    const fixture={...report,summary:{...report.summary,filesScanned:value,checksPassed:value,
      checksTotal:value,findings:value,severity:{critical:value,high:0}}};
    const text=formatTerminal(fixture),md=renderMarkdown(fixture),svg=renderSvg(fixture);
    assert.match(text,/Files enumerated: not available/);
    assert.match(text,/Findings: not available \(not available high\/critical\)/);
    assert.match(md,/Files enumerated \| not available/);
    assert.match(md,/Checks passed \| not available\/not available/);
    assert.match(md,/Findings \| not available/);
    assert.match(svg,/not available FILES ENUMERATED · not available\/not available CHECKS PASSED/);
    assert.doesNotMatch(text+md+svg,/private-marker|NaN|undefined/);
    for(const lang of HTML_LOCALES){
      const html=renderHtml(fixture,lang);
      const unavailable=htmlText(lang,"not available");
      const expected=htmlUi(lang,"{files} files enumerated · {passed}/{total} checks passed · {findings} findings",
        {files:unavailable,passed:unavailable,total:unavailable,findings:unavailable});
      assert.ok(html.includes(expected),lang);
      assert.doesNotMatch(html,/private-marker|NaN|undefined/);
    }
  }
  const fixture={...report,summary:{...report.summary,filesScanned:0,checksPassed:0,
    checksTotal:0,findings:0,severity:{critical:0,high:0}}};
  assert.match(formatTerminal(fixture),/Findings: 0 \(0 high\/critical\)/);
  assert.match(renderMarkdown(fixture),/Files enumerated \| 0/);
  assert.match(renderSvg(fixture),/0 FILES ENUMERATED · 0\/0 CHECKS PASSED/);
});

test("SVG description exposes the same recorded counts as the visible footer",()=>{
  for(const counts of [
    {filesScanned:0,checksPassed:0,checksTotal:0},
    {filesScanned:1234,checksPassed:7,checksTotal:9},
    {filesScanned:undefined,checksPassed:"private-marker",checksTotal:-1}
  ]){
    const fixture={...report,summary:{...report.summary,...counts}};
    const svg=renderSvg(fixture);
    const desc=svg.match(/<desc id="desc">([^<]+)<\/desc>/)[1];
    const expected=counts.filesScanned===0 ?
      "Files enumerated: 0. Files read: not available. Checks passed: 0 of 0. Generated locally." :
      counts.filesScanned===1234 ?
        "Files enumerated: 1,234. Files read: not available. Checks passed: 7 of 9. Generated locally." :
        "Files enumerated: not available. Files read: not available. Checks passed: not available of not available. Generated locally.";
    assert.ok(desc.includes(expected),desc);
    assert.doesNotMatch(desc,/private-marker|undefined|NaN/);
  }
});

test("impossible passed-check count is unavailable in card, accessible description and summary",()=>{
  for(const [passed,total,expected,denominator] of [
    [7,2,"not available","2"],[1,0,"not available","0"],
    [2,2,"2","2"],[0,2,"0","2"],[1,undefined,"1","not available"],
  ]){
    const fixture={...report,summary:{...report.summary,filesScanned:3,checksPassed:passed,checksTotal:total,findings:0}};
    const original=JSON.stringify(fixture);
    assert.ok(renderMarkdown(fixture).includes("Checks passed | "+expected+"/"+denominator+" |"));
    const svg=renderSvg(fixture);
    assert.ok(svg.includes(expected+"/"+denominator+" CHECKS PASSED"));
    assert.ok(svg.includes("Checks passed: "+expected+" of "+denominator+"."));
    for(const lang of HTML_LOCALES){
      const label=value=>value==="not available"?htmlText(lang,value):value;
      assert.ok(renderHtml(fixture,lang).includes(htmlUi(lang,"{files} files enumerated · {passed}/{total} checks passed · {findings} findings",{
        files:"3",passed:label(expected),total:label(denominator),findings:"0"
      })),lang);
    }
    assert.equal(JSON.stringify(fixture),original);
  }
});

test("impossible severity totals are neutral while recorded findings and JSON remain unchanged",()=>{
  const findings=[{severity:"high",title:"Fixture finding",message:"Ordinary evidence."}];
  for(const [total,severity,impossible] of [
    [1,{critical:1,high:1},true],[2,{critical:0,high:1,medium:2},true],
    [0,{critical:0,high:1},true],[2,{critical:0,high:1,medium:1},false],
    [undefined,{critical:0,high:1},false]
  ]){
    const fixture={...report,findings,summary:{...report.summary,findings:total,severity}};
    const before=JSON.stringify(fixture),text=formatTerminal(fixture),md=renderMarkdown(fixture);
    assert.ok(text.includes(impossible?"(not available high/critical)":"(1 high/critical)"));
    assert.ok(md.includes(impossible?"**Observed findings by severity:** not available":"**Observed findings by severity:** High: 1"));
    assert.ok(md.includes("Fixture finding"));
    for(const lang of HTML_LOCALES){
      const html=renderHtml(fixture,lang),unavailable=htmlText(lang,"not available"),label=htmlText(lang,"Observed findings by severity:");
      if(impossible)assert.ok(html.includes("<strong>"+label+"</strong> "+unavailable+"</p>"),lang);
      else assert.ok(html.includes(htmlText(lang,"High")+": 1"),lang);
      assert.ok(html.includes("Fixture finding"),lang);
    }
    assert.equal(JSON.stringify(fixture),before);
  }
});
