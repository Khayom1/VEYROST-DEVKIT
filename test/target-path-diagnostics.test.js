import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describeTargetStatError } from "../src/target-diagnostic.js";

for (const [entry, extra, prefix] of [
  ["cli.js", [], "VEYROST-DEVKIT"],
  ["review-cli.js", ["snapshot"], "VEYROST REVIEW"],
]) {
  test(`${entry} explains missing and non-directory target paths`, (t) => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-target-"));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    fs.writeFileSync(path.join(cwd, "example-file"), "Local fixture\n");
    const cli = fileURLToPath(new URL("../src/" + entry, import.meta.url));

    const nested = path.join("example-file", "child");
    let nestedCode;
    try { fs.statSync(path.join(cwd, nested)); }
    catch (error) { nestedCode = error.code; }
    const missing = "Target directory does not exist. Check the path or use . for the current directory.";
    const notDirectory = "A component of the target path is not a directory. Check the path.";
    for (const [target, diagnostic] of [
      ["missing directory", missing],
      ["example-file", "Target must be a directory."],
      [nested, nestedCode === "ENOTDIR" ? notDirectory :
        nestedCode === "ENOENT" ? missing : "Target directory is unavailable."],
    ]) {
      const result = spawnSync(process.execPath, [cli, ...extra, target, "--output", "report.json"], {
        cwd, encoding: "utf8", timeout: 10000,
      });
      assert.ifError(result.error);
      assert.equal(result.signal, null);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr, prefix + ": " + diagnostic + "\n");
      assert.equal(fs.existsSync(path.join(cwd, "report.json")), false);
    }
  });
}

test("target access errors are actionable without exposing paths or OS details", () => {
  for (const code of ["EACCES", "EPERM"]) {
    assert.equal(describeTargetStatError({ code, message: "private OS detail" }),
      "Target directory access was denied. Check that you have permission to read it.");
  }
  assert.equal(describeTargetStatError({code: "ELOOP", message: "private OS detail"}),
    "Target path contains a symbolic-link loop. Choose a path without a loop.");
  assert.equal(describeTargetStatError({code: "ENAMETOOLONG"}),
    "Target path is too long for the operating system. Use a shorter path.");
  assert.equal(describeTargetStatError({code: "UNKNOWN", message: "private OS detail"}),
    "Target directory is unavailable.");
});

for (const [code, diagnostic] of [
  ["EMFILE", "The operating system has no available file handles for the target directory. Close unused applications or files and retry."],
  ["ENFILE", "The operating system has no available file handles for the target directory. Close unused applications or files and retry."],
  ["EIO", "Target filesystem reported an I/O error. Check that the directory is readable before retrying."],
  ["ESTALE", "Target filesystem reported a stale file handle. Restore access to the directory before retrying."],
  ["ETIMEDOUT", "Target filesystem did not respond in time. Check that the directory is accessible before retrying."],
  ["ENOTCONN", "Target filesystem is disconnected. Restore access to the directory before retrying."],
]) {
  for (const [entry, extra, prefix] of [
    ["cli.js", [], "VEYROST-DEVKIT"],
    ["review-cli.js", ["snapshot"], "VEYROST REVIEW"],
  ]) {
    test(`${entry} explains target stat ${code} without starting a scan`, t => {
      const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-target-storage-"));
      t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
      const target = path.join(cwd, "private-target");
      fs.mkdirSync(target);
      fs.writeFileSync(path.join(target, "keep.txt"), "existing bytes");
      const preload = path.join(cwd, "mock.cjs");
      fs.writeFileSync(preload, `
        const fs = require("node:fs");
        const original = fs.statSync;
        fs.statSync = function (file, ...args) {
          if (file === ${JSON.stringify(target)}) {
            throw Object.assign(new Error("private OS detail " + file), {code: ${JSON.stringify(code)}});
          }
          return original.call(this, file, ...args);
        };
      `);
      const cli = fileURLToPath(new URL("../src/" + entry, import.meta.url));
      const result = spawnSync(process.execPath, ["--require", preload, cli, ...extra,
        target, "--output", "report.json"], { cwd, encoding: "utf8", timeout: 10000 });
      assert.ifError(result.error);
      assert.equal(result.signal, null);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr, prefix + ": " + diagnostic + "\n");
      assert.equal(fs.existsSync(path.join(cwd, "report.json")), false);
      assert.deepEqual(fs.readdirSync(target), ["keep.txt"]);
      assert.equal(fs.readFileSync(path.join(target, "keep.txt"), "utf8"), "existing bytes");
    });
  }
}
