import test from "node:test";
import assert from "node:assert/strict";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";
const guidance="Recorded finding details are unavailable; recapture before relying on the findings.";
const finding={severity:"info",title:"Fixture note",message:"Ordinary note.",recommendation:"Read the guide."};
const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:0,checksPassed:0,findings:1},
  checks:[],findings:[finding],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
test("unavailable finding details advise recapture in each report locale",()=>{
  for(const findings of [undefined,null,{},[],[null],[{}],[finding,,finding]]){
    const report={...base,findings},before=JSON.stringify(report);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(report,locale),label=htmlText(locale,guidance);
      if(locale!=="en")assert.notEqual(label,guidance,locale);
      const section=html.slice(html.indexOf('<h2 id="report-findings"'));
      assert.ok(section.includes('<p class="finding-recovery">'+label+'</p>'),locale);
      assert.equal(section.includes(htmlText(locale,"No findings were observed within the inspected scope.")),false);
      if(findings?.[0]===finding)assert.match(section,/Fixture note/);
      assert.equal(JSON.stringify(report),before);
    }
  }
});
test("genuine zero or identified finding list does not produce a recovery notice",()=>{
  for(const report of [base,{...base,findings:[],summary:{...base.summary,findings:0}}]){
    for(const locale of HTML_LOCALES){
      assert.doesNotMatch(renderHtml(report,locale),/class="finding-recovery"/);
    }
  }
});
