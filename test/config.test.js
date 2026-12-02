import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defaultConfig, validateConfig, loadConfig } from "../src/config.js";
test("default configuration is safe and bounded",()=>{
  const config=defaultConfig();
  assert.equal(config.maxFiles,5000);
  assert.ok(config.excludedDirectories.includes("node_modules"));
  assert.equal(config.failOn,"high");
});
test("configuration rejects unsafe scan limits and unsupported thresholds",()=>{
  assert.throws(()=>validateConfig({maxFiles:0}),/maxFiles/);
  assert.throws(()=>validateConfig({failOn:"urgent"}),/failOn/);
});
test("loadConfig reads a repository-local JSON configuration",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-config-"));
  fs.writeFileSync(path.join(root,"veyrost.config.json"),JSON.stringify({maxFiles:120,ignorePatterns:["vendor/**"]}));
  try {
    const config=loadConfig(root);
    assert.equal(config.maxFiles,120);
    assert.deepEqual(config.ignorePatterns,["vendor/**"]);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});


test("loadConfig rejects a default config symlink that escapes the repository root", { skip: process.platform === "win32" }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-config-root-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-config-outside-"));
  fs.writeFileSync(path.join(outside, "external.json"), JSON.stringify({ maxFiles: 1 }));
  fs.symlinkSync(path.join(outside, "external.json"), path.join(root, "veyrost.config.json"));
  try {
    assert.throws(() => loadConfig(root), /inside the target repository/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});
