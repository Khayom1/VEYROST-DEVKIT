import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createSnapshot } from "../src/review-snapshot.js";
import { compareSnapshots } from "../src/review-compare.js";
import { renderComparison, htmlUi } from "../src/review-render.js";
import { HTML_LOCALES } from "../src/html-locale.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const note = "An unobserved check has no recorded result on that side; it is not zero points.";

test("recorded zero and absent check evidence remain distinct in detailed reports", t => {
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-check-absence-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,"project"));
  fs.writeFileSync(path.join(root,"project","README.md"),"# Local notes\n");
  const file=path.join(root,"before.json");
  const run=spawnSync(process.execPath,[cli,"snapshot",path.join(root,"project"),"--output",file],
    {encoding:"utf8",timeout:10000});
  assert.equal(run.status,0,run.stderr);
  const before=JSON.parse(fs.readFileSync(file,"utf8"));
  const report=structuredClone(before.report);
  const zero=report.checks.find(c=>c.points===0);
  assert.ok(zero);
  report.checks=report.checks.filter(c=>c.id!==zero.id);
  const earned=report.checks.reduce((s,c)=>s+c.points,0);
  const possible=report.checks.reduce((s,c)=>s+c.possible,0);
  const score=Math.round(earned/possible*100);
  Object.assign(report.summary,{score,grade:score>=90?"A":score>=80?"B":score>=70?"C":score>=60?"D":"F",
    checksTotal:report.checks.length,checksPassed:report.checks.filter(c=>c.passed).length});
  // A valid synthetic, different check catalog, not an edited saved file.
  const after=createSnapshot(report);
  for(const [a,b] of [[before,after],[after,before],[before,before]]){
    const result=compareSnapshots(a,b,{failOn:"none"});
    const missing=a!==b;
    assert.equal(result.exitCode,missing?4:0);
    const row=result.checks.find(c=>c.id===zero.id);
    if(missing){
      assert.ok(result.reasons.includes("CHECK_POLICY_MISMATCH"));
      assert.ok(row.before===null||row.after===null);
    }
    for(const format of ["text","markdown"]){
      const output=renderComparison(result,format);
      assert.equal(output.includes(note),missing,format);
      assert.equal(output.includes("Capture both snapshots using the same check set and weights."), missing, format);
      assert.ok(output.includes("0/"+zero.possible+" REVIEW"));
    }
    for(const locale of HTML_LOCALES){
      const html=renderComparison(result,"html",locale);
      const translated=htmlUi(locale,note);
      assert.equal(html.includes('<p id="report-check-absence">'+translated+"</p>"),missing,locale);
      if(missing){
        assert.ok(html.includes('aria-describedby="report-check-confidence report-check-absence"'));
        assert.ok(html.includes("<td>"+htmlUi(locale,"unobserved")+"</td>"));
        assert.ok(locale==="en"||translated!==note);
      }
    }
    assert.deepEqual(JSON.parse(renderComparison(result,"json")),result);
  }
});
