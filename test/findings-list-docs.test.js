import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import * as rendering from "../src/review-render.js";

const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("guide distinguishes unavailable detail from empty recorded findings",()=>{
  const section=(doc.split("The detailed findings list is a separate record from the summary.")[1]??"").split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of ["missing or not an array","empty while `summary.findings` records a positive count",
    "Findings list: not available","Findings: not available","Older renderers may show an empty state or fail to render missing detail",
    "summary and original JSON are preserved","does not recover missing rows or recalculate the score or gate",
    "not independent proof of complete coverage","capture fresh evidence using the same intended project and policy"])
    assert.ok(section.includes(phrase),phrase);
});
test("version-aware detail display examples preserve original evidence",()=>{
  const modern=typeof rendering.findingListUnavailable==="function";
  if(process.env.VEYROST_FINDING_LIST_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_FINDING_LIST_EXPECT==="1");
  const base={tool:"VEYROST-DEVKIT",checks:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
  for(const [findings,count,unavailable] of [[[],0,false],[[],undefined,false],[[],3,true],[undefined,0,true],[null,0,true],["private-fixture-marker",0,true]]){
    const report={...base,summary:{score:80,grade:"B",findings:count},findings};
    const before=JSON.stringify(report);
    for(const [render,label] of [[formatTerminal,"Findings list: not available"],[renderMarkdown,"Findings list: not available"],[renderHtml,"Findings: not available"]]){
      if(modern){
        const output=render(report);
        assert.ok(output.includes(unavailable?label:"No findings were observed within the inspected scope."));
        if(unavailable)assert.doesNotMatch(output,/No findings were observed|private-fixture-marker/);
      }else{
        // The earlier renderer is not required to safely present missing detail.
        // The contradictory *array* case demonstrates the misleading old empty state.
        if(Array.isArray(findings))assert.match(render(report),/No findings were observed within the inspected scope/);
      }
      assert.equal(JSON.stringify(report),before);
    }
  }
});
