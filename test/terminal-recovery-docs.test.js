import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {formatTerminal} from "../src/report.js";

const recover="Resolve coverage issues and scan again before using a gate.";
const unknown="Capture fresh evidence with recorded coverage before using a gate.";
const expected=process.env.VEYROST_TERMINAL_RECOVERY_DOCS_EXPECT;
const supported=String(formatTerminal).includes(recover);
if(expected!==undefined){
  assert.ok(["0","1"].includes(expected));
  assert.equal(supported,expected==="1");
}
const root=fileURLToPath(new URL("../",import.meta.url));

test("recovery advice distinguishes unknown evidence from incomplete scan and findings",()=>{
  const section=fs.readFileSync(path.join(root,"docs/report-selection.md"),"utf8")
    .split("### Recover coverage before acting on recommendations")[1]
    .split("### Understand recorded coverage counts")[0].replace(/\s+/g," ");
  for(const phrase of [recover,unknown,"before the recommendation preview",
    "even when no findings were observed","Older renderers may show only",
    "does not modify the JSON or existing exit status"]){
    assert.ok(section.includes(phrase),phrase);
  }
  const partial={complete:false,counts:{filesDiscovered:2,filesRead:1,bytesRead:10},issues:[]};
  const finding={severity:"info",title:"Fixture",recommendation:"Review locally."};
  for(const [coverage,warning] of [[partial,recover],[undefined,unknown],[{...partial,complete:true},null]]){
    for(const findings of [[],[finding]]){
      const report={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:1,findings:findings.length},coverage,checks:[],findings};
      const original=JSON.stringify(report), text=formatTerminal(report);
      if(warning&&supported){
        assert.equal(text.split(warning).length,2);
        if(findings.length)assert.ok(text.indexOf(warning)<text.indexOf("Recommended next steps:"));
      }else{
        assert.ok(!text.includes(recover)&&!text.includes(unknown));
      }
      assert.equal(JSON.stringify(report),original);
    }
  }
});

test("actual incomplete scan still exits 4 and preserves structured coverage",t=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"devkit-recovery-docs-"));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const project=path.join(folder,"project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Synthetic project\n");
  fs.writeFileSync(path.join(project,"notes.txt"),"Benign local fixture\n");
  fs.writeFileSync(path.join(folder,"budget.json"),'{"maxFiles":1}');
  const run=format=>spawnSync(process.execPath,[path.join(root,"src/cli.js"),project,"--config",
    path.join(folder,"budget.json"),"--format",format],{cwd:folder,encoding:"utf8",timeout:15000});
  const text=run("text"), json=run("json");
  assert.ifError(text.error);assert.ifError(json.error);
  assert.equal(text.status,4,text.stderr);
  assert.equal(json.status,4,json.stderr);
  assert.match(text.stdout,/INCOMPLETE/);
  assert.equal(text.stdout.includes(recover),supported);
  assert.equal(JSON.parse(json.stdout).coverage.complete,false);
  assert.ok(!json.stdout.includes(recover));
});

test("guide explains the terminal recovery path for unreadable issue evidence",()=>{
  const section=fs.readFileSync(path.join(root,"docs/report-selection.md"),"utf8")
    .split("### Recover coverage before acting on recommendations")[1]
    .split("### Understand recorded coverage counts")[0].replace(/\s+/g," ");
  for(const phrase of ["newer terminal and Markdown renderers show",
    "Coverage issue list unavailable or incomplete; only readable recorded issues are shown.",
    "number of omitted issues is not recorded",
    "without a valid empty issue list is not proof of complete coverage",
    "never replace an unavailable list with `[]`"]){
    assert.ok(section.includes(phrase),phrase);
  }
});

test("newer terminal renderer keeps readable issues, not an invented clean list",()=>{
  const label="Coverage issue list unavailable or incomplete; only readable recorded issues are shown.";
  const modern=String(formatTerminal).includes(label);
  if(process.env.VEYROST_TERMINAL_ISSUE_LIST_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_TERMINAL_ISSUE_LIST_EXPECT==="1");
  const counts={filesDiscovered:2,filesRead:1,bytesRead:10};
  for(const issues of [undefined,null,[null,{code:"LIMIT",path:"ordinary.txt"},{code:"MAX_ISSUES",path:"other.txt"}]]){
    const report={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:2,findings:0},
      coverage:{complete:true,counts,issues},checks:[],findings:[]};
    const original=JSON.stringify(report);
    if(modern){
      const result=formatTerminal(report);
      assert.ok(result.includes(label));
      assert.ok(result.includes(unknown));
      assert.match(result,/INCOMPLETE/);
      assert.doesNotMatch(result,/No coverage issues were recorded|Health score:/);
      if(Array.isArray(issues)){
        assert.match(result,/COVERAGE LIMIT ordinary\.txt/);
        assert.match(result,/number of omitted issues is not recorded/);
      }
    }else assert.throws(()=>formatTerminal(report),TypeError);
    assert.equal(JSON.stringify(report),original);
  }
});
