import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { writeOutput } from "../src/output.js";

for (const failDuringWrite of [false, true]) {
  test("artifact close failure "+(failDuringWrite ? "does not mask write diagnostic" : "does not retry a released descriptor"), t => {
    const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-close-"));
    t.after(() => fs.rmSync(root,{recursive:true,force:true}));
    fs.writeFileSync(path.join(root,"keep.txt"), "existing");
    const close = fs.closeSync;
    const write = fs.writeFileSync;
    let artifactFd;
    const open = fs.openSync;
    t.mock.method(fs,"openSync",(filename,...args)=>{
      const fd=open(filename,...args);
      if (typeof filename === "string" && path.basename(filename).startsWith(".veyrost-")) artifactFd=fd;
      return fd;
    });
    let closeAttempts=0;
    t.mock.method(fs,"closeSync",fd=>{
      if (fd !== artifactFd) return close(fd);
      closeAttempts++;
      if (closeAttempts === 1) close(fd);
      throw Object.assign(new Error("private raw close failure"),{code:"EIO"});
    });
    if (failDuringWrite) t.mock.method(fs,"writeFileSync",(target,...args)=>{
      if (target === artifactFd) throw Object.assign(new Error("private write failure"),{code:"ENOSPC"});
      return write(target,...args);
    });
    assert.throws(()=>writeOutput(path.join(root,"report.md"),"test evidence"),{
      name:"OutputError",
      message: failDuringWrite
        ? "Output storage is full or its quota is exhausted. Free space or choose another existing local directory."
        : "Output storage reported an I/O error. Check storage health or choose another existing local directory."
    });
    assert.equal(closeAttempts,1);
    t.mock.restoreAll();
    assert.deepEqual(fs.readdirSync(root),["keep.txt"]);
    assert.equal(fs.readFileSync(path.join(root,"keep.txt"),"utf8"),"existing");
  });
}
