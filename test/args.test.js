import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "../src/args.js";
test("parses target, format, output, and strict mode",()=>{
  assert.deepEqual(parseArgs(["./demo","--format","markdown","--output","report.md","--strict"]),{
    target:"./demo",format:"markdown",output:"report.md",config:null,help:false,strict:true
  });
});
test("supports concise JSON and help options",()=>{
  assert.equal(parseArgs(["--json"]).format,"json");
  assert.equal(parseArgs(["-h"]).help,true);
});
test("rejects unknown options and unsupported formats",()=>{
  assert.throws(()=>parseArgs(["--unknown"]),/Unknown option/);
  assert.throws(()=>parseArgs(["--format","pdf"]),/Unsupported format/);
});

test("rejects missing or empty option values instead of falling back",()=>{
  for (const option of ["--format","--output","-o","--config"]) {
    assert.throws(()=>parseArgs([option]),/requires a value/);
    assert.throws(()=>parseArgs([option,""]),/requires a value/);
  }
  for (const option of ["--format","--output","--config"]) {
    assert.throws(()=>parseArgs([option+"="]),/requires a value/);
  }
});
test("never consumes another option as a separated value",()=>{
  for (const option of ["--format","--output","-o","--config"]) {
    for (const flag of ["--strict","--help","--json","--unknown","-o","--"]) {
      assert.throws(()=>parseArgs([option,flag]),/requires a value/);
    }
  }
});
test("preserves explicit values including dash-prefixed paths",()=>{
  assert.deepEqual(parseArgs(["./demo","--format=json","--output=--strict","--config=--local.json","--strict"]),{
    target:"./demo",format:"json",output:"--strict",config:"--local.json",help:false,strict:true
  });
  assert.equal(parseArgs(["-o","./-report.json"]).output,"./-report.json");
  assert.equal(parseArgs(["--config","local config.json"]).config,"local config.json");
});

test("ends option parsing while retaining the one-directory limit",()=>{
  const parsed = parseArgs(["--json","--","--help"]);
  assert.equal(parsed.format,"json");
  assert.equal(parsed.target,"--help");
  assert.equal(parsed.help,false);
  assert.equal(parseArgs(["--","--"]).target,"--");
  assert.equal(parseArgs(["--"]).target,".");
  assert.throws(()=>parseArgs(["--","-project","--json"]),/Unexpected argument/);
  assert.throws(()=>parseArgs(["project","--","other"]),/Unexpected argument/);
});

test("scanner entry point scans a directory named like its help flag",(t)=>{
  const cli = fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-cli-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const repository = path.join(cwd,"--help");
  fs.mkdirSync(repository);
  fs.writeFileSync(path.join(repository,"README.md"),"# Local fixture\n");
  const result = spawnSync(process.execPath,[cli,"--json","--","--help"],{
    cwd,encoding:"utf8",timeout:10000
  });
  assert.equal(result.error,undefined);
  assert.equal(result.status,0,result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.repository,repository);
  assert.equal(report.coverage.complete,true);
  assert.equal(report.summary.filesScanned,1);
});
