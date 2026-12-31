import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import * as rendering from "../src/review-render.js";

const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("guide explains unavailable individual check slots without inferring new evidence",()=>{
  const section=(doc.split("In versions with individual check-slot handling")[1]??"").split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of ["null, primitive, array or missing entry","unavailable row","label, result and points",
    "recorded order","neither a passed nor a failed check","aggregate counts or original JSON",
    "Earlier renderers may fail","recapture trustworthy evidence"])
    assert.ok(section.includes(phrase),phrase);
});
test("version-aware available neighbors survive a malformed slot without repairing counts",()=>{
  const modern=typeof rendering.isRecordedCheckSlot==="function";
  if(process.env.VEYROST_CHECK_SLOT_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_CHECK_SLOT_EXPECT==="1");
  const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",findings:0,checksPassed:1,checksTotal:3},
    findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
  const good={id:"readme",passed:true,points:1,possible:1};
  const review={id:"license",passed:false,points:0,possible:1};
  const examples=[null,"private-marker",["private-marker"],undefined];
  for(const slot of examples){
    const report={...base,checks:[good,slot,review]};
    const original=JSON.stringify(report);
    for(const [render,marker] of [[formatTerminal,"not available  not available (not available)"],
      [renderMarkdown,"| not available | not available | not available |"],
      [renderHtml,'<tr><th scope="row">not available</th><td>not available</td><td>not available</td></tr>']]){
      if(modern){
        const output=render(report);
        assert.ok(output.includes(marker));
        assert.doesNotMatch(output,/private-marker/);
        const first=output.toLowerCase().indexOf("readme");
        assert.ok(first>=0 && first<output.indexOf(marker), "first check retained");
        assert.ok(output.toLowerCase().lastIndexOf("license")>output.indexOf(marker), "last check retained");
      }else{
        // The guide explicitly allows older renderers to fail or omit absent detail.
        let output;
        try{ output=render(report); }catch(error){ assert.ok(error instanceof TypeError); }
        if(output!==undefined) assert.ok(!output.includes(marker));
      }
      assert.equal(JSON.stringify(report),original);
    }
  }
});
