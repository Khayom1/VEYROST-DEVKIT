import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { writeOutput } from "../src/output.js";

for (const [code, hint] of [
  ["EROFS", "Output filesystem is read-only. Choose a writable existing local directory."],
  ["ENOSPC", "Output storage is full or its quota is exhausted. Free space or choose another existing local directory."],
  ["EFBIG", "Output exceeds the destination file size limit. Choose another existing local directory with a sufficient file size limit."],
  ["EDQUOT", "Output storage is full or its quota is exhausted. Free space or choose another existing local directory."]
]) {
  test("publication distinguishes "+code+" after a temporary artifact is opened", t => {
    const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-storage-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const original = path.join(root,"keep.txt");
    fs.writeFileSync(original,"existing bytes");
    const write = fs.writeFileSync;
    const mock = t.mock.method(fs,"writeFileSync",(target,...args)=>{
      if (typeof target === "number") {
        if (code === "EFBIG") write(target, "partial bytes");
        throw Object.assign(new Error("private-marker "+root),{code});
      }
      return write(target,...args);
    });
    assert.throws(()=>writeOutput(path.join(root,"report.md"),"synthetic report"),
      {name:"OutputError",message:hint});
    mock.mock.restore();
    assert.deepEqual(fs.readdirSync(root),["keep.txt"]);
    assert.equal(fs.readFileSync(original,"utf8"),"existing bytes");
  });
}
