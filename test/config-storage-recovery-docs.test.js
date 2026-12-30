import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import test from "node:test";

const guide=fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const source=fs.readFileSync(new URL("../src/config.js",import.meta.url),"utf8");
test("storage recovery guide distinguishes lookup failures from missing policy",()=>{
  for(const text of ["Configuration storage reported an I/O error.", "Configuration storage reported a stale file handle.",
    "Configuration file is unavailable.", "keep the same `--config` argument"])assert.ok(guide.includes(text));
  assert.match(guide,/not a JSON syntax error or\s+evidence that the configuration is absent/);
  assert.match(guide,/attempt with exit 2 and do not publish a new artifact/);
  assert.match(guide,/confirm the recorded policy limits/);
});

for(const [entry,extra] of [["cli.js",["--format","json"]],["review-cli.js",["snapshot"]]]) {
  test(entry+" storage recovery preserves policy and previous evidence",t=>{
    const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-storage-guide-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const config=path.join(project,"veyrost.config.json");
    const explicit=path.join(root,"fixture-policy.json");
    const preload=path.join(root,"lookup.cjs");
    const content='{"maxFiles":20}';
    for(const p of [config,explicit])fs.writeFileSync(p,content);
    const run=(args,output,mock=false)=>{
      const result=spawnSync(process.execPath,[...(mock?["--require",preload]:[]),cli,
        ...(entry==="cli.js"?[project,...extra]:[...extra,project]),...args,"--output",output],
        {cwd:root,encoding:"utf8",timeout:10000});
      assert.ifError(result.error);return result;
    };
    for(const [i,[input,args]] of [[config,[]],[explicit,["--config",explicit]]].entries()){
      const before="before-"+i+".json";
      const valid=run(args,before);
      assert.equal(valid.status,0,valid.stderr);
      const prior=fs.readFileSync(path.join(root,before));
      for(const [code,detail] of [["EIO","an I/O error"],["ESTALE","a stale file handle"]]){
        fs.writeFileSync(preload,`
          const fs=require("node:fs"), original=fs.lstatSync;
          fs.lstatSync=function(filename,...args){
            if(filename===${JSON.stringify(input)})throw Object.assign(new Error("private "+filename),{code:${JSON.stringify(code)}});
            return original.call(this,filename,...args);
          };
        `);
        const invalid=run(args,"failed.json",true);
        assert.equal(invalid.status,2,invalid.stderr);
        assert.equal(invalid.stdout,"");
        const diagnostic=source.includes("Configuration storage reported "+detail)
          ?"Configuration storage reported "+detail+". Restore access to the intended file before retrying."
          :"Configuration file is unavailable.";
        assert.ok(invalid.stderr.endsWith(diagnostic+"\n"),invalid.stderr);
        assert.ok(!invalid.stderr.includes(input));
        assert.equal(fs.existsSync(path.join(root,"failed.json")),false);
        const filename="recovered-"+i+"-"+code+".json";
        const recovered=run(args,filename);
        assert.equal(recovered.status,0,recovered.stderr);
        const value=JSON.parse(fs.readFileSync(path.join(root,filename),"utf8"));
        assert.equal((entry==="cli.js"?value:value.report).coverage.limits.maxFiles,20);
        assert.deepEqual(fs.readFileSync(path.join(root,before)),prior);
        assert.equal(fs.readFileSync(input,"utf8"),content);
      }
    }
  });
}
