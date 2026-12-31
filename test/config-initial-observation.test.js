import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

for(const [entry,extra,prefix] of [["cli.js",["--json"],"VEYROST-DEVKIT"],["review-cli.js",["snapshot"],"VEYROST REVIEW"]]){
  for(const explicit of [false,true]){
    test(entry+" refuses "+(explicit?"explicit":"default")+" configuration changed after first lookup",t=>{
      const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-config-observation-"));
      t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
      const root=path.join(cwd,"project"),out=path.join(cwd,"report.json");
      fs.mkdirSync(root);
      fs.writeFileSync(path.join(root,"README.md"),"# Local fixture\n");
      const selected=explicit?path.join(cwd,"synthetic-policy.json"):path.join(root,"veyrost.config.json");
      const first='{"maxFiles":1}',second='{"maxFiles":100}';
      fs.writeFileSync(selected,first);
      const preload=path.join(cwd,"mock.cjs");
      fs.writeFileSync(preload,`
        const fs=require("node:fs"),stat=fs.lstatSync;
        let changed=false;
        fs.lstatSync=(name,...args)=>{
          const observed=stat(name,...args);
          if(name===${JSON.stringify(selected)}&&!changed){
            changed=true;
            fs.writeFileSync(name,${JSON.stringify(second)});
          }
          return observed;
        };
      `);
      const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
      const r=spawnSync(process.execPath,["--require",preload,cli,...extra,root,...(explicit?["--config",selected]:[]),"--output",out],{cwd,encoding:"utf8",timeout:10000});
      assert.ifError(r.error);
      assert.equal(r.status,2,r.stderr);
      assert.equal(r.stdout,"");
      assert.equal(r.stderr,prefix+": Configuration changed while it was being read. Stop editing the file before retrying.\n");
      assert.equal(fs.existsSync(out),false);
      assert.equal(fs.readFileSync(selected,"utf8"),second);
    });
  }
}
