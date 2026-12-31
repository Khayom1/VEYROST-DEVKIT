import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";

const guidance="Recorded check details are unavailable; recapture before relying on the checks.";
const good={id:"readme",passed:true,points:1,possible:1};
const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",checksTotal:1,checksPassed:1,findings:0},
  checks:[good],findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};

test("missing or unidentified check details require recovery, not clean-report advice",()=>{
  for(const checks of [undefined,null,{},[],[null],[{passed:true,points:1,possible:1}],[good,,good]]){
    const report={...base,checks},original=JSON.stringify(report);
    const terminal=formatTerminal(report),md=renderMarkdown(report);
    for(const text of [terminal,md])assert.ok(text.includes(guidance),text);
    assert.doesNotMatch(md,/Keep checks passing/);
    assert.match(md,/Checks passed \| 1\/1 \|/);
    assert.equal(JSON.stringify(report),original);
    const withFinding={...report,findings:[{severity:"info",title:"Fixture",message:"Note",recommendation:"Read the guide."}]};
    const advised=renderMarkdown(withFinding);
    assert.ok(advised.indexOf(guidance)<advised.indexOf("**Finding 1:** Read the guide."));
    assert.match(advised,/\*\*Finding 1:\*\* Read the guide\./);
  }
});

test("genuine zero and well-identified check lists retain existing clean-report guidance",()=>{
  for(const report of [base,{...base,checks:[],summary:{...base.summary,checksTotal:0,checksPassed:0}}]){
    assert.doesNotMatch(formatTerminal(report)+renderMarkdown(report),/Recorded check details are unavailable/);
    assert.match(renderMarkdown(report),/Keep checks passing/);
  }
});
