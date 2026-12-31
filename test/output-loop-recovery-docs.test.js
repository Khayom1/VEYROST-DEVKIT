import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
const guide = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const section = guide.split("### Recover from a symbolic-link loop in the output path")[1]
  .split("Snapshot and scanner output must be outside the scanned repository.")[0];

test("output loop guide restores the destination without altering saved comparisons", t => {
  assert.match(section,/ELOOP/);
  assert.match(section,/not a review verdict or proof that hard links are unsupported/);
  assert.match(section,/Exit 2 is failed publication/);
  assert.match(section,/snapshot files, their order,\s+format and gate unchanged/);
  assert.match(section,/exit 1 or 4/);
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-loop-recovery-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const project = fs.mkdirSync(path.join(cwd,"project"),{recursive:true});
  fs.mkdirSync(path.join(cwd,"alternative"));
  fs.writeFileSync(path.join(project,"README.md"),"# Synthetic fixture\n");
  fs.writeFileSync(path.join(project,"LICENSE"),"MIT License\n");
  const run = (args,extra=[]) => {
    const result=spawnSync(process.execPath,[...extra,cli,...args],{cwd,encoding:"utf8",timeout:15000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    return result;
  };
  assert.equal(run(["snapshot","project","--output","before.json"]).status,0);
  fs.unlinkSync(path.join(project,"LICENSE"));
  assert.equal(run(["snapshot","project","--output","after.json"]).status,0);
  const prior = ["before.json","after.json"].map(file=>fs.readFileSync(path.join(cwd,file)));
  const preload=path.join(cwd,"mock.cjs");
  fs.writeFileSync(preload,`
    const fs=require("node:fs"), original=fs.linkSync;
    fs.linkSync=function(from,to,...args){
      if(to===${JSON.stringify(path.join(cwd,"failed.json"))})
        throw Object.assign(new Error("private synthetic path"),{code:"ELOOP"});
      return original.call(this,from,to,...args);
    };
  `);
  const compare=["compare","before.json","after.json","--fail-on","low","--format","json"];
  const original=run(compare);
  assert.equal(original.status,1,original.stderr);
  const failed=run([...compare,"--output","failed.json"],["--require",preload]);
  assert.equal(failed.status,2,failed.stderr);
  assert.equal(failed.stdout,"");
  const source=fs.readFileSync(new URL("../src/output.js",import.meta.url),"utf8");
  const supported=source.includes('Output path contains a symbolic-link loop.');
  if(process.env.DK_LOOP_DOC_EXPECT)assert.equal(supported,process.env.DK_LOOP_DOC_EXPECT==="1");
  assert.match(failed.stderr,supported?/Output path contains a symbolic-link loop/:/Could not publish output safely/);
  assert.doesNotMatch(failed.stderr,/private synthetic path/);
  assert.equal(fs.existsSync(path.join(cwd,"failed.json")),false);
  assert.ok(!fs.readdirSync(cwd).some(name=>name.startsWith(".veyrost-")));
  const recovered=run([...compare,"--output","./alternative/recovered.json"]);
  assert.equal(recovered.status,original.status,recovered.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cwd,"alternative/recovered.json"),"utf8")),JSON.parse(original.stdout));
  for(const [index,file] of ["before.json","after.json"].entries()) assert.deepEqual(fs.readFileSync(path.join(cwd,file)),prior[index]);
});
