import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

for (const code of ["EMFILE", "ENFILE"]) {
  for (const [entry, extra, prefix] of [
    ["cli.js", ["--json"], "VEYROST-DEVKIT"],
    ["review-cli.js", ["snapshot"], "VEYROST REVIEW"],
  ]) {
    test(entry + " explains output handle exhaustion (" + code + ")", t => {
      const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-handle-limit-"));
      t.after(() => fs.rmSync(cwd, { recursive:true, force:true }));
      const project = path.join(cwd, "project");
      fs.mkdirSync(project);
      fs.writeFileSync(path.join(project, "README.md"), "# Local fixture\n");
      const preload = path.join(cwd, "mock.cjs");
      fs.writeFileSync(preload, `
        const fs = require("node:fs");
        const path = require("node:path");
        const original = fs.openSync;
        fs.openSync = function(file, ...args) {
          if (typeof file === "string" && path.dirname(file) === ${JSON.stringify(cwd)} &&
              path.basename(file).startsWith(".veyrost-")) {
            throw Object.assign(new Error("private raw detail " + file), {code: ${JSON.stringify(code)}});
          }
          return original.call(this, file, ...args);
        };
      `);
      const cli = fileURLToPath(new URL("../src/" + entry, import.meta.url));
      const result = spawnSync(process.execPath, ["--require",preload,cli,...extra,project,"--output","report.json"], {
        cwd, encoding:"utf8", timeout:10000
      });
      assert.ifError(result.error);
      assert.equal(result.signal,null);
      assert.equal(result.status,2);
      assert.equal(result.stdout,"");
      assert.equal(result.stderr,prefix + ": The operating system has no available file handles for output. Close unused applications or files and retry.\n");
      assert.deepEqual(fs.readdirSync(cwd).sort(),["mock.cjs","project"]);
      assert.equal(fs.readFileSync(path.join(project,"README.md"),"utf8"),"# Local fixture\n");
    });
  }
}
