import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createSnapshot} from "../src/review-snapshot.js";
import {canonicalJson,digest} from "../src/coverage.js";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));

test("snapshot partition rejects contradictory selected and unsupported file counts",t=>{
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-partition-fixture-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const project=fs.mkdirSync(path.join(cwd,"project"),{recursive:true});
  fs.writeFileSync(path.join(project,"note.md"),"Ordinary note\n");
  const run=(...args)=>{
    const result=spawnSync(process.execPath,[cli,...args],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(result.error);return result;
  };
  const capture=run("snapshot",project,"-o","base.json");
  assert.equal(capture.status,0,capture.stderr);
  const original=fs.readFileSync(path.join(cwd,"base.json"));
  const base=JSON.parse(original);
  assert.equal(base.report.coverage.counts.filesDiscovered,1);
  assert.equal(base.report.coverage.counts.filesRead,1);
  assert.equal(base.report.coverage.counts.unsupportedFiles,0);
  for(const [name,adjust] of [
    ["unvisited",coverage=>Object.assign(coverage.counts,{filesRead:0,bytesRead:0})],
    ["overlap",coverage=>Object.assign(coverage.counts,{unsupportedFiles:1})],
    ["unsupported-excess",coverage=>Object.assign(coverage.counts,{filesRead:0,bytesRead:0,unsupportedFiles:2})],
    ["incomplete-overlap",coverage=>{coverage.complete=false;coverage.issues=[{code:"MAX_ENTRIES",path:"."}];
      coverage.counts.unsupportedFiles=1;}]
  ]){
    const bad=structuredClone(base);
    adjust(bad.report.coverage);
    assert.throws(()=>createSnapshot(bad.report),/coverage counters are inconsistent|coverage completeness is inconsistent/,name);
    // Direct synthetic envelope exercises reader separately from projector.
    // The digest only checks bytes, not the truth of the recorded counters.
    bad.digest.value=digest(canonicalJson({kind:bad.kind,schemaVersion:bad.schemaVersion,report:bad.report}));
    fs.writeFileSync(path.join(cwd,name+".json"),JSON.stringify(bad));
    for(const args of [["inspect",name+".json","--json"],["compare","base.json",name+".json","--fail-on","none"]]){
      const result=run(...args);
      assert.equal(result.status,2,name+" "+result.stdout+" "+result.stderr);
      assert.equal(result.stdout,"");
      assert.match(result.stderr,/Invalid snapshot: coverage (counters are|completeness is) inconsistent/);
      assert.doesNotMatch(result.stderr,/veyrost-partition-fixture-/);
    }
    assert.deepEqual(fs.readFileSync(path.join(cwd,"base.json")),original);
  }
});

test("real empty, excluded, selected, mixed and incomplete captures retain valid partition",t=>{
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-partition-controls-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  for(const [name,files,expected] of [
    ["empty",[],0],["unsupported",[["image.png",Buffer.from([1,2,3])]],0],
    ["selected",[["note.md",""]],0],
    ["mixed",[["note.md","Ordinary note"],["image.png",Buffer.from([1,2,3])]],0],
    ["binary",[["note.md",Buffer.from([0,1,2])],["image.png",Buffer.from([1,2,3])]],4],
    ["read-limit",[["note.md","Long ordinary note"]],4]
  ]){
    const project=path.join(cwd,name);fs.mkdirSync(project);
    for(const [file,data] of files)fs.writeFileSync(path.join(project,file),data);
    const run=(...args)=>{
      const result=spawnSync(process.execPath,[cli,...args],{cwd,encoding:"utf8",timeout:10000});
      assert.ifError(result.error);return result;
    };
    const output=name+".json",config=path.join(cwd,"limit.json");
    fs.writeFileSync(config,'{"maxFileBytes":4}');
    const capture=run("snapshot",project,"-o",output,...(name==="read-limit"?["--config",config]:[]));
    assert.equal(capture.status,expected,capture.stderr);
    const snapshot=JSON.parse(fs.readFileSync(path.join(cwd,output),"utf8"));
    const {complete,counts}=snapshot.report.coverage;
    assert.ok(counts.filesRead+counts.unsupportedFiles<=counts.filesDiscovered);
    if(complete)assert.equal(counts.filesRead+counts.unsupportedFiles,counts.filesDiscovered);
    assert.equal(run("inspect",output,"--json").status,expected);
    assert.equal(run("compare",output,output,"--fail-on","none").status,expected);
  }
});
