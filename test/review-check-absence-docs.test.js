import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createSnapshot, serializeSnapshot } from "../src/review-snapshot.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
test("documented null check sides remain distinct from zero in saved comparison JSON",t=>{
  const doc=fs.readFileSync(new URL("../docs/review.md",import.meta.url),"utf8");
  for(const phrase of ["`points: 0`","`after: null`","`before: null`","`CHECK_POLICY_MISMATCH` and exit 4","instead\nof filling missing values or editing saved snapshots"]) assert.ok(doc.includes(phrase),phrase);
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-check-docs-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project"), before=path.join(root,"before.json"), alternate=path.join(root,"alternate.json");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Local notes\n");
  function run(status,...args) {
    const r=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);assert.equal(r.status,status,r.stderr||r.stdout);return r.stdout;
  }
  run(0,"snapshot",project,"--output",before);
  const original=fs.readFileSync(before), report=JSON.parse(original).report;
  const zero=report.checks.find(c=>c.points===0);
  assert.ok(zero);assert.ok(zero.possible>0);assert.equal(zero.passed,false);
  // Create a separately valid synthetic catalog; never change the saved baseline.
  report.checks=report.checks.filter(c=>c.id!==zero.id);
  const score=Math.round(100*report.checks.reduce((sum,c)=>sum+c.points,0)/report.checks.reduce((sum,c)=>sum+c.possible,0));
  Object.assign(report.summary,{score,grade:score>=90?"A":score>=80?"B":score>=70?"C":score>=60?"D":"F",
    checksTotal:report.checks.length,checksPassed:report.checks.filter(c=>c.passed).length});
  fs.writeFileSync(alternate,serializeSnapshot(createSnapshot(report)));
  const altBytes=fs.readFileSync(alternate);
  const compare=(a,b,status)=>JSON.parse(run(status,"compare",a,b,"--fail-on","none","--format","json"));
  const same=compare(before,before,0);
  assert.deepEqual(same.checks.find(c=>c.id===zero.id),{id:zero.id,before:zero,after:zero,change:"unchanged"});
  const omitted=compare(before,alternate,4), added=compare(alternate,before,4);
  for(const result of [omitted,added]){
    assert.equal(result.comparable,false);
    assert.equal(result.before.coverage.complete,true);assert.equal(result.after.coverage.complete,true);
    assert.ok(result.reasons.includes("CHECK_POLICY_MISMATCH"));
  }
  assert.deepEqual(omitted.checks.find(c=>c.id===zero.id),{id:zero.id,before:zero,after:null,change:"unobserved"});
  assert.deepEqual(added.checks.find(c=>c.id===zero.id),{id:zero.id,before:null,after:zero,change:"added"});
  assert.deepEqual(fs.readFileSync(before),original);
  assert.deepEqual(fs.readFileSync(alternate),altBytes);
});
