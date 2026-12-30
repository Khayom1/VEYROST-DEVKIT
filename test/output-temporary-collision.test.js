import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { writeOutput } from "../src/output.js";

test("a failed exclusive temporary-file reservation preserves the existing file", t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-reserve-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const open=fs.openSync;
  const output=path.join(root,"report.json");
  let occupied, attempts=0;
  t.mock.method(fs,"openSync",(filename,...args)=>{
    if(typeof filename==="string" && path.basename(filename).startsWith(".veyrost-")){
      attempts++;
      occupied=filename;
      const fd=open(filename,"wx",0o600);
      try { fs.writeFileSync(fd,"unrelated local fixture"); } finally { fs.closeSync(fd); }
      throw Object.assign(new Error("private native path"),{code:"EEXIST"});
    }
    return open(filename,...args);
  });
  assert.throws(()=>writeOutput(output,"new evidence"),{
    name:"OutputError",
    message:"Could not reserve a temporary output file. Choose another existing local directory or try again."
  });
  t.mock.restoreAll();
  assert.equal(attempts,1);
  assert.equal(fs.readFileSync(occupied,"utf8"),"unrelated local fixture");
  assert.equal(fs.existsSync(output),false);
  assert.deepEqual(fs.readdirSync(root),[path.basename(occupied)]);
});
