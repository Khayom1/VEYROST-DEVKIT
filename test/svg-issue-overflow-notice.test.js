import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cli=fileURLToPath(new URL("../src/cli.js",import.meta.url));
test("standalone scorecard discloses an actually capped issue list without scoring it",t=>{
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-svg-limit-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");fs.mkdirSync(project);
  const config=path.join(root,"policy.json");
  fs.writeFileSync(config,JSON.stringify({maxIssues:2,maxFileBytes:128,failOn:"none"}));
  const run=format=>{
    const result=spawnSync(process.execPath,[cli,project,"--config",config,"--format",format],
      {encoding:"utf8",timeout:10000});
    assert.ifError(result.error);assert.equal(result.status,4,result.stderr);
    return result.stdout;
  };
  for(const name of ["first","second"])
    fs.writeFileSync(path.join(project,name+".txt"),"ordinary note\n".repeat(30));
  const atCap=run("svg");
  assert.doesNotMatch(atCap,/ISSUE LIST CAPPED|number of omitted issues/);
  fs.writeFileSync(path.join(project,"third.txt"),"ordinary note\n".repeat(30));
  const report=JSON.parse(run("json"));
  assert.equal(report.coverage.issues[1].code,"MAX_ISSUES");
  const overflow=run("svg");
  assert.match(overflow,/<text class="score-issue-limit"[^>]*>ISSUE LIST CAPPED<\/text>/);
  const desc=overflow.match(/<desc id="desc">([^<]+)<\/desc>/)[1];
  assert.match(desc,/MAX_ISSUES replaces the last issue slot; the number of omitted issues is not recorded/);
  assert.match(desc,/Resolve underlying coverage problems and recapture/);
  assert.match(overflow,/class="score-arc" visibility="hidden"/);
  assert.match(overflow,/INCOMPLETE SCAN/);
  assert.match(overflow,/NOT VERIFIED/);
  assert.ok(!JSON.stringify(report).includes("ISSUE LIST CAPPED"));
});
