import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

for (const phase of ["preflight", "sync", "publish"]) {
  for (const [entry, extra, prefix] of [
    ["cli.js", ["--json"], "VEYROST-DEVKIT"],
    ["review-cli.js", ["snapshot"], "VEYROST REVIEW"],
  ]) {
    test(entry + " reports stale output storage during " + phase, t => {
      const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-stale-output-"));
      t.after(() => fs.rmSync(cwd, { recursive:true, force:true }));
      const project = path.join(cwd, "project");
      const out = path.join(cwd, "out");
      fs.mkdirSync(project);
      fs.mkdirSync(out);
      fs.writeFileSync(path.join(project, "README.md"), "# Local fixture\n");
      fs.writeFileSync(path.join(out, "keep.json"), "existing evidence");
      const preload = path.join(cwd, "mock.cjs");
      fs.writeFileSync(preload, `
        const fs = require("node:fs");
        const fail = () => { throw Object.assign(new Error("private OS detail"), {code:"ESTALE"}); };
        const folder = ${JSON.stringify(out)};
        const phase = ${JSON.stringify(phase)};
        const original = fs.lstatSync;
        const link = fs.linkSync;
        if (phase === "preflight") fs.lstatSync = function(file, ...args) {
          if (file === folder) fail();
          return original.call(this, file, ...args);
        };
        if (phase === "sync") fs.fsyncSync = function() { fail(); };
        if (phase === "publish") fs.linkSync = function(src, target, ...args) {
          if (target === folder + require("node:path").sep + "report.json") fail();
          return link.call(this, src, target, ...args);
        };
      `);
      const cli = fileURLToPath(new URL("../src/" + entry, import.meta.url));
      const result = spawnSync(process.execPath, ["--require",preload,cli,...extra,project,
        "--output",path.join(out,"report.json")], { cwd, encoding:"utf8", timeout:15000 });
      assert.ifError(result.error);
      assert.equal(result.signal,null);
      assert.equal(result.status,2);
      assert.equal(result.stdout,"");
      assert.equal(result.stderr,prefix + ": Output filesystem reported a stale file handle. Restore access to the intended output directory or choose another existing local directory.\n");
      assert.deepEqual(fs.readdirSync(out),["keep.json"]);
      assert.equal(fs.readFileSync(path.join(out,"keep.json"),"utf8"),"existing evidence");
      assert.equal(fs.readFileSync(path.join(project,"README.md"),"utf8"),"# Local fixture\n");
    });
  }
}
