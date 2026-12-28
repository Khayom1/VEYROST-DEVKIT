import test from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../src/markdown-report.js";
const fixture={tool:"VEYROST-DEVKIT",summary:{score:88,grade:"B",filesScanned:12,findings:0},
  checks:[],findings:[]};
const counts={filesRead:12,bytesRead:120};
const issue={code:"LIMIT",path:"example.txt"};

test("Markdown does not present a verified grade for incomplete or unknown coverage",()=>{
  for(const coverage of [undefined,{complete:false,counts,issues:[issue]},
    {complete:true,counts,issues:[issue]}]){
    const result=renderMarkdown({...fixture,coverage});
    assert.match(result,/Observed score \(provisional\) \| \*\*88\/100\*\* \(grade not verified\)/);
    assert.doesNotMatch(result,/88\/100 \(B\)/);
  }
});
test("Markdown retains score and grade only for complete declared coverage",()=>{
  const result=renderMarkdown({...fixture,coverage:{complete:true,counts,issues:[]}});
  assert.match(result,/Health score \| \*\*88\/100 \(B\)\*\*/);
  assert.doesNotMatch(result,/grade not verified/);
});
