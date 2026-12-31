import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { renderMarkdown } from "../src/markdown-report.js";
const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
const recover="Resolve coverage issues and scan again before using a gate.";
const unknown="Capture fresh evidence with recorded coverage before using a gate.";
test("Markdown report guide separates missing coverage from observed partial coverage",()=>{
  const section=doc.split("### Recover coverage before acting on recommendations")[1].split("### Understand recorded coverage counts")[0].replace(/\s+/g," ");
  for(const phrase of ["Newer Markdown scanner reports","before any available finding recommendations","Unknown coverage requires a fresh capture","does not establish that specific reads failed","Older Markdown reports can show generic recovery or omit it","Use the recorded coverage status"]){
    assert.ok(section.includes(phrase),phrase);
  }
});
test("Markdown recovery distinguishes known partial and unknown evidence in newer renderers",()=>{
  const modern=String(renderMarkdown).includes(unknown);
  if(process.env.VEYROST_MARKDOWN_RECOVERY_EXPECT!==undefined)assert.equal(modern,process.env.VEYROST_MARKDOWN_RECOVERY_EXPECT==="1");
  const partial={complete:false,counts:{filesDiscovered:2,filesRead:1,bytesRead:10},issues:[]};
  const finding={severity:"info",title:"Fixture",message:"Ordinary fixture",recommendation:"Review locally."};
  for(const [coverage,warning] of [[undefined,unknown],[partial,recover],[{...partial,complete:true},null]]){
    for(const findings of [[],[finding]]){
      const report={tool:"VEYROST-DEVKIT",generatedAt:"2026-12-30T00:00:00Z",summary:{score:80,grade:"B",filesScanned:2,checksPassed:0,checksTotal:0,findings:findings.length},coverage,checks:[],findings};
      const stored=JSON.stringify(report);
      const result=renderMarkdown(report);
      const steps=result.split("## Next steps")[1];
      assert.ok(steps);
      if(modern && warning){
        assert.equal(steps.split(warning).length,2);
        assert.ok(!steps.includes(warning===unknown?recover:unknown));
        if(findings.length)assert.ok(steps.indexOf(warning)<steps.indexOf("Review locally."));
      }else if(!warning){
        assert.ok(!steps.includes(unknown)&&!steps.includes(recover));
      }else{
        assert.ok(!steps.includes(unknown));
      }
      assert.equal(JSON.stringify(report),stored);
    }
  }
});

test("guide explains unavailable issue evidence without manufacturing an empty list",()=>{
  const section=doc.split("### Recover coverage before acting on recommendations")[1].split("### Understand recorded coverage counts")[0].replace(/\s+/g," ");
  for(const phrase of ["Coverage issue list unavailable or incomplete; only readable recorded issues are shown.",
    "without treating the list as empty","without a valid empty issue list is not proof of complete coverage",
    "Earlier renderers may fail to display malformed evidence","never replace an unavailable list with `[]`",
    "No renderer changes the stored evidence"]){
    assert.ok(section.includes(phrase),phrase);
  }
});

test("newer Markdown renders readable partial issue evidence; older absence is not proof",()=>{
  const label="Coverage issue list unavailable or incomplete; only readable recorded issues are shown.";
  const modern=String(renderMarkdown).includes(label);
  if(process.env.VEYROST_MARKDOWN_ISSUE_LIST_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_MARKDOWN_ISSUE_LIST_EXPECT==="1");
  const base={tool:"VEYROST-DEVKIT",generatedAt:"2026-12-30T00:00:00Z",summary:{score:80,grade:"B",filesScanned:2,checksPassed:0,checksTotal:0,findings:0},checks:[],findings:[]};
  const counts={filesRead:1,filesDiscovered:2,bytesRead:10};
  for(const issues of [undefined,null,[null,{code:"LIMIT",path:"ordinary.txt"}]]){
    const report={...base,coverage:{complete:true,counts,issues}};
    const stored=JSON.stringify(report);
    if(modern){
      const result=renderMarkdown(report);
      assert.ok(result.includes(label));
      assert.ok(result.includes(unknown));
      assert.match(result,/INCOMPLETE/);
      assert.doesNotMatch(result,/No coverage issues were recorded|Keep checks passing/);
      if(Array.isArray(issues))assert.match(result,/ordinary\.txt/);
    }else{
      // The previous renderer cannot render these missing/invalid records.
      assert.throws(()=>renderMarkdown(report),TypeError);
    }
    assert.equal(JSON.stringify(report),stored);
  }
});
