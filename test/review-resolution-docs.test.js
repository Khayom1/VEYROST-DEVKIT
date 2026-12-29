import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
test("documented missing README finding is not resolution until compatible recapture",t=>{
  const doc=fs.readFileSync(new URL("../docs/review.md",import.meta.url),"utf8");
  const section=doc.split("### A missing finding is not necessarily resolved")[1].split("### Read before/after")[0];
  for(const phrase of ["zero count in `resolved`","with `POLICY_MISMATCH`","Older reports may only show the overall warning",
    "`counts.unobserved`","Keep the original baseline"]) assert.ok(section.includes(phrase),phrase);
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-resolution-docs-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Short\n");
  const baseline=path.join(root,"before.json");
  const ignored=path.join(root,"ignored.json"),fixed=path.join(root,"fixed.json");
  const config=path.join(root,"ignore.json");
  fs.writeFileSync(config,JSON.stringify({ignorePatterns:["README.md"]}));
  const run=(expected,...args)=>{
    const result=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
    assert.ifError(result.error);assert.equal(result.status,expected,result.stderr||result.stdout);return result.stdout;
  };
  run(0,"snapshot",project,"--output",baseline);
  const original=fs.readFileSync(baseline);
  const evidence=JSON.parse(original);
  const finding=evidence.report.findings.find(c=>c.ruleId==="DOC002");
  assert.ok(finding);
  // Correct the actual README but capture with a mismatching scope first.
  fs.writeFileSync(path.join(project,"README.md"),"# Local workshop\n## Installation\nCopy the ordinary instructions to your local folder and review them carefully before starting.\n## Usage\nRead all examples and follow each step in order to complete this local practice exercise.\n## License\nFor practice.\n");
  run(0,"snapshot",project,"--config",config,"--output",ignored);
  const compare=(after,expected)=>JSON.parse(run(expected,"compare",baseline,after,"--fail-on","none","--format","json"));
  const limited=compare(ignored,4);
  assert.equal(limited.comparable,false);
  assert.equal(limited.before.coverage.complete,true);
  assert.equal(limited.after.coverage.complete,true);
  assert.ok(limited.reasons.includes("POLICY_MISMATCH"));
  assert.equal(limited.counts.resolved,0);
  assert.ok(limited.unobserved.some(c=>c.fingerprint===finding.fingerprint));
  run(0,"snapshot",project,"--output",fixed);
  const verified=compare(fixed,0);
  assert.equal(verified.comparable,true);
  assert.ok(verified.resolved.some(c=>c.fingerprint===finding.fingerprint));
  assert.equal(verified.unobserved.length,0);
  assert.deepEqual(fs.readFileSync(baseline),original);
});
