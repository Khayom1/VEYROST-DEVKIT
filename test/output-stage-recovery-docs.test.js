import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const guide = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const cli = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));

test("output recovery guidance distinguishes a sync attempt from publication",()=>{
  const section = guide.split("Newer revisions also distinguish failures while verifying,")[1]
    .split("For an existing saved comparison")[0];
  assert.match(section,/Could not synchronize\s+temporary output to storage\./);
  assert.match(section,/does not establish that hard links are\s+unsupported/);
  assert.match(section,/Older revisions may give generic hard-link guidance/);
  assert.match(section,/Specific storage diagnostics, when available, still\s+take precedence/);
  assert.match(section,/explicit-save failures \(exit 2\)/);
  assert.match(section,/A temporary file is not completed evidence/);
  assert.match(section,/Do not weaken the gate, change scan limits, or delete earlier snapshots/);
});

test("after a temporary synchronization failure, re-save the same comparison and retain its gate", t=>{
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-sync-recovery-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.mkdirSync(path.join(cwd,"alternative"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Local fixture\n");
  fs.writeFileSync(path.join(cwd,"project","LICENSE"),"MIT License\n");
  const run=(args,extra=[])=>{
    const r=spawnSync(process.execPath,[...extra,cli,...args],{cwd,encoding:"utf8",timeout:20000});
    assert.ifError(r.error);
    assert.equal(r.signal,null);
    return r;
  };
  assert.equal(run(["snapshot","project","--output","before.json"]).status,0);
  fs.unlinkSync(path.join(cwd,"project","LICENSE"));
  assert.equal(run(["snapshot","project","--output","after.json"]).status,0);
  const inputs=["before.json","after.json"].map(f=>fs.readFileSync(path.join(cwd,f)));
  const preload=path.join(cwd,"sync-failure.cjs");
  fs.writeFileSync(preload,`
    const fs=require("node:fs");
    fs.fsyncSync=function(){throw Object.assign(new Error("private synthetic sync failure"),{code:"EINVAL"});};
  `);
  const args=["compare","before.json","after.json","--fail-on","low","--format","json"];
  const original=run(args);
  assert.equal(original.status,1,original.stderr);
  const failed=run([...args,"--output","failed.json"],["--require",preload]);
  assert.equal(failed.status,2,failed.stderr);
  assert.equal(failed.stdout,"");
  const writer=fs.readFileSync(new URL("../src/output.js",import.meta.url),"utf8");
  // The independent documentation branch can predate the diagnostic.
  // The integrated tree must actually emit it when the implementation is present.
  if(writer.includes("Could not synchronize temporary output to storage")) {
    assert.match(failed.stderr,/Could not synchronize temporary output to storage/);
    assert.doesNotMatch(failed.stderr,/hard links/);
  } else assert.match(failed.stderr,/Could not publish output safely/);
  assert.doesNotMatch(failed.stderr,/private synthetic/);
  assert.equal(fs.existsSync(path.join(cwd,"failed.json")),false);
  assert.ok(!fs.readdirSync(cwd).some(name=>name.startsWith(".veyrost-")));
  const recovered=run([...args,"--output","./alternative/recovered.json"]);
  assert.equal(recovered.status,original.status,recovered.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cwd,"alternative/recovered.json"),"utf8")),JSON.parse(original.stdout));
  for(const [i,file] of ["before.json","after.json"].entries()) assert.deepEqual(fs.readFileSync(path.join(cwd,file)),inputs[i]);
});
