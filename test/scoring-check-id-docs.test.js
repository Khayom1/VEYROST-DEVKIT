import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const cli=fileURLToPath(new URL("../src/cli.js",import.meta.url));
const guide=fs.readFileSync(new URL("../docs/scoring.md",import.meta.url),"utf8");
test("scoring guide's exact check IDs, weights and partial-credit example match the local scanner",t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"devkit-scoring-guide-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.writeFileSync(path.join(root,"README.md"),[
    "# Workshop notes",
    "This ordinary example describes a small local project with a clear purpose and instructions for a new contributor.",
    "## Installation",
    "Place the sample files in a local folder and review the included notes before proceeding.",
    "## Usage",
    "Read the examples carefully and choose a suitable workflow for your local project."
  ].join("\n"));
  const scan=(expected,...args)=>{
    const result=spawnSync(process.execPath,[cli,root,"--format","json",...args],{encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,expected,result.stderr || result.stdout);
    return JSON.parse(result.stdout);
  };
  const report=scan(0);
  assert.equal(report.coverage.complete,true);
  const documented=Object.fromEntries([...guide.matchAll(/^\| [^|]+ \| `([^\x60]+)` \| (\d+) \|$/gm)].map(([,id,weight])=>[id,Number(weight)]));
  assert.deepEqual(documented,Object.fromEntries(report.checks.map(c=>[c.id,c.possible])));
  assert.equal(Object.values(documented).reduce((a,b)=>a+b),105);
  const readme=report.checks.find(c=>c.id==="readme");
  assert.deepEqual([readme.passed,readme.points,readme.possible,readme.findings.length],[false,12,15,1]);
  assert.equal(readme.findings[0].severity,"low");
  assert.equal(report.summary.checksPassed,report.checks.filter(c=>c.passed).length);
  assert.equal(report.summary.score,Math.round(report.checks.reduce((sum,c)=>sum+c.points,0)/105*100));
  assert.notEqual(report.summary.score,Math.round(report.summary.checksPassed/report.summary.checksTotal*100));
  const strict=scan(1,"--strict");
  assert.equal(strict.coverage.complete,true);
  assert.deepEqual(strict.checks,report.checks);
  assert.equal(strict.summary.score,report.summary.score);
  assert.match(guide,/does not increase `summary.checksPassed`|does\s+not increase `summary.checksPassed`/);
  assert.match(guide,/\`--strict\` fails with exit 1/);
});
