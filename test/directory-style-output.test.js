import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function run(cli, args, cwd) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

test("directory-style output paths are rejected without creating report artifacts", (t) => {
  const rawRoot = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-output-suffix-"));
  t.after(() => fs.rmSync(rawRoot, { recursive: true, force: true }));
  const root = fs.realpathSync(rawRoot);
  const project = fs.mkdirSync(path.join(root, "project"), { recursive: true });
  fs.writeFileSync(path.join(project, "README.md"), "# Demo project\n");
  const captures = run(review, ["snapshot", project, "--output", "record.json"], root);
  assert.equal(captures.status, 0, captures.stderr);
  const flows = [
    ["scan", scanner, [project, "--json"]],
    ["snapshot", review, ["snapshot", project]],
    ["compare", review, ["compare", "record.json", "record.json", "--format", "json"]],
    ["inspect", review, ["inspect", "record.json", "--json"]]
  ];
  const endings = ["/", "/.", "/child/.."];
  if (path.sep === "\\") endings.push("\\", "\\.", "\\child\\..");
  for (const [name, cli, args] of flows) {
    for (const [index, suffix] of endings.entries()) {
      const filename = name + " artifact-" + index + ".json";
      const option = index % 2 === 0 ? ["--output", filename + suffix] : ["-o=" + filename + suffix];
      const result = run(cli, [...args, ...option], root);
      assert.equal(result.status, 2, name + " with " + JSON.stringify(suffix) +
        "; unexpectedly created normalized file: " + fs.existsSync(path.join(root, filename)));
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /Output must name a file, not a directory path\./);
      assert.equal(fs.existsSync(path.join(root, filename)), false);
    }
    for (const marker of [".", ".."]) {
      const result = run(cli, [...args, "--output", marker], root);
      assert.equal(result.status, 2, result.stderr);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /Output must name a file, not a directory path\./);
    }
    const filename = name + " actual..json";
    const good = run(cli, [...args, "--output", filename], root);
    assert.equal(good.status, 0, good.stderr);
    assert.equal(good.stderr, "");
    assert.ok(JSON.parse(fs.readFileSync(path.join(root, filename), "utf8")));
    if (path.sep !== "\\") {
      const backslashName = name + "\\";
      const backslash = run(cli, [...args, "--output", backslashName], root);
      assert.equal(backslash.status, 0, backslash.stderr);
      assert.ok(fs.statSync(path.join(root, backslashName)).isFile());
    }
  }
});
