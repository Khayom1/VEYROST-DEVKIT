import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner=fileURLToPath(new URL("../src/cli.js",import.meta.url));
const review=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));

for(const [code,message] of [
  ["ETIMEDOUT","Terminal output destination did not respond in time."],
  ["ENOTCONN","Terminal output destination is disconnected."],
]) for(const synchronous of [false,true]){
  test(code+" "+(synchronous?"synchronous":"asynchronous")+" output preserves local evidence and result",t=>{
    const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-stream-disconnect-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    fs.mkdirSync(path.join(cwd,"project"));
    fs.writeFileSync(path.join(cwd,"project","README.md"),"# Fixture\n");
    fs.writeFileSync(path.join(cwd,"project","notes.md"),"Ordinary notes.\n");
    fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),'{"maxFiles":1}');
    const wrapper=[
      'import {pathToFileURL} from "node:url";',
      'const failure=()=>Object.assign(new Error("synthetic-private-detail"),{code:process.env.FIXTURE_STREAM_ERROR});',
      synchronous
        ? 'process.stdout.write=()=>{throw failure()};'
        : 'process.stdout.write=()=>{queueMicrotask(()=>process.stdout.emit("error",failure()));return false};',
      'await import(pathToFileURL(process.argv[1]));'
    ].join("\n");
    for(const [cli,args,exit,prefix] of [
      [scanner,["--version"],2,"VEYROST-DEVKIT"],
      [review,["--version"],2,"VEYROST REVIEW"],
      [scanner,["project","--json","-o","scan.json"],4,"VEYROST-DEVKIT"],
      [review,["snapshot","project","-o","snapshot.json"],4,"VEYROST REVIEW"],
    ]){
      const result=spawnSync(process.execPath,["--input-type=module","-e",wrapper,"--",cli,...args],
        {cwd,env:{...process.env,FIXTURE_STREAM_ERROR:code},encoding:"utf8",timeout:10000});
      assert.ifError(result.error);assert.equal(result.signal,null);
      assert.equal(result.status,exit,result.stderr);
      assert.equal(result.stdout,"");
      assert.equal(result.stderr,prefix+": "+message+" Check the output destination.\n");
    }
    assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,"scan.json"),"utf8")).coverage.complete,false);
    assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,"snapshot.json"),"utf8")).report.coverage.complete,false);
    assert.equal(fs.readFileSync(path.join(cwd,"project","README.md"),"utf8"),"# Fixture\n");
    assert.ok(!fs.readdirSync(cwd).some(name=>name.startsWith(".veyrost-")));
  });
}
