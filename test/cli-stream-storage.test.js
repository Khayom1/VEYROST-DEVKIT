import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const wrapper = [
  'import {pathToFileURL} from "node:url";',
  'const failure = process.env.FIXTURE_STREAM_ERROR;',
  'process.stdout.write = () => { queueMicrotask(() => process.stdout.emit("error",',
  'Object.assign(new Error("synthetic-private-storage-detail"), {code:failure}))); return false; };',
  'await import(pathToFileURL(process.argv[1]));'
].join("\n");

test("known stdout storage failures retain bounded diagnostics and actual nonzero scan/gate status", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stream-storage-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Ordinary workshop notes\n");
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Ordinary local notes.\n");
  fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),'{"maxFiles":1}');
  const captured = spawnSync(process.execPath,[review,"snapshot","project","-o","partial.json"], {cwd,encoding:"utf8",timeout:10000});
  assert.equal(captured.status,4,captured.stderr);
  for(const [code,reason] of [
    ["ENOSPC","storage is full or its quota is exhausted"],["EDQUOT","storage is full or its quota is exhausted"],
    ["EROFS","storage is read-only"],["EIO","storage reported an I/O error"],
    ["EFBIG","exceeds the destination file size limit"],
    ["ESTALE","storage reported a stale file handle"],
    ["EBADF","destination is not an open writable descriptor"],
    ["EACCES","destination access was denied"],["EPERM","destination access was denied"]
  ]){
    for(const [cli,args,exit,prefix] of [
      [scanner,["--version"],2,"VEYROST-DEVKIT"],
      [scanner,["project","--json"],4,"VEYROST-DEVKIT"],
      [review,["--version"],2,"VEYROST REVIEW"],
      [review,["compare","partial.json","partial.json","--format","json"],4,"VEYROST REVIEW"],
    ]){
      const result=spawnSync(process.execPath,["--input-type=module","-e",wrapper,"--",cli,...args],
        {cwd,env:{...process.env,FIXTURE_STREAM_ERROR:code},encoding:"utf8",timeout:10000});
      assert.ifError(result.error);
      assert.equal(result.signal,null);
      assert.equal(result.status,exit,code+" "+args.join(" ")+" "+result.stderr);
      assert.equal(result.stdout,"");
      assert.equal(result.stderr,prefix+": Terminal output "+reason+". Check the output destination.\n");
      assert.ok(!result.stderr.includes("synthetic-private"));
    }
  }
});

test("unexpected stream errors do not expose native details or report successful delivery", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stream-unknown-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  for (const [cli,prefix] of [[scanner,"VEYROST-DEVKIT"],[review,"VEYROST REVIEW"]]) {
    const result = spawnSync(process.execPath, ["--input-type=module","-e",wrapper,"--",cli,"--version"],
      {cwd,env:{...process.env,FIXTURE_STREAM_ERROR:"EINVAL"},encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,3);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,prefix+": Terminal output could not be delivered. Check the output destination.\n");
  }
});

test("a snapshot saves evidence once and reports only one bounded diagnostic for repeated stdout failures", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stream-repeat-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Ordinary local notes\n");
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Second fixture\n");
  for (const [name, partial, exit] of [["complete",false,2],["partial",true,4]]) {
    if (partial) fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),'{"maxFiles":1}');
    const file = name + ".json";
    const result = spawnSync(process.execPath, ["--input-type=module","-e",wrapper,"--",
      review,"snapshot","project","-o",file], {
      cwd, env:{...process.env,FIXTURE_STREAM_ERROR:"EIO"}, encoding:"utf8", timeout:10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,exit,result.stderr);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,"VEYROST REVIEW: Terminal output storage reported an I/O error. Check the output destination.\n");
    assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,file),"utf8")).report.coverage.complete,!partial);
    assert.ok(!fs.readdirSync(cwd).some(name => name.startsWith(".veyrost-")));
  }
});

test("secondary synchronous diagnostic write failure cannot crash after a saved report", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stream-dual-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Ordinary local notes\n");
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Second fixture\n");
  const doubleFailure = wrapper.replace(
    'await import(pathToFileURL(process.argv[1]));',
    'process.stderr.write = () => { throw Object.assign(new Error("synthetic-private-diagnostic-detail"), {code:"EBADF"}); };\n' +
    'await import(pathToFileURL(process.argv[1]));'
  );
  for (const [name, partial, exit] of [["complete",false,2],["partial",true,4]]) {
    if (partial) fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),'{"maxFiles":1}');
    const file = name + ".json";
    const result = spawnSync(process.execPath, ["--input-type=module","-e",doubleFailure,"--",
      review,"snapshot","project","-o",file], {
      cwd, env:{...process.env,FIXTURE_STREAM_ERROR:"EIO"}, encoding:"utf8", timeout:10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,exit,result.stderr);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,"");
    assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,file),"utf8")).report.coverage.complete,!partial);
    assert.ok(!fs.readdirSync(cwd).some(name => name.startsWith(".veyrost-")));
  }
});

