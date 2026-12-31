import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import test from "node:test";

for(const [code,diagnostic] of [
  ["EIO","Configuration storage reported an I/O error. Restore access to the intended file before retrying."],
  ["ESTALE","Configuration storage reported a stale file handle. Restore access to the intended file before retrying."],
  ["ETIMEDOUT","Configuration storage did not respond in time. Restore access to the intended file before retrying."],
  ["ENOTCONN","Configuration storage is disconnected. Restore access to the intended file before retrying."],
  ["EMFILE","The operating system has no available file handles for the configuration file. Close unused applications or files and retry."],
  ["ENFILE","The operating system has no available file handles for the configuration file. Close unused applications or files and retry."],
]){
  for(const [entry,extra,prefix] of [
    ["cli.js",["--json"],"VEYROST-DEVKIT"],
    ["review-cli.js",["snapshot"],"VEYROST REVIEW"],
  ]){
    test(entry+" config lookup "+code+" never falls back to defaults",t=>{
      const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-config-storage-"));
      t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
      const project=fs.mkdirSync(path.join(cwd,"project"),{recursive:true});
      const implicit=path.join(project,"veyrost.config.json");
      const explicit=path.join(cwd,"private-policy.json");
      for(const input of [implicit,explicit])fs.writeFileSync(input,'{"maxFiles":1}');
      fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
      const preload=path.join(cwd,"mock.cjs"), output=path.join(cwd,"report.json");
      const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
      for(const [input,args] of [[implicit,[]],[explicit,["--config",explicit]]]){
        fs.writeFileSync(preload,`
          const fs=require("node:fs"), lookup=fs.lstatSync;
          fs.lstatSync=function(filename,...args){
            if(filename===${JSON.stringify(input)}){
              throw Object.assign(new Error("private path "+filename),{code:${JSON.stringify(code)}});
            }
            return lookup.call(this,filename,...args);
          };
        `);
        const r=spawnSync(process.execPath,["--require",preload,cli,...extra,project,...args,"--output",output],
          {cwd,encoding:"utf8",timeout:10000});
        assert.ifError(r.error);
        assert.equal(r.status,2,r.stderr);
        assert.equal(r.stdout,"");
        assert.equal(r.stderr,prefix+": "+diagnostic+"\n");
        assert.equal(fs.existsSync(output),false);
        assert.equal(fs.readFileSync(input,"utf8"),'{"maxFiles":1}');
      }
    });
  }
}
