import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scanner help distinguishes a passing gate from complete or finding-free evidence", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-exit-help-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const target = path.join(cwd, "project");
  fs.mkdirSync(target);
  fs.writeFileSync(path.join(target, "a.txt"), "ordinary text\n");
  fs.writeFileSync(path.join(target, "b.txt"), "additional text\n");
  fs.writeFileSync(path.join(cwd, "config.json"), JSON.stringify({ maxFiles: 1, failOn: "none" }));
  function run(...args) {
    const result = spawnSync(process.execPath, [scanner, ...args], { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  }
  const help = run("--help");
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /Exit 0: complete scan passes the configured finding gate \(default: high\)/);
  assert.match(help.stdout, /Exit 0 does not mean no findings/);
  assert.match(help.stdout, /Exit 4: incomplete scan, even when failOn is none or --strict is set/);
  for (const extra of [[], ["--strict"]]) {
    const result = run(target, "--json", "--config", path.join(cwd, "config.json"), ...extra);
    assert.equal(result.status, 4, result.stderr || result.stdout);
    assert.equal(JSON.parse(result.stdout).coverage.complete, false);
  }
});

test("scanner help explains strict override and disabled gates without changing the report", t => {
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-strict-help-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const target=path.join(cwd,"project"),cfg=path.join(cwd,"config.json");
  fs.mkdirSync(target);
  fs.writeFileSync(path.join(target,"README.md"),"# Local notes\n");
  function run(expected,...args){
    const r=spawnSync(process.execPath,[scanner,...args],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);assert.equal(r.status,expected,r.stderr||r.stdout);assert.equal(r.stderr,"");return r.stdout;
  }
  const help=run(0,"--help");
  assert.match(help,/Without --strict, failOn none disables the finding gate, not coverage checks/);
  assert.match(help,/--strict uses the low threshold instead of configured failOn and requires a score of at least 80/);
  for(const [level,expected] of [["critical",0],["high",0],["medium",1],["low",1],["none",0]]){
    fs.writeFileSync(cfg,JSON.stringify({failOn:level}));
    const args=[target,"--json","--config",cfg];
    const ordinary=JSON.parse(run(expected,...args)),strict=JSON.parse(run(1,...args,"--strict"));
    assert.equal(ordinary.coverage.complete,true);
    assert.ok(ordinary.findings.some(f=>f.severity==="low"));
    assert.deepEqual(strict.summary,ordinary.summary);
    assert.deepEqual(strict.findings,ordinary.findings);
    assert.equal(strict.coverage.complete,true);
  }
});
