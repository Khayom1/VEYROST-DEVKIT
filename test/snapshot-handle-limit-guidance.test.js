import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const review=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));

for(const code of ["EMFILE","ENFILE"]) {
  test("snapshot open " + code + " preserves input roles and never publishes a report", t=>{
    const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-snapshot-handles-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const run=(args,preload=null)=>{
      const r=spawnSync(process.execPath,[...(preload?["--require",preload]:[]),review,...args],
        {cwd:root,encoding:"utf8",timeout:10000});
      assert.ifError(r.error);return r;
    };
    for(const label of ["before","after"]){
      const capture=run(["snapshot",project,"--output",label+".json"]);
      assert.equal(capture.status,0,capture.stderr);
    }
    const originals=["before","after"].map(label=>fs.readFileSync(path.join(root,label+".json")));
    const preload=path.join(root,"mock.cjs"), output=path.join(root,"never-written.json");
    for(const [label,args,role] of [
      ["before",["inspect","before.json"],"SNAPSHOT.json"],
      ["before",["compare","before.json","after.json"],"BEFORE.json"],
      ["after",["compare","before.json","after.json"],"AFTER.json"],
    ]){
      const input=path.join(root,label+".json");
      fs.writeFileSync(preload,`
        const fs=require("node:fs"), open=fs.openSync;
        fs.openSync=function(filename,...args) {
          if(filename===${JSON.stringify(input)}) {
            throw Object.assign(new Error("private raw open error " + filename),{code:${JSON.stringify(code)}});
          }
          return open.call(this,filename,...args);
        };
      `);
      const r=run([...args,"--json","--output",output],preload);
      assert.equal(r.status,2,r.stderr);
      assert.equal(r.stdout,"");
      assert.equal(r.stderr,"VEYROST REVIEW: "+role+
        ": Invalid snapshot: no available file handles for input; close unused applications or files and retry.\n");
      assert.equal(fs.existsSync(output),false);
      assert.deepEqual(["before","after"].map(label=>fs.readFileSync(path.join(root,label+".json"))),originals);
    }
  });
}