test("synchronous review stdout failure preserves the result and never retries delivered output", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-sync-stream-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Ordinary local notes\n");
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Second fixture\n");
  const syncWrapper=[
    'import {pathToFileURL} from "node:url";',
    'process.stdout.write = () => { throw Object.assign(new Error("synthetic-private-write"), {code:process.env.FIXTURE_STREAM_ERROR}); };',
    'await import(pathToFileURL(process.argv[1]));'
  ].join("\n");
  for (const [name, partial, code, exit] of [
    ["complete",false,"EIO",2],["partial",true,"EIO",4],["closed",true,"EPIPE",4]
  ]) {
    if (partial) fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),'{"maxFiles":1}');
    const file=name+".json";
    const args=[review,"snapshot","project","-o",file];
    const result=spawnSync(process.execPath,["--input-type=module","-e",syncWrapper,"--",...args],
      {cwd,env:{...process.env,FIXTURE_STREAM_ERROR:code},encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,exit,result.stderr);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,code==="EPIPE"?"":"VEYROST REVIEW: Terminal output storage reported an I/O error. Check the output destination.\n");
    assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,file),"utf8")).report.coverage.complete,!partial);
  }
});

test("synchronous scanner stdout failure retains scan status and saved evidence", t => {
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-scanner-sync-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Local fixture\n");
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Fixture\n");
  const syncWrapper=[
    'import {pathToFileURL} from "node:url";',
    'process.stdout.write = () => { throw Object.assign(new Error("synthetic-private-write"), {code:process.env.FIXTURE_STREAM_ERROR}); };',
    'await import(pathToFileURL(process.argv[1]));'
  ].join("\n");
  for(const [code,completeExit] of [["EIO",2],["EPIPE",1],["EINVAL",3]]){
    for(const [partial,expected] of [[false,completeExit],[true,4]]){
      fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),JSON.stringify({failOn:"none",maxFiles:partial?1:100}));
      for(const saved of [false,true]){
        const file=code+"-"+partial+".json";
        const args=[scanner,"project","--json",...(saved?["-o",file]:[])];
        const result=spawnSync(process.execPath,["--input-type=module","-e",syncWrapper,"--",...args],
          {cwd,env:{...process.env,FIXTURE_STREAM_ERROR:code},encoding:"utf8",timeout:10000});
        assert.ifError(result.error);assert.equal(result.status,expected,result.stderr);
        assert.equal(result.stdout,"");
        assert.equal(result.stderr,code==="EPIPE"?"":"VEYROST-DEVKIT: Terminal output "+(code==="EIO"?"storage reported an I/O error.":"could not be delivered.")+" Check the output destination.\n");
        if(saved)assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,file),"utf8")).coverage.complete,!partial);
      }
    }
  }
});

test("synchronous diagnostic delivery failure preserves usage exit and never retries", t => {
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-stderr-sync-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const syncWrapper=[
    'import {pathToFileURL} from "node:url";',
    'let attempts=0;',
    'process.stderr.write = () => { attempts++; throw Object.assign(new Error("synthetic-private-diagnostic"), {code:process.env.FIXTURE_STREAM_ERROR}); };',
    'process.on("exit",()=>process.stdout.write(String(attempts)));',
    'await import(pathToFileURL(process.argv[1]));'
  ].join("\n");
  for(const code of ["EPIPE","EIO","EINVAL"]){
    for(const [cli,args] of [[scanner,["--unknown-option"]],[review,["inspect","missing.json"]],[review,["--unknown-option"]]]){
      const result=spawnSync(process.execPath,["--input-type=module","-e",syncWrapper,"--",cli,...args],
        {cwd,env:{...process.env,FIXTURE_STREAM_ERROR:code},encoding:"utf8",timeout:10000});
      assert.ifError(result.error);assert.equal(result.signal,null);
      assert.equal(result.status,2,result.stderr);
      assert.equal(result.stdout,"1");
      assert.equal(result.stderr,"");
    }
  }
});
