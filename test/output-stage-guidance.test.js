import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { writeOutput } from "../src/output.js";

for (const [method, diagnostic] of [
  ["fstatSync", /Could not verify the temporary output/],
  ["writeFileSync", /Could not write temporary output/],
  ["fsyncSync", /Could not synchronize temporary output/],
  ["closeSync", /Could not close temporary output safely/],
  ["linkSync", /Could not publish output safely.*hard links/]
]) {
  test("unclassified "+method+" failure describes the operation without inventing a storage cause", t => {
    const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stage-"));
    t.after(() => fs.rmSync(root, {recursive:true,force:true}));
    fs.writeFileSync(path.join(root,"keep.txt"),"original");
    const target=path.join(root,"report.json");
    const original=fs[method];
    let attempts=0;
    t.mock.method(fs,method,(...args)=>{
      attempts++;
      // Model a close that releases the file descriptor before reporting failure.
      if(method==="closeSync") original(...args);
      throw Object.assign(new Error("private fixture "+root),{code:"EINVAL"});
    });
    assert.throws(()=>writeOutput(target,"new evidence"),error=>{
      assert.equal(error.name,"OutputError");
      assert.match(error.message,diagnostic);
      assert.doesNotMatch(error.message,/private fixture/);
      if(method!=="linkSync") assert.doesNotMatch(error.message,/hard links/);
      return true;
    });
    assert.equal(attempts,1);
    t.mock.restoreAll();
    assert.equal(fs.existsSync(target),false);
    assert.deepEqual(fs.readdirSync(root),["keep.txt"]);
    assert.equal(fs.readFileSync(path.join(root,"keep.txt"),"utf8"),"original");
  });
}
