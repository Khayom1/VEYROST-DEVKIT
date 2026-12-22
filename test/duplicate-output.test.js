import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const cases = [
  ["two long options", ["--output", "first.json", "--output=second.json"]],
  ["short then long", ["-o=first.json", "--output", "second.json"]],
  ["long then short", ["--output=first.json", "-o", "second.json"]],
  ["same path twice", ["-o", "first.json", "-o=first.json"]]
];

for (const [name, args] of cases) {
  test("scanner rejects duplicate output destinations: " + name, (t) => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-duplicate-output-"));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    fs.mkdirSync(path.join(cwd, "project"));
    fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Local fixture\n");

    const result = spawnSync(process.execPath, [cli, "project", "--json", ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.equal(result.error, undefined);
    assert.deepEqual({
      status: result.status,
      first: fs.existsSync(path.join(cwd, "first.json")),
      second: fs.existsSync(path.join(cwd, "second.json"))
    }, { status: 2, first: false, second: false });
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "VEYROST-DEVKIT: Specify the output file only once (use --output or -o).\n");
  });
}
