import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cliRef = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const reportGuide = fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("configuration recovery and recorded provenance distinguish current and older renderers",()=>{
  for(const diagnostic of ["A component of the configuration path is not a directory","Configuration path is too long",
    "Configuration file access was denied","Configuration path contains a symbolic-link loop"]) assert.ok(cliRef.includes(diagnostic));
  assert.match(cliRef,/returns exit 2 before a report or snapshot is\s+published/);
  assert.match(cliRef,/Older versions may say only that the configuration is unavailable/);
  assert.match(reportGuide,/missing, blank or non-string recorded version/);
  assert.match(reportGuide,/compact SVG scorecard additionally requires a short version token/);
  assert.match(reportGuide,/do not edit the old report/);
});
for(const [entry, extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" config recovery uses the intended valid file without changing a failed path",t=>{
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-config-guide-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    const project = path.join(cwd,"project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const ordinary = path.join(project,"ordinary.txt");
    fs.writeFileSync(ordinary,"fixture");
    fs.mkdirSync(path.join(project,"settings"));
    fs.writeFileSync(path.join(project,"settings","scan.json"),'{"maxFiles":20}');
    const cli = fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const run = (config,output)=>spawnSync(process.execPath,[cli,...extra,"project","--config",config,"--output",output],{cwd,encoding:"utf8",timeout:10000});
    const invalid=run(path.join("ordinary.txt","scan.json"),"failed.json");
    assert.ifError(invalid.error);
    assert.equal(invalid.status,2,invalid.stderr);
    assert.equal(invalid.stdout,"");
    assert.match(invalid.stderr,/configuration (path|file)/i);
    assert.doesNotMatch(invalid.stderr,/ordinary\.txt/);
    assert.equal(fs.existsSync(path.join(cwd,"failed.json")),false);
    const valid=run(path.join("settings","scan.json"),"recovered.json");
    assert.ifError(valid.error);
    assert.equal(valid.status,0,valid.stderr);
    assert.equal(valid.stderr,"");
    assert.ok(fs.statSync(path.join(cwd,"recovered.json")).size>0);
    assert.equal(fs.readFileSync(ordinary,"utf8"),"fixture");
    assert.equal(fs.readFileSync(path.join(project,"settings","scan.json"),"utf8"),'{"maxFiles":20}');
  });
}
