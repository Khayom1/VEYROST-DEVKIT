import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const guide=fs.readFileSync(new URL("../docs/review.md",import.meta.url),"utf8");
const source=fs.readFileSync(new URL("../src/review-snapshot.js",import.meta.url),"utf8");
const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
for(const code of ["ETIMEDOUT","ENOTCONN"]) {
test("snapshot "+code+" recovery reuses the original snapshots after a local failure",t=>{
  assert.match(guide,/input storage timeout \(`ETIMEDOUT`\)/);
  assert.match(guide,/\(`ENOTCONN`\) may interrupt snapshot lookup/);
  assert.match(guide,/older revisions may only report that the input could not be read safely/);
  assert.match(guide,/local storage failures, not evidence of an invalid digest/);
  assert.match(guide,/intended snapshot in its original role and retry with a fresh output name/);
  assert.match(guide,/Exit 2 and no newly saved report mean the review did not complete/);
  assert.match(guide,/swap the before and after inputs, edit the saved evidence or recapture/);
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-disconnect-recovery-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
  fs.writeFileSync(path.join(project,"README.md"),"# Ordinary fixture\n");
  const run=(args,preload=null)=>{
    const r=spawnSync(process.execPath,[...(preload?["--require",preload]:[]),cli,...args],
      {cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);return r;
  };
  const baseline=path.join(root,"original-baseline.json"),candidate=path.join(root,"candidate.json");
  for(const input of [baseline,candidate]){
    const r=run(["snapshot",project,"--output",input]);
    assert.equal(r.status,0,r.stderr);
  }
  const original=[fs.readFileSync(baseline),fs.readFileSync(candidate)];
  fs.renameSync(project,path.join(root,"project-moved"));
  const preload=path.join(root,"mock.cjs");
  fs.writeFileSync(preload,`
    const fs=require("node:fs"), original=fs.openSync;
    fs.openSync=function(filename,...args) {
      if(filename===${JSON.stringify(candidate)}) {
        throw Object.assign(new Error("private raw detail "+filename),{code:${JSON.stringify(code)}});
      }
      return original.call(this,filename,...args);
    };
  `);
  const args=["compare",baseline,candidate,"--format","json"];
  const rejected=run([...args,"--output","failed.json"],preload);
  assert.equal(rejected.status,2,rejected.stderr);
  assert.equal(rejected.stdout,"");
  const message=code==="ETIMEDOUT"
    ?"input storage did not respond in time; restore access to the intended snapshot before retrying."
    :"input storage is disconnected; restore access to the intended snapshot before retrying.";
  const specific=source.includes(message.slice(0,-1));
  assert.equal(rejected.stderr,"VEYROST REVIEW: AFTER.json: Invalid snapshot: "+
    (specific?message:"input could not be read safely.")+"\n");
  assert.equal(fs.existsSync(path.join(root,"failed.json")),false);
  const recovered=run([...args,"--output","recovered.json"]);
  assert.equal(recovered.status,0,recovered.stderr);
  const comparison=JSON.parse(fs.readFileSync(path.join(root,"recovered.json"),"utf8"));
  assert.equal(comparison.comparable,true);
  assert.equal(comparison.exitCode,0);
  assert.deepEqual([fs.readFileSync(baseline),fs.readFileSync(candidate)],original);
});
}
