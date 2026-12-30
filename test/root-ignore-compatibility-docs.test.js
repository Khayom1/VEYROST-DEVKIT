import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const guide = fs.readFileSync(new URL("../docs/review.md", import.meta.url),"utf8");

test("same external settings and observed outcomes cannot reconcile different root ignore policies", t => {
  assert.match(guide,/both scans\s+may complete with the same number of files and identical observed/);
  assert.match(guide,/Even the same\s+external config cannot erase this scope difference/);
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-root-policy-docs-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.writeFileSync(path.join(root,"shared.json"),"{}");
  const capture = (name,rule) => {
    const checkout = path.join(root,name);
    fs.mkdirSync(checkout);
    fs.writeFileSync(path.join(checkout,"README.md"),"# Garden notes\n");
    fs.writeFileSync(path.join(checkout,".gitignore"),rule+"\n");
    const r = spawnSync(process.execPath,[cli,"snapshot",name,"--config","../shared.json","--output",name+".json"],
      {cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status,0,r.stderr);
    return JSON.parse(fs.readFileSync(path.join(root,name+".json"),"utf8")).report;
  };
  const before = capture("baseline","*.log");
  const after = capture("candidate","*.tmp");
  assert.ok(before.coverage.complete && after.coverage.complete);
  assert.deepEqual(before.coverage.counts,after.coverage.counts);
  assert.deepEqual(before.findings,after.findings);
  assert.notEqual(before.coverage.policyFingerprint,after.coverage.policyFingerprint);
  const r = spawnSync(process.execPath,[cli,"compare","baseline.json","candidate.json","--fail-on","none","--format","json"],
    {cwd:root,encoding:"utf8",timeout:10000});
  assert.ifError(r.error);
  assert.equal(r.status,4,r.stderr);
  const result=JSON.parse(r.stdout);
  assert.equal(result.comparable,false);
  assert.deepEqual(result.reasons,["POLICY_MISMATCH"]);
  assert.equal(result.score.provisional,true);
  assert.equal(fs.readFileSync(path.join(root,"baseline",".gitignore"),"utf8"),"*.log\n");
  assert.equal(fs.readFileSync(path.join(root,"candidate",".gitignore"),"utf8"),"*.tmp\n");
});
