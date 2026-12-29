import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
test("documented destination recovery retains evidence and the actual nonzero comparison status",t=>{
  const guide=fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
  const command="veyrost-review compare before.json after.json --fail-on low --format json --output ./alternative/review.json";
  assert.ok(guide.includes(command));
  assert.ok(guide.includes("Do not treat a leftover\ntemporary file as a saved report."));
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-compare-recovery-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,"project"));
  fs.mkdirSync(path.join(root,"alternative"));
  fs.writeFileSync(path.join(root,"project","README.md"),"# Workshop notes\n## Installation\nCopy the plan.\n## Usage\nMark the beds. Read the explanation and follow the illustrated instructions for each step before you begin the project.\n## License\nFor local practice.\n");
  const run=(expected,...args)=>{
    const r=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status,expected,r.stderr||r.stdout);
    return r.stdout;
  };
  run(0,"snapshot","./project","--output","before.json");
  fs.writeFileSync(path.join(root,"project","README.md"),"# Short\n");
  run(0,"snapshot","./project","--output","after.json");
  fs.writeFileSync(path.join(root,"project","notes.md"),"Ordinary workshop details.\n");
  fs.writeFileSync(path.join(root,"budget.json"),JSON.stringify({maxFileBytes:8}));
  run(4,"snapshot","./project","--config",path.join(root,"budget.json"),"--output","partial.json");
  for(const [to,status] of [["after.json",1],["partial.json",4]]){
    const before=fs.readFileSync(path.join(root,"before.json"));
    const after=fs.readFileSync(path.join(root,to));
    const args=["compare","before.json",to,"--fail-on","low","--format","json"];
    const expected=JSON.parse(run(status,...args));
    run(2,...args,"--output","./missing/review.json");
    assert.equal(fs.existsSync(path.join(root,"missing")),false);
    const file=to==="after.json"?"review.json":"provisional.json";
    run(status,...args,"--output","./alternative/"+file);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,"alternative",file),"utf8")),expected);
    assert.deepEqual(fs.readFileSync(path.join(root,"before.json")),before);
    assert.deepEqual(fs.readFileSync(path.join(root,to)),after);
  }
});
