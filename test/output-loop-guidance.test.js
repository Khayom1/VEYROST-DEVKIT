import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const code = "ELOOP", message = "Output path contains a symbolic-link loop. Choose an existing directory without symbolic links.";
for (const phase of ["preflight", "reserve", "publish"]) {
  for (const [entry, extra, prefix] of [
    ["cli.js", ["--json"], "VEYROST-DEVKIT"],
    ["review-cli.js", ["snapshot"], "VEYROST REVIEW"],
  ]) {
    test(entry + " reports " + code + " output storage during " + phase, t => {
      const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-loop-output-"));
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
        const fail = () => { throw Object.assign(new Error("private OS detail"), {code:${JSON.stringify(code)}}); };
        const folder = ${JSON.stringify(out)};
        const phase = ${JSON.stringify(phase)};
        const original = fs.lstatSync;
        const link = fs.linkSync;
        const open = fs.openSync;
        if (phase === "preflight") fs.lstatSync = function(file, ...args) {
          if (file === folder) fail();
          return original.call(this, file, ...args);
        };
        if (phase === "reserve") fs.openSync = function(file, ...args) {
          if (typeof file === "string" && file.startsWith(folder + require("node:path").sep + ".veyrost-")) fail();
          return open.call(this, file, ...args);
        };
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
      assert.equal(result.stderr,prefix + ": " + message + "\n");
      assert.deepEqual(fs.readdirSync(out),["keep.json"]);
      assert.equal(fs.readFileSync(path.join(out,"keep.json"),"utf8"),"existing evidence");
      assert.equal(fs.readFileSync(path.join(project,"README.md"),"utf8"),"# Local fixture\n");
    });
  }
}
