import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import { describeConfigError, loadConfig } from "../src/config.js";

test("configuration metadata failures provide bounded recovery guidance", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-config-path-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const cases = [
    ["ENOTDIR", "A component of the configuration path is not a directory. Check the path."],
    ["ENAMETOOLONG", "Configuration path is too long for the operating system. Use a shorter path."],
    ["EACCES", "Configuration file access was denied. Check that you have permission to read it."],
    ["EPERM", "Configuration file access was denied. Check that you have permission to read it."],
    ["ELOOP", "Configuration path contains a symbolic-link loop. Choose a path without a loop."],
    ["EIO", "Configuration file is unavailable."]
  ];
  const original = fs.lstatSync;
  for (const [code, expected] of cases) {
    const selected = path.join(root, "fixture.json");
    const mock = t.mock.method(fs, "lstatSync", (target, ...args) => {
      if (target === selected) throw Object.assign(new Error("private fixture: " + selected), {code});
      return original(target, ...args);
    });
    try {
      assert.throws(() => loadConfig(root, "fixture.json"), e => describeConfigError(e) === expected);
    } finally { mock.mock.restore(); }
  }
});

for (const [module, extra, prefix] of [
  ["cli.js", [], "VEYROST-DEVKIT"], ["review-cli.js", ["snapshot"], "VEYROST REVIEW"]
]) {
  test(module + " refuses a config path beneath a file without publishing", t => {
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-path-cli-"));
    t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
    const project = path.join(cwd, "project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "private-fixture"), "unchanged");
    const filename = path.join("private-fixture", "config.json");
    let code;
    try { fs.lstatSync(path.join(project,filename)); } catch (e) { code=e.code; }
    if (code !== "ENOTDIR") return t.skip("platform does not classify this path as ENOTDIR");
    const cli = fileURLToPath(new URL("../src/"+module, import.meta.url));
    const result = spawnSync(process.execPath,[cli,...extra,"project","--config",filename,"--output","report.json"],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,2);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,prefix+": A component of the configuration path is not a directory. Check the path.\n");
    assert.equal(fs.existsSync(path.join(cwd,"report.json")),false);
    assert.equal(fs.readFileSync(path.join(project,"private-fixture"),"utf8"),"unchanged");
  });
}
