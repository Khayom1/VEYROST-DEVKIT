import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:3,checksPassed:1,findings:0},
  findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};

test("an unidentified check record cannot present a verified check outcome",()=>{
  for(const id of [undefined,null,42,false,[],{}, "", "   "]) {
    for(const passed of [true,false]) {
      const fixture={...base,checks:[
        {id:"readme",passed:true,points:1,possible:1},
        {id,name:"anonymous-marker",passed,points:1,possible:1},
        {id:"future-check",passed:false,points:0,possible:1}
      ]};
      const original=JSON.stringify(fixture);
      const terminal=formatTerminal(fixture),md=renderMarkdown(fixture);
      assert.match(terminal,/PASS  readme \(1\/1\)/);
      assert.match(terminal,/not available  not available \(not available\)/);
      assert.match(terminal,/REVIEW  future-check \(0\/1\)/);
      assert.match(md,/\| not available \| not available \| not available \|/);
      assert.ok(md.includes("Checks passed | 1/3 |"));
      assert.doesNotMatch(terminal+md,/anonymous-marker|\[object Object\]/);
      for(const locale of HTML_LOCALES) {
        const html=renderHtml(fixture,locale),na=htmlText(locale,"not available");
        assert.ok(html.includes('<tr><th scope="row">'+na+"</th><td>"+na+"</td><td>"+na+"</td></tr>"),locale);
        assert.ok(html.includes("future-check"),locale);
        assert.doesNotMatch(html,/anonymous-marker|\[object Object\]/);
      }
      assert.equal(JSON.stringify(fixture),original);
    }
  }
});
