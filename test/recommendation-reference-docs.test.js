import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const guide = fs.readFileSync(new URL("../docs/review.md",import.meta.url),"utf8");
const cli = fileURLToPath(new URL("../src/cli.js",import.meta.url));

test("next-step reference guide distinguishes positions from persistent finding identity",t=>{
  const section=guide.split("#### Locate the finding behind a next step")[1].split("### Share")[0];
  assert.match(section,/one-based position in that report's finding list/);
  assert.match(section,/not a stable reference across reports/);
  assert.match(section,/These are separate scans/);
  const commands=section.match(/^    veyrost-devkit .+$/gm).map(line=>line.trim().split(" ").slice(1));
  assert.deepEqual(commands,[["./project","--format","markdown"],["./project","--format","json"]]);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"devkit-recommendation-guide-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,"project"));
  fs.writeFileSync(path.join(root,"project","README.md"),"# Local fixture\n");
  const run=args=>{
    const r=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,"");
    return r.stdout;
  };
  const markdown=run(commands[0]), report=JSON.parse(run(commands[1]));
  assert.equal(report.coverage.complete,true);
  const findings=report.findings.map((item,index)=>({item,number:index+1})).filter(({item})=>item.recommendation);
  assert.ok(findings.length>12);
  const sectionText=markdown.split("## Next steps\n")[1].split("\n---")[0];
  const refs=[...sectionText.matchAll(/^\d+\. \*\*Finding (\d+):\*\*/gm)].map(m=>Number(m[1]));
  assert.deepEqual(refs,findings.slice(0,12).map(({number})=>number));
  const detailed=markdown.split("## Findings\n")[1].split("## Next steps")[0];
  assert.equal(detailed.split("\n").filter(line=>/^\d+\. /.test(line)).length,report.findings.length);
});
