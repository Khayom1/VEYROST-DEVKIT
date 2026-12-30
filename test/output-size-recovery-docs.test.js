import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const guide = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const section = guide.split("### Recover from a destination file size limit")[1]
  .split("If the operating system reports an overlong output path")[0];
const outputSource = fs.readFileSync(new URL("../src/output.js",import.meta.url),"utf8");
const specific = "Output exceeds the destination file size limit.";
test("destination size recovery is distinct from the artifact cap and preserves evidence",()=>{
  assert.match(section,/EFBIG/);
  assert.match(section,/64 MiB artifact/);
  assert.match(section,/exit 2 means no completed artifact/);
  assert.match(section,/Do not shorten the evidence, reduce\s+the scan limits, or change the comparison threshold/);
  assert.match(section,/receiving file can be truncated/);
});
for(const [entry,extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" retains input and prior evidence when a destination size limit fails",t=>{
    const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-output-size-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const project=fs.mkdirSync(path.join(root,"project"),{recursive:true});
    const alternative=fs.mkdirSync(path.join(root,"alternative"),{recursive:true});
    fs.writeFileSync(path.join(project,"README.md"),"# Synthetic fixture\n");
    fs.writeFileSync(path.join(project,"veyrost.config.json"),'{"maxFiles":20}');
    const prior=path.join(root,"prior.json");
    fs.writeFileSync(prior,"previous synthetic evidence");
    const preload=path.join(root,"mock.cjs");
    fs.writeFileSync(preload,`
      const fs=require("node:fs"), original=fs.writeFileSync;
      fs.writeFileSync=function(target,...args){
        if(typeof target==="number"){
          original.call(this,target,"partial bytes");
          throw Object.assign(new Error("private synthetic path"),{code:"EFBIG"});
        }
        return original.call(this,target,...args);
      };
    `);
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const run=(output,mock)=>{
      const r=spawnSync(process.execPath,[...(mock?["--require",preload]:[]),cli,...extra,
        project,...(entry==="cli.js"?["--format","json"]:[]),"--output",output],
        {cwd:root,encoding:"utf8",timeout:10000});
      assert.ifError(r.error);return r;
    };
    const failed=run("failed.json",true);
    assert.equal(failed.status,2,failed.stderr);
    assert.equal(failed.stdout,"");
    assert.ok(failed.stderr.includes(outputSource.includes(specific)?specific:"Could not publish output safely."));
    assert.ok(!failed.stderr.includes("private synthetic path"));
    assert.equal(fs.existsSync(path.join(root,"failed.json")),false);
    assert.deepEqual(fs.readdirSync(root).sort(),["alternative","mock.cjs","prior.json","project"]);
    const dest=path.join(alternative,"recovered.json");
    const recovered=run(dest,false);
    assert.equal(recovered.status,0,recovered.stderr);
    const artifact=JSON.parse(fs.readFileSync(dest,"utf8"));
    assert.equal((entry==="cli.js"?artifact:artifact.report).coverage.limits.maxFiles,20);
    assert.equal(fs.readFileSync(prior,"utf8"),"previous synthetic evidence");
  });
}
