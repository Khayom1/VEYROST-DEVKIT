import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {markdownCheckLabel, safeMarkdown} from "../src/review-render.js";
import {renderMarkdown} from "../src/markdown-report.js";

const labels = new Map([
  ["readme","README"], ["license","License"], ["gitignore","Ignore rules"],
  ["package","Package metadata"], ["tests","Automated tests"], ["ci","CI workflow"],
  ["project-docs","Project documentation"], ["changelog","Changelog"]
]);

test("Markdown check labels preserve canonical IDs and safely fall back for unknown checks", () => {
  for (const [id,label] of labels) assert.equal(markdownCheckLabel(id), label + " (" + id + ")");
  const unknown = "future|<check>\u202e";
  assert.equal(markdownCheckLabel(unknown), safeMarkdown(unknown));
  const report = {
    tool:"VEYROST-DEVKIT", summary:{score:1,grade:"F",filesScanned:1,checksPassed:0,checksTotal:1,findings:0},
    checks:[{id:unknown,passed:false,points:0,possible:1}], findings:[]
  };
  const text = renderMarkdown(report);
  assert.ok(text.includes("| " + safeMarkdown(unknown) + " | REVIEW | 0/1 |"));
  assert.ok(!text.includes("<check>"));
  assert.ok(!text.includes("\u202e"));
});

test("real scan and comparison Markdown use readable labels with the exact IDs from JSON", t => {
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-markdown-checks-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Workshop\n");
  const cli=fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const review=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
  const run=(entry,...args)=>{
    const result=spawnSync(process.execPath,[entry,...args],{encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stderr || result.stdout);
    return result.stdout;
  };
  const known=(id)=>labels.has(id)?labels.get(id)+" ("+id+")":safeMarkdown(id);
  const json=JSON.parse(run(cli,project,"--format","json"));
  const markdown=run(cli,project,"--format","markdown");
  assert.ok(json.checks.length>0);
  for (const check of json.checks) {
    assert.ok(markdown.includes("| "+known(check.id)+" | "+(check.passed?"PASS":"REVIEW")+" | "+check.points+"/"+check.possible+" |"),check.id);
    assert.equal(check.id,check.id.toLowerCase());
  }
  const snapshot=path.join(root,"snapshot.json");
  run(review,"snapshot",project,"--output",snapshot);
  const comparison=JSON.parse(run(review,"compare",snapshot,snapshot,"--format","json"));
  const compareMarkdown=run(review,"compare",snapshot,snapshot,"--format","markdown");
  assert.ok(comparison.checks.length>0);
  for (const check of comparison.checks) {
    const points=(v)=>v?v.points+"/"+v.possible+(v.passed?" PASS":" REVIEW"):"unobserved";
    assert.ok(compareMarkdown.includes("| "+known(check.id)+" | "+points(check.before)+" | "+points(check.after)+" | "+check.change+" |"),check.id);
  }
});
