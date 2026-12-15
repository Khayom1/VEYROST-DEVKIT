import test from "node:test";
import assert from "node:assert/strict";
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
    for (const flag of ["--strict","--help","--json","--unknown","-o"]) {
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
