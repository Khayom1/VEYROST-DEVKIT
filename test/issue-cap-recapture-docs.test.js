import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const guide = fs.readFileSync(new URL("../docs/review.md", import.meta.url), "utf8");

test("raising only the issue retention budget reveals failures but does not repair coverage", t => {
  assert.match(guide, /increasing `maxIssues` can reveal more/);
  assert.match(guide, /does not fix failed reads/);
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-issue-recapture-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  for (const name of ["a.txt","b.txt","c.txt"]) fs.writeFileSync(path.join(project,name),"abcd");
  const capture = (name, maxIssues, maxFileBytes, status) => {
    fs.writeFileSync(path.join(root,name+"-config.json"),JSON.stringify({maxIssues,maxFileBytes}));
    const out = path.join(root,name+".json");
    const r = spawnSync(process.execPath,[review,"snapshot","project","--config","../"+name+"-config.json","--output",out],
      {cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status,status,r.stderr);
    return JSON.parse(fs.readFileSync(out,"utf8")).report.coverage;
  };
  const bounded = capture("bounded",2,2,4);
  const revealed = capture("revealed",5,2,4);
  const recovered = capture("recovered",5,4,0);
  assert.deepEqual(bounded.issues.at(-1),{code:"MAX_ISSUES",path:"."});
  assert.equal(bounded.issues.length,2);
  assert.equal(revealed.issues.length,3);
  assert.ok(revealed.issues.every(issue=>issue.code==="MAX_FILE_BYTES"));
  assert.equal(bounded.counts.failedReads,3);
  assert.equal(revealed.counts.failedReads,3);
  assert.equal(bounded.complete,false);
  assert.equal(revealed.complete,false);
  assert.equal(recovered.complete,true);
  assert.equal(recovered.counts.filesRead,3);
  assert.equal(bounded.policyFingerprint,revealed.policyFingerprint);
  assert.equal(bounded.policyFingerprint,recovered.policyFingerprint);
  for (const name of ["a.txt","b.txt","c.txt"]) assert.equal(fs.readFileSync(path.join(project,name),"utf8"),"abcd");
});
