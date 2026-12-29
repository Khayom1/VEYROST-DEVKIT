import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const guide = fs.readFileSync(new URL("../docs/report-selection.md", import.meta.url), "utf8");

test("documented coverage count examples do not imply completeness from a ratio", t => {
  assert.match(guide, /These numbers are observations, not a success ratio/);
  assert.match(guide, /`coverage.counts.filesRead`, `coverage.counts.filesDiscovered`/);
  assert.match(guide, /equal read and enumerated\s+counts can still describe incomplete coverage/);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-coverage-docs-"));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  for (const [name, files] of [
    ["complete", {"README.md":"# Example\n", "asset.bin":Buffer.from([0,1])}],
    ["incomplete", {"README.md":Buffer.from([0xc3,0x28])}]
  ]) {
    const project = path.join(root, name);
    fs.mkdirSync(project);
    for (const [file, value] of Object.entries(files)) fs.writeFileSync(path.join(project, file), value);
  }
  const read = (name, status) => {
    const r = spawnSync(process.execPath, [scan, name, "--json"], {cwd:root, encoding:"utf8", timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status, status, r.stderr);
    return JSON.parse(r.stdout).coverage;
  };
  const complete = read("complete", 0);
  assert.equal(complete.complete, true);
  assert.equal(complete.counts.filesRead, 1);
  assert.equal(complete.counts.filesDiscovered, 2);
  assert.equal(complete.counts.unsupportedFiles, 1);
  const partial = read("incomplete", 4);
  assert.equal(partial.complete, false);
  assert.equal(partial.counts.filesRead, partial.counts.filesDiscovered);
  assert.equal(partial.counts.failedReads, 1);
  assert.ok(partial.issues.some(issue => issue.code === "INVALID_UTF8"));
});
