import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const good={id:"readme",passed:true,points:1,possible:1};
const review={id:"license",passed:false,points:0,possible:1};
const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:3,checksPassed:1,findings:0},
  findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};

test("malformed individual check slots remain explicitly unavailable in all human renderers",()=>{
  for(const malformed of [null,undefined,"private-marker",42,false,["private-marker"]]){
    const fixture={...base,checks:[good,malformed,review]};
    const before=JSON.stringify(fixture);
    const terminal=formatTerminal(fixture),md=renderMarkdown(fixture);
    assert.match(terminal,/PASS  readme \(1\/1\)/);
    assert.match(terminal,/not available  not available \(not available\)/);
    assert.match(terminal,/REVIEW  license \(0\/1\)/);
    assert.match(md,/\| not available \| not available \| not available \|/);
    assert.ok(md.includes("Checks passed | 1/3 |"));
    assert.doesNotMatch(terminal+md,/private-marker/);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(fixture,locale),na=htmlText(locale,"not available");
      assert.ok(html.includes("<tr><th scope=\"row\">"+na+"</th><td>"+na+"</td><td>"+na+"</td></tr>"),locale);
      assert.doesNotMatch(html,/private-marker/);
    }
    assert.equal(JSON.stringify(fixture),before);
  }
});

test("sparse slot is not silently omitted from the HTML table",()=>{
  const fixture={...base,checks:[good,,review]};
  const html=renderHtml(fixture);
  assert.match(html,/<tr><th scope="row">not available<\/th><td>not available<\/td><td>not available<\/td><\/tr>/);
  assert.match(formatTerminal(fixture),/not available  not available/);
});
