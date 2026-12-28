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
    target:"./demo",format:"markdown",output:"report.md",config:null,help:false,version:false,strict:true
  });
});
test("supports concise JSON and help options",()=>{
  assert.equal(parseArgs(["--json"]).format,"json");
  assert.equal(parseArgs(["-h"]).help,true);
});
test("recognizes version only as a standalone option",()=>{
  assert.equal(parseArgs(["--version"]).version,true);
  assert.equal(parseArgs(["--","--version"]).target,"--version");
  assert.equal(parseArgs(["--","--version"]).version,false);
  for (const argv of [["--version","."],["--json","--version"],["--version","--help"]]) {
    assert.throws(()=>parseArgs(argv),/Use --version by itself\./);
  }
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
  for (const option of ["--format","--output","-o","--config"]) {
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
    target:"./demo",format:"json",output:"--strict",config:"--local.json",help:false,version:false,strict:true
  });
  assert.equal(parseArgs(["-o","./-report.json"]).output,"./-report.json");
  assert.equal(parseArgs(["-o=-report=copy.json"]).output,"-report=copy.json");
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

test("scanner prints the package version without scanning or emitting a report",(t)=>{
  const cli = fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const packageJson = JSON.parse(fs.readFileSync(new URL("../package.json",import.meta.url),"utf8"));
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-version-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  fs.writeFileSync(path.join(cwd,"veyrost.config.json"),"{invalid");
  const result = spawnSync(process.execPath,[cli,"--version"],{cwd,encoding:"utf8",timeout:10000});
  assert.equal(result.error,undefined);
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.stderr,"");
  assert.equal(result.stdout,packageJson.version+"\n");

  const help = spawnSync(process.execPath,[cli,"--help"],{cwd,encoding:"utf8",timeout:10000});
  assert.equal(help.error,undefined);
  assert.equal(help.status,0,help.stderr);
  assert.match(help.stdout,/--version/);
});

test("scanner writes a dash-prefixed report through the attached short output option",(t)=>{
  const cli = fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-short-output-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const repository = path.join(cwd,"project");
  const output = path.join(cwd,"-report=copy.json");
  fs.mkdirSync(repository);
  fs.writeFileSync(path.join(repository,"README.md"),"# Local fixture\n");
  const run = (outputOption) => spawnSync(process.execPath,[cli,"project","--json",outputOption],{
    cwd,encoding:"utf8",timeout:10000
  });
  const result = run("-o=-report=copy.json");
  assert.equal(result.error,undefined);
  assert.equal(result.status,0,result.stderr);
  const saved = fs.readFileSync(output,"utf8");
  const report = JSON.parse(saved);
  assert.equal(report.repository,repository);
  assert.equal(report.coverage.complete,true);
  assert.equal(report.summary.filesScanned,1);
  assert.equal(run("-o=-report=copy.json").status,2);
  assert.equal(fs.readFileSync(output,"utf8"),saved);
  assert.equal(run("-o=project/inside.json").status,2);
  assert(!fs.existsSync(path.join(repository,"inside.json")));
});

test("report help names the supported text and Markdown aliases",()=>{
  const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
  const result = spawnSync(process.execPath,[cli,"--help"],{encoding:"utf8",timeout:10000});
  assert.ifError(result.error);
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Aliases: terminal = text; md = markdown/);
  for (const [alias,canonical] of [["terminal","text"],["md","markdown"]]) {
    assert.equal(parseArgs(["--format",alias]).format,alias);
    assert.equal(parseArgs(["--format",alias,"--format",canonical]).format,canonical);
  }
});
