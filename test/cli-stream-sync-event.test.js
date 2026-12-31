import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const wrapper = [
  'import {pathToFileURL} from "node:url";',
  'const err = Object.assign(new Error("private synthetic stream failure"), {code:process.env.FIXTURE_ERROR});',
  'let writes = 0; process.stdout.write = () => { writes++; process.stdout.emit("error",err); return false; };',
  'await import(pathToFileURL(process.argv[1]));',
  'process.stderr.write("writes="+writes+"\\n");'
].join("\n");

test("synchronous stdout error events never become successful delivery or retry snapshot chunks", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stream-event-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Local fixture\n");
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Local notebook\n");
  for (const [code,expected] of [["EPIPE",1],["EIO",2],["EINVAL",3]]) {
    for (const cli of [scanner,review]) {
      const res=spawnSync(process.execPath,["--input-type=module","-e",wrapper,"--",cli,"--version"],{cwd,env:{...process.env,FIXTURE_ERROR:code},encoding:"utf8"});
      assert.ifError(res.error);
      assert.equal(res.status,expected,code+" "+cli+" "+res.stderr);
      assert.equal(res.stdout,"");
      assert.match(res.stderr,/writes=1\n$/);
      assert.doesNotMatch(res.stderr,/private synthetic/);
    }
    fs.writeFileSync(path.join(cwd,"project","veyrost.config.json"),'{"maxFiles":1}');
    const output=code+".json";
    const res=spawnSync(process.execPath,["--input-type=module","-e",wrapper,"--",review,"snapshot","project","-o",output],{cwd,env:{...process.env,FIXTURE_ERROR:code},encoding:"utf8"});
    assert.ifError(res.error);
    assert.equal(res.status,4,res.stderr);
    assert.equal(res.stdout,"");
    assert.match(res.stderr,/writes=1\n$/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(cwd,output),"utf8")).report.coverage.complete,false);
  }
});
