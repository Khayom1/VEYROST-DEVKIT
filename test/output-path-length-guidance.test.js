import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { validateOutputPath, writeOutput } from "../src/output.js";

const hint = "Output path is too long for the operating system. Use a shorter directory or filename.";
for (const stage of ["preflight", "publication"]) {
  test("output " + stage + " gives bounded guidance for ENAMETOOLONG", t => {
    const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-long-output-"));
    t.after(() => fs.rmSync(root, {recursive:true, force:true}));
    const output = path.join(root, "private-marker-report.json");
    const original = path.join(root, "keep.txt");
    fs.writeFileSync(original, "existing bytes");
    const method = stage === "preflight" ? "lstatSync" : "linkSync";
    const actual = fs[method];
    const mock = t.mock.method(fs, method, (...args) => {
      if (args.includes(output)) throw Object.assign(new Error("private-marker " + output), {code:"ENAMETOOLONG"});
      return actual(...args);
    });
    assert.throws(() => stage === "preflight" ? validateOutputPath(output) : writeOutput(output, "synthetic report"),
      {name:"OutputError", message:hint});
    mock.mock.restore();
    assert.deepEqual(fs.readdirSync(root), ["keep.txt"]);
    assert.equal(fs.readFileSync(original, "utf8"), "existing bytes");
  });
}
