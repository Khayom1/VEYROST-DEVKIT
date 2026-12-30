import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
const docs = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
test("linked root ignore is a skipped policy exclusion, not equivalent to a regular ignore policy",t=>{
  assert.match(docs,/A symbolic link at that name is counted\s+as a skipped link; DevKit does not read the linked rules/);
  assert.match(docs,/comparison against the\s+original capture is incompatible \(exit 4\)/);
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-root-link-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  const ruleFile=path.join(project,".gitignore");
  const external=path.join(root,"outside-rules.txt");
  fs.writeFileSync(external,"notes.txt\n");
  fs.writeFileSync(ruleFile,"notes.txt\n");
  fs.writeFileSync(path.join(project,"notes.txt"),"normal workshop note\n");
  fs.writeFileSync(path.join(project,"configured.txt"),"configured exclusion\n");
  fs.writeFileSync(path.join(root,"policy.json"),JSON.stringify({ignorePatterns:["configured.txt"],failOn:"none"}));
  const capture=name=>{
    const r=spawnSync(process.execPath,[cli,"snapshot","project","--config","../policy.json","--output",name+".json"],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status,0,r.stderr);
    const bytes=fs.readFileSync(path.join(root,name+".json"),"utf8");
    assert.ok(!bytes.includes(external),"outside path is not evidence");
    return JSON.parse(bytes).report.coverage;
  };
  const regular=capture("regular");
  assert.equal(regular.complete,true);
  assert.equal(regular.counts.filesRead,1);
  assert.equal(regular.counts.symlinksSkipped,0);
  fs.unlinkSync(ruleFile);
  try { fs.symlinkSync(external,ruleFile,"file"); }
  catch(error) {
    if (["EACCES","EPERM","ENOSYS","ENOTSUP"].includes(error.code)) return t.skip("File symlinks unavailable");
    throw error;
  }
  const linked=capture("linked");
  assert.equal(linked.complete,true);
  assert.equal(linked.counts.symlinksSkipped,1);
  assert.equal(linked.counts.filesRead,1,"notes.txt read instead of linked ignore");
  assert.notEqual(linked.policyFingerprint,regular.policyFingerprint);
  fs.unlinkSync(ruleFile);
  const absent=capture("absent");
  assert.equal(absent.policyFingerprint,linked.policyFingerprint);
  assert.equal(absent.counts.filesRead,1);
  assert.equal(absent.counts.symlinksSkipped,0);
  const diff=spawnSync(process.execPath,[cli,"compare","regular.json","linked.json","--json","--fail-on","none"],{cwd:root,encoding:"utf8",timeout:10000});
  assert.ifError(diff.error);
  assert.equal(diff.status,4,diff.stderr);
  const comparison=JSON.parse(diff.stdout);
  assert.equal(comparison.comparable,false);
  assert.deepEqual(comparison.reasons,["POLICY_MISMATCH"]);
  assert.equal(comparison.score.provisional,true);
  assert.equal(fs.readFileSync(external,"utf8"),"notes.txt\n");
});
