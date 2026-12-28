import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { validateOutputPath, writeOutput } from "../src/output.js";

function fixture(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-denied-output-"));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
}

for (const code of ["EACCES", "EPERM"]) {
  test("output preflight reports "+code+" without echoing a private path", t => {
    const root = fixture(t);
    const actual = fs.lstatSync;
    const mocked = t.mock.method(fs, "lstatSync", (value, ...args) => {
      if (value === root) throw Object.assign(new Error("private-marker "+root), {code});
      return actual(value, ...args);
    });
    assert.throws(() => validateOutputPath(path.join(root,"report.md")), error => {
      assert.equal(error.name,"OutputError");
      assert.equal(error.message,"Output path access was denied. Choose a writable existing local directory.");
      assert.doesNotMatch(error.message,/private-marker|veyrost-denied-output/);
      return true;
    });
    mocked.mock.restore();
    assert.deepEqual(fs.readdirSync(root),[]);
  });
  test("output publication reports "+code+" and leaves existing artifacts unchanged", t => {
    const root = fixture(t), existing = path.join(root,"keep.txt");
    fs.writeFileSync(existing,"original");
    const actual = fs.openSync;
    const mocked = t.mock.method(fs,"openSync",(value,...args)=>{
      if (typeof value === "string" && path.dirname(value) === root && path.basename(value).startsWith(".veyrost-"))
        throw Object.assign(new Error("private-marker "+root),{code});
      return actual(value,...args);
    });
    assert.throws(()=>writeOutput(path.join(root,"report.md"),"new report"),
      {name:"OutputError",message:"Output path access was denied. Choose a writable existing local directory."});
    mocked.mock.restore();
    assert.deepEqual(fs.readdirSync(root),["keep.txt"]);
    assert.equal(fs.readFileSync(existing,"utf8"),"original");
  });
}
