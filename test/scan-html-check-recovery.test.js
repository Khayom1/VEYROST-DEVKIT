import test from "node:test";
import assert from "node:assert/strict";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const guidance="Recorded check details are unavailable; recapture before relying on the checks.";
const good={id:"readme",passed:true,points:1,possible:1};
const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:1,checksPassed:1,findings:0},
  checks:[good],findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
test("check recovery is localized inside the checks section without altering aggregate evidence",()=>{
  for(const checks of [undefined,null,{},[],[null],[{passed:true,points:1,possible:1}],[good,,good]]){
    const report={...base,checks},before=JSON.stringify(report);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(report,locale),label=htmlText(locale,guidance);
      if(locale!=="en")assert.notEqual(label,guidance,locale);
      const section=html.slice(html.indexOf('<h2 id="report-checks"'),html.indexOf('<h2 id="report-findings"'));
      assert.ok(section.includes('<p class="check-recovery">'+label+'</p>'),locale);
      assert.ok(html.includes("1/1"),locale);
      assert.equal(JSON.stringify(report),before);
    }
  }
});
test("genuine zero and identified check lists do not require recapture",()=>{
  for(const report of [base,{...base,checks:[],summary:{...base.summary,checksTotal:0,checksPassed:0}}]){
    for(const locale of HTML_LOCALES)assert.doesNotMatch(renderHtml(report,locale),/class="check-recovery"/);
  }
});
