import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
const guide = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");

test("nested ignore rules remain selected evidence rather than root scope policy", t => {
  assert.match(guide,/A nested ignore file is not a second policy source/);
  assert.match(guide,/Neither nested rule text nor its modification changes the effective root\s+policy fingerprint/);
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-nested-ignore-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const checkout=path.join(root,"project");
  const assets=path.join(checkout,"assets");
  fs.mkdirSync(assets,{recursive:true});
  fs.writeFileSync(path.join(root,"policy.json"),JSON.stringify({maxFileBytes:32,failOn:"none"}));
  fs.writeFileSync(path.join(checkout,".gitignore"),"*.tmp\n");
  fs.writeFileSync(path.join(assets,".gitignore"),"large.txt\n");
  fs.writeFileSync(path.join(assets,"large.txt"),"ordinary workshop note\n".repeat(10));
  const snapshot=(name,status,issues)=>{
    const artifact=path.join(root,name+".json");
    const result=spawnSync(process.execPath,[cli,"snapshot",checkout,"--config",path.join(root,"policy.json"),"--output",artifact],
      {encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,status,result.stderr);
    const {coverage}=JSON.parse(fs.readFileSync(artifact,"utf8")).report;
    assert.deepEqual(coverage.issues,issues);
    return coverage;
  };
  const first=snapshot("first",4,[{code:"MAX_FILE_BYTES",path:"assets/large.txt"}]);
  assert.equal(first.counts.filesRead,2,"root and nested ignore are admitted");
  assert.equal(first.counts.filesDiscovered,3);
  fs.writeFileSync(path.join(assets,".gitignore"),"other.txt\n");
  const second=snapshot("second",4,first.issues);
  assert.equal(second.policyFingerprint,first.policyFingerprint);
  assert.deepEqual(second.counts,first.counts);
  const compare=spawnSync(process.execPath,[cli,"compare",path.join(root,"first.json"),path.join(root,"second.json"),"--format","json","--fail-on","none"],
    {encoding:"utf8",timeout:10000});
  assert.ifError(compare.error);
  assert.equal(compare.status,4,compare.stderr);
  const result=JSON.parse(compare.stdout);
  assert.equal(result.comparable,false);
  assert.ok(result.reasons.includes("BEFORE_INCOMPLETE"));
  assert.ok(result.reasons.includes("AFTER_INCOMPLETE"));
  assert.ok(!result.reasons.includes("POLICY_MISMATCH"));
  // The nested file is ordinary selected text, even if its contents would be
  // interpreted as comments by Git. Its own byte limit is still enforced.
  fs.unlinkSync(path.join(assets,"large.txt"));
  fs.writeFileSync(path.join(assets,".gitignore"),"# workshop notes\n".repeat(4));
  const third=snapshot("third",4,[{code:"MAX_FILE_BYTES",path:"assets/.gitignore"}]);
  assert.equal(third.policyFingerprint,first.policyFingerprint);
  assert.equal(third.counts.filesRead,1);
  assert.equal(third.counts.filesDiscovered,2);
  assert.equal(fs.readFileSync(path.join(checkout,".gitignore"),"utf8"),"*.tmp\n");
});
