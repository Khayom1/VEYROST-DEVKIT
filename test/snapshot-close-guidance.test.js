import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runReview } from "../src/review-cli.js";

function run(args) {
  let stdout="", stderr="";
  const status=runReview(args, {
    stdout:{write: value=>{stdout+=value;}},
    stderr:{write: value=>{stderr+=value;}}
  });
  return {status,stdout,stderr};
}

for (const malformed of [false,true]) {
  test("snapshot close failure "+(malformed ? "preserves invalid JSON diagnosis" : "does not pass a review gate"), t=>{
    const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-snapshot-close-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
    fs.writeFileSync(path.join(project,"README.md"),"# Ordinary fixture\n");
    const input=path.join(root,"private-fixture.json");
    assert.equal(run(["snapshot",project,"-o",input]).status,0);
    if(malformed)fs.writeFileSync(input,'{"invalid":');
    const original=fs.readFileSync(input,"utf8");
    const open=fs.openSync,close=fs.closeSync;
    let fd,attempts=0;
    t.mock.method(fs,"openSync",(target,...args)=>{
      const result=open(target,...args);
      if(target===input)fd=result;
      return result;
    });
    t.mock.method(fs,"closeSync",descriptor=>{
      if(descriptor!==fd)return close(descriptor);
      attempts++;
      if(attempts===1)close(descriptor);
      throw Object.assign(new Error("private close error"),{code:"EIO"});
    });
    const output=path.join(root,"must-not-be-created.json");
    const result=run(["compare",input,input,"--json","-o",output]);
    assert.equal(result.status,2);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,"VEYROST REVIEW: BEFORE.json: Invalid snapshot: "+
      (malformed?"input is not valid JSON.":"input could not be closed safely.")+"\n");
    assert.equal(attempts,1);
    t.mock.restoreAll();
    assert.equal(fs.existsSync(output),false);
    assert.equal(fs.readFileSync(input,"utf8"),original);
  });
}
