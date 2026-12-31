import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const guide=fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const source=fs.readFileSync(new URL("../src/config.js",import.meta.url),"utf8");
test("configuration recovery distinguishes initial observation from a file lock",()=>{
  assert.match(guide,/compare the initial configuration file\s+observation with the bounded read/);
  assert.match(guide,/Older loaders may accept the later stable contents instead/);
  assert.match(guide,/does not prove the initially observed settings\s+were used/);
  assert.match(guide,/This is not a lock against concurrent edits/);
  assert.match(guide,/verify the recorded limits against the\s+intended configuration/);
});

for(const [entry,extra] of [["cli.js",["--format","json"]],["review-cli.js",["snapshot"]]]){
  for(const explicit of [false,true]){
    test(entry+" recovers the intended "+(explicit?"explicit":"default")+" policy after a first-lookup change",t=>{
      const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-policy-observation-docs-"));
      t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
      const project=path.join(cwd,"project");
      fs.mkdirSync(project);
      fs.writeFileSync(path.join(project,"README.md"),"# Ordinary fixture\n");
      const config=explicit?path.join(cwd,"fixture-policy.json"):path.join(project,"veyrost.config.json");
      const intended='{"maxFiles":20}',changed='{"maxFiles":100}';
      fs.writeFileSync(config,intended);
      const preload=path.join(cwd,"fixture.cjs");
      fs.writeFileSync(preload,`
        const fs=require("node:fs"), original=fs.lstatSync;
        let changed=false;
        fs.lstatSync=function(filename,...args){
          const observed=original.call(this,filename,...args);
          if(filename===${JSON.stringify(config)}&&!changed){
            changed=true;fs.writeFileSync(filename,${JSON.stringify(changed)});
          }
          return observed;
        };
      `);
      const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
      const run=(output,mock=false)=>{
        const r=spawnSync(process.execPath,[...(mock?["--require",preload]:[]),cli,...extra,project,
          ...(explicit?["--config",config]:[]),"--output",output],{cwd,encoding:"utf8",timeout:10000});
        assert.ifError(r.error);return r;
      };
      const limits=filename=>{
        const value=JSON.parse(fs.readFileSync(path.join(cwd,filename),"utf8"));
        return (entry==="cli.js"?value:value.report).coverage.limits;
      };
      const previous=run("before.json");
      assert.equal(previous.status,0,previous.stderr);
      assert.equal(limits("before.json").maxFiles,20);
      const prior=fs.readFileSync(path.join(cwd,"before.json"));
      const attempt=run("changed.json",true);
      assert.equal(fs.readFileSync(config,"utf8"),changed);
      // Compatibility with earlier source revisions is explicit, never a
      // passing exit from a newer loader with missing protection.
      if(source.includes("expected: observed")){
        assert.equal(attempt.status,2,attempt.stderr);
        assert.match(attempt.stderr,/Configuration changed while it was being read/);
        assert.equal(attempt.stdout,"");
        assert.equal(fs.existsSync(path.join(cwd,"changed.json")),false);
      }else{
        assert.equal(attempt.status,0,attempt.stderr);
        assert.equal(limits("changed.json").maxFiles,100);
      }
      fs.writeFileSync(config,intended);
      const recovered=run("recovered.json");
      assert.equal(recovered.status,0,recovered.stderr);
      assert.deepEqual(limits("recovered.json"),limits("before.json"));
      assert.deepEqual(fs.readFileSync(path.join(cwd,"before.json")),prior);
      assert.equal(fs.readFileSync(config,"utf8"),intended);
    });
  }
}
