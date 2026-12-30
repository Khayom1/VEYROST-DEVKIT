import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import test from "node:test";

const doc=fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const section=doc.split("### Recover from file-handle exhaustion during preflight")[1]
  .split("### Recover from a configuration changed")[0];
const source=Object.fromEntries(["target-diagnostic.js","config.js"].map(name=>
  [name,fs.readFileSync(new URL("../src/"+name,import.meta.url),"utf8")]));
test("preflight guide preserves target, policy and prior artifacts",()=>{
  assert.match(section,/EMFILE.*ENFILE/);
  assert.match(section,/Older revisions may report only/);
  assert.match(section,/stop with exit 2 before/);
  assert.match(section,/same intended target and configuration with a fresh output name/);
  assert.match(section,/do not remove it, change scan limits, or switch to built-in/);
});

for(const [entry,extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]){
  test(entry+" preflight handle fault leaves existing evidence and intended input intact",t=>{
    const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-preflight-handles-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
    const file=path.join(project,"README.md"),config=path.join(project,"veyrost.config.json");
    fs.writeFileSync(file,"# Local fixture\n");
    fs.writeFileSync(config,'{"maxFiles":20}');
    const before=path.join(root,"prior.json");
    fs.writeFileSync(before,"previous synthetic evidence\n");
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const preload=path.join(root,"mock.cjs");
    const run=(name,mock)=>{
      const result=spawnSync(process.execPath,[...(mock?["--require",preload]:[]),cli,...extra,
        project,...(entry==="cli.js"?["--format","json"]:[]),"--output",name],
        {cwd:root,encoding:"utf8",timeout:10000});
      assert.ifError(result.error);return result;
    };
    for(const [method,input,subject,sourceName,fallback] of [
      ["statSync",project,"target directory","target-diagnostic.js","Target directory is unavailable."],
      ["lstatSync",config,"configuration file","config.js","Configuration file is unavailable."]
    ]){
      for(const code of ["EMFILE","ENFILE"]){
        const guidance="The operating system has no available file handles for the "+subject+
          ". Close unused applications or files and retry.";
        assert.ok(section.includes(guidance));
        const newer=source[sourceName].includes(guidance);
        fs.writeFileSync(preload,`
          const fs=require("node:fs"),original=fs[${JSON.stringify(method)}];
          fs[${JSON.stringify(method)}]=function(filename,...args){
            if(filename===${JSON.stringify(input)})throw Object.assign(new Error("private "+filename),{code:${JSON.stringify(code)}});
            return original.call(this,filename,...args);
          };
        `);
        const failure=run("failed.json",true);
        assert.equal(failure.status,2,failure.stderr);
        assert.equal(failure.stdout,"");
        assert.ok(failure.stderr.endsWith((newer?guidance:fallback)+"\n"),failure.stderr);
        assert.ok(!failure.stderr.includes(input));
        assert.equal(fs.existsSync(path.join(root,"failed.json")),false);
        assert.equal(fs.readFileSync(before,"utf8"),"previous synthetic evidence\n");
        assert.equal(fs.readFileSync(config,"utf8"),'{"maxFiles":20}');
      }
    }
    const recovered=run("recovered.json",false);
    assert.equal(recovered.status,0,recovered.stderr);
    const value=JSON.parse(fs.readFileSync(path.join(root,"recovered.json"),"utf8"));
    assert.equal((entry==="cli.js"?value:value.report).coverage.limits.maxFiles,20);
    assert.equal(fs.readFileSync(before,"utf8"),"previous synthetic evidence\n");
    assert.equal(fs.readFileSync(file,"utf8"),"# Local fixture\n");
  });
}
