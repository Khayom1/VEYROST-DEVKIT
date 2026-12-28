import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("a directory selected as an output gets a filename hint rather than an overwrite hint", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-directory-output-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const dir = "private-artifact-folder";
  fs.mkdirSync(path.join(cwd, "project"));
  fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Local fixture\n");
  fs.mkdirSync(path.join(cwd, dir));
  fs.writeFileSync(path.join(cwd, dir, "keep.txt"), "already present");
  for (const [cli, args] of [
    [scan, ["project", "--json"]],
    [review, ["snapshot", "project"]],
    [review, ["inspect", "missing.json", "--json"]],
    [review, ["compare", "missing-a.json", "missing-b.json", "--json"]]
  ]) {
    const r = spawnSync(process.execPath, [cli, ...args, "--output", dir],
      {cwd, encoding:"utf8", timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status, 2);
    assert.equal(r.stdout, "");
    assert.match(r.stderr, /Output is an existing directory. Choose a new filename in an allowed output directory/);
    assert.doesNotMatch(r.stderr, /private-artifact-folder|missing-a|missing-b|missing.json/);
    assert.deepEqual(fs.readdirSync(path.join(cwd, dir)), ["keep.txt"]);
    assert.equal(fs.readFileSync(path.join(cwd, dir, "keep.txt"), "utf8"), "already present");
  }
});
