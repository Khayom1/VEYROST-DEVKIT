import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { safeReadText, safeReadJson, isReadableFile } from "../src/fs-safe.js";
test("safe readers return fallbacks for missing or invalid files",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-fs-"));
  fs.writeFileSync(path.join(root,"good.json"),'{"ok":true}');
  fs.writeFileSync(path.join(root,"bad.json"),"{");
  fs.writeFileSync(path.join(root,"note.txt"),"hello");
  try {
    assert.equal(safeReadText(root,"note.txt"),"hello");
    assert.deepEqual(safeReadJson(root,"good.json"),{ok:true});
    assert.equal(safeReadJson(root,"bad.json"),null);
    assert.equal(safeReadText(root,"../outside","fallback"),"fallback");
    assert.equal(isReadableFile(path.join(root,"note.txt")),true);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});


test("safe readers reject symlinks that resolve outside the repository root", { skip: process.platform === "win32" }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-fs-root-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-fs-outside-"));
  fs.writeFileSync(path.join(outside, "secret.txt"), "outside content");
  fs.writeFileSync(path.join(outside, "secret.json"), '{"outside":true}');
  fs.symlinkSync(path.join(outside, "secret.txt"), path.join(root, "external.txt"));
  fs.symlinkSync(outside, path.join(root, "external-dir"), "dir");
  fs.symlinkSync(path.join(outside, "secret.json"), path.join(root, "external.json"));
  try {
    assert.equal(safeReadText(root, "external.txt", "blocked"), "blocked");
    assert.equal(safeReadText(root, "external-dir/secret.txt", "blocked"), "blocked");
    assert.equal(safeReadJson(root, "external.json"), null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test("safeReadText rejects symlinks even when their targets remain inside the repository root", { skip: process.platform === "win32" }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-fs-inside-"));
  fs.writeFileSync(path.join(root, "target.txt"), "inside content");
  fs.symlinkSync(path.join(root, "target.txt"), path.join(root, "alias.txt"));
  try {
    assert.equal(safeReadText(root, "alias.txt", "blocked"), "blocked");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
