import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const scan=fileURLToPath(new URL("../src/cli.js",import.meta.url));
const review=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
const note="The coverage issue list exceeded its retention limit. MAX_ISSUES replaces the last issue slot; the number of omitted issues is not recorded. Resolve underlying coverage problems and recapture.";

test("default terminal reporting explains overflow without inventing the omitted count",t=>{
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-terminal-overflow-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  const config=path.join(root,"config.json");
  fs.writeFileSync(config,JSON.stringify({maxIssues:2,maxFileBytes:128,failOn:"none"}));
  const run=(cli,...args)=>{
    const r=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status,4,r.stderr);
    return r.stdout;
  };
  const capture=(name,expected)=>{
    const artifact=path.join(root,name+".json");
    const text=run(scan,project,"--config",config);
    const report=JSON.parse(run(scan,project,"--config",config,"--json"));
    assert.equal(text.includes(note),expected);
    assert.equal(report.coverage.issues.some(issue=>issue.code==="MAX_ISSUES"),expected);
    assert.ok(!JSON.stringify(report).includes(note));
    run(review,"snapshot",project,"--config",config,"--output",artifact);
    return {artifact,contents:fs.readFileSync(artifact),text};
  };
  for(const name of ["first","second"])
    fs.writeFileSync(path.join(project,name+".txt"),"workshop note\n".repeat(20));
  const atCap=capture("at-cap",false);
  fs.writeFileSync(path.join(project,"third.txt"),"workshop note\n".repeat(20));
  const overflow=capture("overflow",true);
  const noOverflow=run(review,"compare",atCap.artifact,atCap.artifact,"--fail-on","none","--format","summary");
  assert.doesNotMatch(noOverflow,/coverage notice:|MAX_ISSUES/);
  assert.match(overflow.text,/COVERAGE MAX_ISSUES \./);
  for(const [before,after,affected] of [[atCap,overflow,"after"],[overflow,atCap,"before"]]){
    const text=run(review,"compare",before.artifact,after.artifact,"--fail-on","none");
    const coverage=text.split("Coverage:\n")[1].split("\n\n")[0];
    const [left,right]=coverage.split("\nafter: ");
    assert.equal(left.includes(note),affected==="before");
    assert.equal(right.includes(note),affected==="after");
    assert.match(coverage,/MAX_ISSUES \./);
    assert.equal(coverage.split(note).length,2);
    const summary=run(review,"compare",before.artifact,after.artifact,"--fail-on","none","--format","summary");
    const side=affected === "before" ? "Before" : "After";
    const other=affected === "before" ? "After" : "Before";
    assert.ok(summary.includes(side + " coverage notice: " + note));
    assert.ok(!summary.includes(other + " coverage notice:"));
    assert.equal(summary.split(note).length,2);
    assert.doesNotMatch(summary,/first\.txt|second\.txt|third\.txt/);
    const compact=run(review,"compare",before.artifact,after.artifact,"--fail-on","none","--format","summary-json");
    assert.doesNotMatch(compact,/MAX_ISSUES|first\.txt|second\.txt|third\.txt/);
    assert.deepEqual(fs.readFileSync(before.artifact),before.contents);
    assert.deepEqual(fs.readFileSync(after.artifact),after.contents);
  }
});
