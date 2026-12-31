import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {formatTerminal} from "../src/report.js";
const fixture={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",findings:1,filesScanned:1},
  checks:[],findings:[{severity:"info",title:"Fixture note",recommendation:"Review local guide."}]};
const partial={complete:false,counts:{filesDiscovered:1,filesRead:0,bytesRead:0},issues:[]};
const recover="Resolve coverage issues and scan again before using a gate.";
const unknown="Capture fresh evidence with recorded coverage before using a gate.";
test("coverage recovery remains visible before recommendations and with zero observed findings",()=>{
  for(const [coverage,warning] of [[partial,recover],[undefined,unknown]]){
    for(const findings of [fixture.findings,[]]){
      const input={...fixture,summary:{...fixture.summary,findings:findings.length},coverage,findings};
      const before=JSON.stringify(input),text=formatTerminal(input);
      assert.equal(text.split(warning).length,2);
      if(findings.length)assert.ok(text.indexOf(warning)<text.indexOf("Recommended next steps:"));
      else assert.match(text,/No findings were observed within the inspected scope/);
      assert.equal(JSON.stringify(input),before);
    }
  }
  const complete=formatTerminal({...fixture,coverage:{...partial,complete:true}});
  assert.ok(!complete.includes(recover)&&!complete.includes(unknown));
  assert.match(complete,/Recommended next steps:/);
});
test("actual partial terminal scan keeps exit 4 and the JSON report unmodified",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"devkit-recovery-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const project=path.join(dir,"project");fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Synthetic fixture\n");
  fs.writeFileSync(path.join(project,"ordinary.txt"),"Local benign text\n");
  const config=path.join(dir,"budget.json");fs.writeFileSync(config,JSON.stringify({maxFiles:1}));
  const cli=fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const run=format=>spawnSync(process.execPath,[cli,project,"--config",config,"--format",format],{encoding:"utf8",timeout:15000});
  const text=run("text"),json=run("json");
  assert.ifError(text.error);assert.ifError(json.error);
  assert.equal(text.status,4,text.stderr||text.stdout);
  assert.equal(json.status,4,json.stderr||json.stdout);
  assert.ok(text.stdout.includes(recover));
  assert.equal(JSON.parse(json.stdout).coverage.complete,false);
  assert.ok(!json.stdout.includes(recover));
});
