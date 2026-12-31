import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:0,checksPassed:0,findings:0},
  checks:[],findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};

test("missing or contradictory empty check details remain unavailable without changing counts",()=>{
  for(const [checks,total] of [[undefined,0],[null,0],["private-marker",0],[{},0],[[],2]]){
    const fixture={...base,checks,summary:{...base.summary,checksTotal:total}};
    const original=JSON.stringify(fixture),text=formatTerminal(fixture),md=renderMarkdown(fixture);
    assert.match(text,/Checks list: not available/);assert.match(md,/Checks list: not available/);
    assert.ok(md.includes("Checks passed | 0/"+total+" |"));
    for(const locale of HTML_LOCALES){
      const html=renderHtml(fixture,locale);
      assert.ok(html.includes('<p>'+htmlText(locale,"Checks")+': '+htmlText(locale,"not available")+'</p>'),locale);
      assert.doesNotMatch(html,/private-marker/);
    }
    assert.equal(JSON.stringify(fixture),original);
  }
});

test("recorded zero and actual check detail retain ordinary presentation",()=>{
  for(const [checks,total] of [[[],0],[[{id:"readme",passed:true,points:1,possible:1}],1]]){
    const fixture={...base,checks,summary:{...base.summary,checksTotal:total}};
    assert.doesNotMatch(formatTerminal(fixture)+renderMarkdown(fixture),/Checks list: not available/);
    assert.doesNotMatch(renderHtml(fixture),/<p>Checks: not available<\/p>/);
    if(total)assert.match(formatTerminal(fixture),/PASS  readme/);
  }
});
