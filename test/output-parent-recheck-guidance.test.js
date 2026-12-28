import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { writeOutput } from "../src/output.js";

for (const [code, hint] of [
  ["EACCES", "Output path access was denied. Choose a writable existing local directory."],
  ["EROFS", "Output filesystem is read-only. Choose a writable existing local directory."],
  ["ENOENT", "Output directory is unavailable. Create an existing directory without symbolic links and try again."]
]) {
  test("output parent recheck reports "+code+" without a private path", t => {
    const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-parent-recheck-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const original=path.join(root,"keep.txt");
    fs.writeFileSync(original,"existing bytes");
    const actual=fs.statSync;
    let rootChecks=0;
    const mock=t.mock.method(fs,"statSync",(file,...args)=>{
      if(file===root && ++rootChecks===2)throw Object.assign(new Error("private-marker "+root),{code});
      return actual(file,...args);
    });
    assert.throws(()=>writeOutput(path.join(root,"report.md"),"synthetic report"),
      {name:"OutputError",message:hint});
    mock.mock.restore();
    assert.equal(rootChecks,2);
    assert.deepEqual(fs.readdirSync(root),["keep.txt"]);
    assert.equal(fs.readFileSync(original,"utf8"),"existing bytes");
  });
}
