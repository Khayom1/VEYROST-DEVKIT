import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const review = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
for (const [code, diagnosis] of [
  ["ESTALE", "input storage reported a stale file handle; restore access to the intended snapshot and retry"],
  ["EIO", "input storage reported an I/O error; check storage health and restore access to the intended snapshot before retrying"],
]) test(code+" snapshot reads preserve argument roles and saved evidence", t => {
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-input-stale-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
  fs.writeFileSync(path.join(project,"README.md"),"# Synthetic fixture\n");
  const run=(args,preload=null)=>{
    const r=spawnSync(process.execPath,[...(preload?["--require",preload]:[]),review,...args],
      {cwd:root,encoding:"utf8",timeout:15000});
    assert.ifError(r.error);
    assert.equal(r.signal,null);
    return r;
  };
  for(const side of ["before","after"]) assert.equal(run(["snapshot",project,"--output",side+".json"]).status,0);
  const originals=["before","after"].map(side=>fs.readFileSync(path.join(root,side+".json")));
  const preload=path.join(root,"mock.cjs");
  for(const phase of ["lookup","open","read","recheck"]){
    for(const [side,args,role] of [
      ["before",["inspect","before.json"],"SNAPSHOT.json"],
      ["before",["compare","before.json","after.json"],"BEFORE.json"],
      ["after",["compare","before.json","after.json"],"AFTER.json"],
    ]){
      const input=path.join(root,side+".json");
      fs.writeFileSync(preload,`
        const fs=require("node:fs"), lookup=fs.lstatSync, open=fs.openSync, read=fs.readSync;
        const target=${JSON.stringify(input)}, phase=${JSON.stringify(phase)};
        let fd=null,lookups=0;
        function fail(){throw Object.assign(new Error("private OS detail "+target),{code:${JSON.stringify(code)}});}
        fs.lstatSync=function(file,...args){
          if(file===target && (++lookups===1?phase==="lookup":phase==="recheck")) fail();
          return lookup.call(this,file,...args);
        };
        fs.openSync=function(file,...args){
          if(file===target && phase==="open") fail();
          const result=open.call(this,file,...args);
          if(file===target) fd=result;
          return result;
        };
        fs.readSync=function(file,...args){
          if(file===fd && phase==="read") fail();
          return read.call(this,file,...args);
        };
      `);
      const result=run([...args,"--json","--output","never.json"],preload);
      assert.equal(result.status,2,phase+" "+role+" "+result.stderr);
      assert.equal(result.stdout,"");
      assert.equal(result.stderr,"VEYROST REVIEW: "+role+
        ": Invalid snapshot: "+diagnosis+".\n");
      assert.equal(fs.existsSync(path.join(root,"never.json")),false);
      assert.deepEqual(["before","after"].map(s=>fs.readFileSync(path.join(root,s+".json"))),originals);
    }
  }
  assert.equal(run(["compare","before.json","after.json","--json"]).status,0);
});
