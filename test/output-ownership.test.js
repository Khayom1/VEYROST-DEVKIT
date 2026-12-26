import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeOutput, OutputError } from "../src/output.js";

function workspace(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-output-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, target: path.join(root, "result.txt") };
}

function interceptTemporaryOpen(t, hook) {
  const original = fs.openSync;
  fs.openSync = (name, ...args) => {
    if (typeof name === "string" && path.basename(name).startsWith(".veyrost-") &&
        typeof args[0] === "number" && (args[0] & fs.constants.O_EXCL)) {
      return hook(name, args, original);
    }
    return original(name, ...args);
  };
  t.after(() => { fs.openSync = original; });
}

test("exclusive-open collision preserves the pre-existing temporary file", (t) => {
  const { root, target } = workspace(t);
  let collision;
  interceptTemporaryOpen(t, (name, args, original) => {
    collision = name;
    fs.writeFileSync(name, "another writer's data", { flag: "wx" });
    return original(name, ...args);
  });
  assert.throws(() => writeOutput(target, "our report"), OutputError);
  assert.equal(fs.readFileSync(collision, "utf8"), "another writer's data");
  assert.equal(fs.existsSync(target), false);
  assert.deepEqual(fs.readdirSync(root), [path.basename(collision)]);
});

test("a replaced staging entry is not published or removed", (t) => {
  const { root, target } = workspace(t);
  let temporary;
  const moved = path.join(root, "original-staging.txt");
  interceptTemporaryOpen(t, (name, args, original) => {
    temporary = name;
    return original(name, ...args);
  });
  const original = fs.fsyncSync;
  fs.fsyncSync = (descriptor) => {
    original(descriptor);
    fs.renameSync(temporary, moved);
    fs.writeFileSync(temporary, "replacement data", { flag: "wx" });
  };
  t.after(() => { fs.fsyncSync = original; });
  assert.throws(() => writeOutput(target, "our report"), OutputError);
  assert.equal(fs.existsSync(target), false);
  assert.equal(fs.readFileSync(temporary, "utf8"), "replacement data");
  assert.equal(fs.readFileSync(moved, "utf8"), "our report");
});

test("cleanup preserves a replacement entry after successful publication", (t) => {
  const { root, target } = workspace(t);
  let temporary;
  const original = fs.linkSync;
  fs.linkSync = (from, to) => {
    original(from, to);
    temporary = from;
    fs.renameSync(from, path.join(root, "original-staging.txt"));
    fs.writeFileSync(from, "replacement data", { flag: "wx" });
  };
  t.after(() => { fs.linkSync = original; });
  assert.equal(writeOutput(target, "our report"), target);
  assert.equal(fs.readFileSync(target, "utf8"), "our report");
  assert.equal(fs.readFileSync(temporary, "utf8"), "replacement data");
});

test("normal publication and failure cleanup still remove only owned staging files", (t) => {
  const { root, target } = workspace(t);
  assert.equal(writeOutput(target, "original"), target);
  assert.equal(fs.readFileSync(target, "utf8"), "original");
  assert.throws(() => writeOutput(target, "overwrite"), OutputError);
  const next = path.join(root, "next.txt");
  const original = fs.linkSync;
  fs.linkSync = () => { throw Object.assign(new Error("simulated failure"), { code: "EIO" }); };
  t.after(() => { fs.linkSync = original; });
  assert.throws(() => writeOutput(next, "failed"), OutputError);
  assert.deepEqual(fs.readdirSync(root), ["result.txt"]);
  assert.equal(fs.readFileSync(target, "utf8"), "original");
});
