import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:0,checksPassed:0,findings:3},
  checks:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
const first={severity:"low",title:"First fixture",message:"First message",recommendation:"First recommendation"};
const third={severity:"high",title:"Third fixture",message:"Third message",recommendation:"Third recommendation"};

test("unreadable finding slots retain original positions and do not fabricate recommendations",()=>{
  for(const malformed of [null,undefined,"private-marker",42,["private-marker"],{title:"private-marker"},{severity:7,recommendation:"private-marker"},{severity:"",title:"private-marker"}]){
    const fixture={...base,findings:[first,malformed,third]};
    const before=JSON.stringify(fixture),terminal=formatTerminal(fixture),md=renderMarkdown(fixture);
    assert.match(terminal,/Finding 1: LOW.*First fixture/);
    assert.match(terminal,/Finding 2: not available/);
    assert.match(terminal,/Finding 3: HIGH.*Third fixture/);
    assert.match(terminal,/Finding 3: Third recommendation/);
    assert.match(md,/2\. not available/);
    assert.match(md,/3\. \*\*HIGH — Third fixture/);
    assert.match(md,/\*\*Finding 3:\*\* Third recommendation/);
    assert.match(md,/Capture fresh evidence with recorded findings before using a gate/);
    assert.match(terminal,/Capture fresh evidence with recorded findings before using a gate/);
    assert.doesNotMatch(terminal+md,/private-marker|No findings were observed|Keep checks passing/);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(fixture,locale);
      const marker="<li>"+htmlText(locale,"not available")+"</li>";
      assert.ok(html.indexOf("First fixture")>=0&&html.indexOf("First fixture")<html.indexOf(marker),locale);
      assert.ok(html.indexOf("Third fixture")>html.indexOf(marker),locale);
      assert.doesNotMatch(html,/private-marker/);
    }
    assert.equal(JSON.stringify(fixture),before);
  }
});
test("sparse finding slot remains visibly unavailable",()=>{
  const fixture={...base,findings:[first,,third]};
  assert.match(renderHtml(fixture),/<li>not available<\/li>/);
  assert.match(formatTerminal(fixture),/Finding 2: not available/);
  assert.match(renderMarkdown(fixture),/2\. not available/);
});
