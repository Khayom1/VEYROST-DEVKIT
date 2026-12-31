import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { safeTerminal, safeHtml, safeMarkdown } from "../src/review-render.js";
import { renderSvg } from "../src/svg-report.js";

const markers = "\u061c\u200e\u200f";
const letters = "خُطَّة\u200c\u200d";
const literal = markers + letters;
const escaped = "\\u061c\\u200e\\u200f";

test("human presentation exposes directional marks while preserving normal letters and shaping", () => {
  assert.equal(safeTerminal(literal), escaped + letters);
  assert.equal(safeHtml(literal), escaped + letters);
  assert.equal(safeMarkdown(literal), escaped.replaceAll("\\", "\\\\") + letters);
  const svg = renderSvg({tool:literal,version:"1.0.0",generatedAt:"2026-01-01T00:00:00Z",
    summary:{score:50,grade:"F",filesScanned:0,checksPassed:0,checksTotal:0,findings:0},
    checks:[],findings:[]});
  assert.ok(svg.includes(escaped + letters));
  for(const marker of markers) assert.ok(!svg.includes(marker));
});

test("actual scanner and saved comparison show literal directional markers, but machine evidence remains exact",t=>{
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-directional-display-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  const name="private-fixture-"+literal+".txt";
  fs.writeFileSync(path.join(project,name),"Ordinary synthetic text.\n".repeat(20));
  const config=path.join(root,"budget.json");
  fs.writeFileSync(config,JSON.stringify({maxFileBytes:64}));
  const cli=fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const review=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
  function run(entry,code,...args){
    const r=spawnSync(process.execPath,[entry,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);assert.equal(r.signal,null);assert.equal(r.status,code,r.stderr||r.stdout);
    assert.equal(r.stderr,"");
    return r.stdout;
  }
  const machine=JSON.parse(run(cli,4,project,"--config",config,"--json"));
  assert.ok(machine.coverage.issues.some(issue=>issue.path===name));
  const snapshot=path.join(root,"snapshot.json");
  run(review,4,"snapshot",project,"--config",config,"--output",snapshot);
  const saved=fs.readFileSync(snapshot,"utf8");
  assert.ok(JSON.parse(saved).report.coverage.issues.some(issue=>issue.path===name));
  for(const format of ["text","markdown","html"]){
    for(const rendered of [
      run(cli,4,project,"--config",config,"--format",format),
      run(review,4,"compare",snapshot,snapshot,"--format",format),
    ]){
      for(const marker of markers)assert.ok(!rendered.includes(marker),format+" raw directional mark");
      assert.ok(rendered.includes((format==="markdown"?escaped.replaceAll("\\","\\\\"):escaped)+letters),format);
    }
  }
  const compared=JSON.parse(run(review,4,"compare",snapshot,snapshot,"--format","json"));
  assert.ok(compared.before.coverage.issues.some(issue=>issue.path===name));
  assert.ok(compared.after.coverage.issues.some(issue=>issue.path===name));
  assert.equal(fs.readFileSync(snapshot,"utf8"),saved);
});
