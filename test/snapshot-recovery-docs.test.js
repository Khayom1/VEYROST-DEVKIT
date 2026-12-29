import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
const guide = fs.readFileSync(new URL("../docs/review.md",import.meta.url),"utf8");
test("snapshot recovery guide preserves argument roles and relative paths", t => {
  const section=guide.split("### Recovering from an unavailable snapshot")[1].split("### Filenames")[0];
  assert.match(section,/identify the argument\s+position/);
  assert.match(section,/resolve relative input paths from the shell directory/);
  assert.match(section,/missing original baseline cannot be repaired by using the candidate twice/);
  const commands=section.match(/^    veyrost-review .+$/gm).map(line=>line.trim().split(" ").slice(1));
  assert.equal(commands.length,2);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"devkit-snapshot-recovery-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,"project"));
  fs.mkdirSync(path.join(root,"review-artifacts"));
  fs.writeFileSync(path.join(root,"project","README.md"),"# Ordinary local fixture\n");
  const run=(cwd,args)=>{
    const r=spawnSync(process.execPath,[cli,...args],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    return r;
  };
  for (const name of ["baseline","candidate"]) {
    const r=run(root,["snapshot","./project","--output","./review-artifacts/"+name+".json"]);
    assert.equal(r.status,0,r.stderr);
  }
  const artifacts=path.join(root,"review-artifacts");
  const baseline=fs.readFileSync(path.join(artifacts,"baseline.json"));
  const candidate=fs.readFileSync(path.join(artifacts,"candidate.json"));
  // Saved artifacts do not depend on the old checkout.
  fs.renameSync(path.join(root,"project"),path.join(root,"moved-project"));
  const rejected=run(artifacts,commands[1].slice(0,-2));
  assert.equal(rejected.status,2,rejected.stderr);
  assert.equal(rejected.stdout,"");
  assert.match(rejected.stderr,/BEFORE\.json: Invalid snapshot/);
  assert.doesNotMatch(rejected.stderr,/baseline\.json|devkit-snapshot-recovery-/);
  assert.equal(fs.existsSync(path.join(artifacts,"recovered.json")),false);
  const inspect=run(root,commands[0]);
  assert.equal(inspect.status,0,inspect.stderr);
  const compare=run(root,commands[1]);
  assert.equal(compare.status,0,compare.stderr);
  const output=JSON.parse(fs.readFileSync(path.join(artifacts,"recovered.json"),"utf8"));
  assert.equal(output.comparable,true);
  assert.equal(output.exitCode,0);
  assert.deepEqual(fs.readFileSync(path.join(artifacts,"baseline.json")),baseline);
  assert.deepEqual(fs.readFileSync(path.join(artifacts,"candidate.json")),candidate);
});

test("snapshot path recovery distinguishes local lookup errors from evidence validity", () => {
  const section = guide.split("### Recovering from an unavailable snapshot")[1].split("### Filenames")[0];
  for (const message of [
    "input path was not found",
    "a component of the input path is not a directory",
    "input path access was denied",
    "input path is too long",
    "input path contains a symbolic-link loop"
  ]) assert.ok(section.includes("`" + message + "`"));
  assert.match(section, /On versions with explicit loop guidance/);
  assert.match(section, /does not mean the snapshot JSON or digest was checked/);
  assert.match(section, /Do not change permissions, bypass a path restriction/);
  assert.match(section, /missing original baseline cannot be repaired by using the candidate twice/);
});


test("snapshot recovery separates close errors from lookup and malformed evidence", () => {
  const section = guide.split("A later file-operation failure")[1].split("### Filenames")[0];
  assert.match(section, /different from an initial path lookup/);
  assert.match(section, /`input could not be closed safely`/);
  assert.match(section, /returns exit 2, with no\s+successful comparison or newly saved report/);
  assert.match(section, /original input diagnostic\s+takes precedence over a cleanup failure/);
  assert.match(section, /Older revisions can instead\s+report an internal error/);
  assert.match(section, /recover an intact trusted copy/);
  assert.match(section, /Do not edit the snapshot or recapture\s+the baseline/);
});
