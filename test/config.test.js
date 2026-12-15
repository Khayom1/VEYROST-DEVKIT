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

test("configuration rejects malformed shapes, unknown keys and every excessive limit",()=>{
  for(const value of [null,[],true,"x",7]) assert.throws(()=>validateConfig(value),/object/);
  assert.throws(()=>validateConfig({maxFiels:2}),/Unsupported/);
  for(const key of ["maxFiles","maxFileBytes","maxTotalBytes","maxDirectories","maxEntries","maxDepth","maxFindings","maxIssues"]) {
    assert.throws(()=>validateConfig({[key]:Number.MAX_SAFE_INTEGER}),new RegExp(key));
    assert.throws(()=>validateConfig({[key]:1.5}),new RegExp(key));
    assert.throws(()=>validateConfig({[key]:-1}),new RegExp(key));
  }
  assert.equal(validateConfig({maxDepth:0}).maxDepth,0);
  assert.throws(()=>validateConfig({ignorePatterns:["bad\nline"]}),/ignorePatterns/);
  assert.throws(()=>validateConfig({excludedDirectories:["../outside"]}),/directory names/);
});
test("both default and explicit config files are bounded and parse errors contain no input",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-config-limit-"));
  const file=path.join(root,"veyrost.config.json");
  try {
    fs.writeFileSync(file," ".repeat(65537));
    assert.throws(()=>loadConfig(root),/65536-byte/);
    assert.throws(()=>loadConfig(root,file),/65536-byte/);
    const privateText=["ghp_","Z".repeat(32)].join("");
    fs.writeFileSync(file,'{"invalid":'+privateText+'}');
    for(const selected of [undefined,file]) {
      assert.throws(()=>loadConfig(root,selected),(error)=>error.message==="Configuration is not valid JSON."&&!error.message.includes(privateText));
    }
    fs.writeFileSync(file,Buffer.from([0xc3,0x28]));
    assert.throws(()=>loadConfig(root),/UTF-8/);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test("explicit configuration remains allowed outside the repository but cannot be a symlink",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-external-config-"));
  const outside=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-external-policy-"));
  const file=path.join(outside,"config.json");
  try {
    fs.writeFileSync(file,JSON.stringify({maxFiles:9}));
    assert.equal(loadConfig(root,file).maxFiles,9);
    if(process.platform!=="win32") {
      fs.symlinkSync(file,path.join(outside,"alias.json"));
      assert.throws(()=>loadConfig(root,path.join(outside,"alias.json")),/regular file/);
    }
  } finally {fs.rmSync(root,{recursive:true,force:true});fs.rmSync(outside,{recursive:true,force:true});}
});
