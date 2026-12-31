import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import * as rendering from "../src/review-render.js";

const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("guide specifies unavailable finding slots and original recommendation numbering",()=>{
  const section=(doc.split("In revisions with individual finding-slot handling")[1]??"").split("Similarly, the detailed")[0].replace(/\s+/g," ");
  for(const phrase of ["null, primitive, array, missing entry, or record without a readable severity",
    "unavailable list entry","original finding numbers","not a clean finding or a new severity classification",
    "original summary and JSON remain unchanged","Older renderers may fail","recapture with the same intended project"])
    assert.ok(section.includes(phrase),phrase);
});
test("version-aware mixed finding details do not renumber later recommendations",()=>{
  const modern=typeof rendering.isRecordedFindingSlot==="function";
  if(process.env.VEYROST_FINDING_SLOT_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_FINDING_SLOT_EXPECT==="1");
  const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",findings:3,checksPassed:0,checksTotal:0},
    checks:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
  const first={severity:"low",title:"First fixture",message:"First message",recommendation:"First step"};
  const third={severity:"high",title:"Third fixture",message:"Third message",recommendation:"Third step"};
  for(const slot of [null,undefined,["private-marker"],{title:"private-marker"}]){
    const report={...base,findings:[first,slot,third]};
    const original=JSON.stringify(report);
    for(const [render,marker,next] of [[formatTerminal,"Finding 2: not available","Finding 3: Third step"],
      [renderMarkdown,"2. not available","**Finding 3:** Third step"],
      [renderHtml,"<li>not available</li>","Third step"]]){
      if(modern){
        const output=render(report);
        assert.ok(output.indexOf("First fixture")>=0 && output.indexOf("First fixture")<output.indexOf(marker));
        assert.ok(output.indexOf("Third fixture")>output.indexOf(marker));
        assert.ok(output.includes(next));
        assert.doesNotMatch(output,/private-marker/);
      }else{
        let output;
        try { output=render(report); } catch(error){ assert.ok(error instanceof TypeError); }
        if(output!==undefined) assert.ok(!output.includes(marker));
      }
      assert.equal(JSON.stringify(report),original);
    }
  }
});
