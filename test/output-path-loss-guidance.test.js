import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { writeOutput } from "../src/output.js";

for (const phase of ["openSync","linkSync"]) {
  for (const code of ["ENOENT","ENOTDIR"]) {
    test("output path loss at "+phase+" reports "+code+" without implying hard-link incompatibility", t=>{
      const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-write-path-loss-"));
      t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
      const prior=path.join(root,"keep.txt"), target=path.join(root,"report.json");
      fs.writeFileSync(prior,"existing bytes");
      const original=fs[phase];
      const mock=t.mock.method(fs,phase,(source,...args)=>{
        if (typeof source==="string" && path.dirname(source)===root && path.basename(source).startsWith(".veyrost-")) {
          throw Object.assign(new Error("private OS marker "+source),{code});
        }
        return original(source,...args);
      });
      assert.throws(()=>writeOutput(target,"fixture report"),{
        name:"OutputError",
        message:"An output path became unavailable during the write. Check the destination directory and try again."
      });
      assert.equal(mock.mock.callCount(),1);
      mock.mock.restore();
      assert.deepEqual(fs.readdirSync(root),["keep.txt"]);
      assert.equal(fs.readFileSync(prior,"utf8"),"existing bytes");
      assert.equal(fs.existsSync(target),false);
    });
  }
}
