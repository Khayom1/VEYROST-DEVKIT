import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import * as rendering from "../src/review-render.js";

const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("guide distinguishes aggregate counters from unavailable check detail",()=>{
  const section=(doc.split("Similarly, the detailed `checks` list is not the aggregate")[1]??"").split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of ["missing or non-array check list","empty list with a positive recorded total",
    "Checks list: not available","Checks: not available","Older renderers may leave an empty check table or fail to render",
    "recorded summary remains unchanged","does not convert past checks into passes or failures",
    "Do not reconstruct missing rows","recapture using the same intended project and policy"])
    assert.ok(section.includes(phrase),phrase);
});

test("version-aware detailed checks preserve original counters and raw evidence",()=>{
  const modern=typeof rendering.checkListUnavailable==="function";
  if(process.env.VEYROST_CHECK_LIST_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_CHECK_LIST_EXPECT==="1");
  const base={tool:"VEYROST-DEVKIT",findings:[],coverage:{complete:true,issues:[],counts:{filesRead:0,filesDiscovered:0,bytesRead:0}}};
  for(const [checks,total,unavailable] of [[[],0,false],[[],2,true],[undefined,0,true],[null,0,true],["private-marker",0,true]]){
    const report={...base,summary:{score:80,grade:"B",findings:0,checksPassed:0,checksTotal:total},checks};
    const before=JSON.stringify(report);
    for(const [render,label] of [[formatTerminal,"Checks list: not available"],[renderMarkdown,"Checks list: not available"],[renderHtml,"Checks: not available"]]){
      if(modern){
        const output=render(report);
        assert.equal(output.includes(label),unavailable);
        assert.doesNotMatch(output,/private-marker/);
      }else if(Array.isArray(checks)){
        // Old versions do not have the explicit unavailable-list notice.
        assert.ok(!render(report).includes(label));
      }
      assert.equal(JSON.stringify(report),before);
    }
  }
});
