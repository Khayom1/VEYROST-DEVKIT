import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const docs = fs.readFileSync(new URL("../docs/review.md", import.meta.url), "utf8");

test("documented POSIX review step preserves a saved gate under sh -e", {
  skip: !fs.existsSync("/bin/sh"),
}, (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost gate "));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  fs.symlinkSync(cli, path.join(bin, "veyrost-review"));
  const script = docs.split("\x60\x60\x60sh\n").map((block) => block.split("\x60\x60\x60")[0])
    .find((block) => block.startsWith("status=0\n"));
  assert.ok(script, "the shell step is present in the guide");

  function capture(project, output, expected, ...options) {
    const result = spawnSync(process.execPath, [cli, "snapshot", ".", "--output", output, ...options],
      { cwd: project, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, expected, result.stderr || result.stdout);
  }

  for (const [name, expected] of [["pass", 0], ["regression", 1], ["incomplete", 4], ["occupied", 2]]) {
    const project = path.join(root, name, "project");
    const artifacts = path.join(root, name, "review-artifacts");
    fs.mkdirSync(project, { recursive: true });
    fs.mkdirSync(artifacts);
    const readme = path.join(project, "README.md");
    const resultPath = path.join(artifacts, "review.json");
    const after = path.join(artifacts, "after.json");
    fs.writeFileSync(readme, [
      "# Local garden log",
      "Keep notes about each bed in the shared notebook. Record plantings, watering, and harvest observations.",
      "## Installation",
      "Copy the notebook examples into a local folder.",
      "## Usage",
      "Write the date before adding a short description.",
      "## License",
      "Use these fixture notes for local practice.",
      "",
    ].join("\n"));
    capture(project, path.join(artifacts, "before.json"), 0);
    if (name === "regression") {
      fs.writeFileSync(readme, "# Local garden log\n## Installation\n## Usage\n## License\n");
    }
    const budget = path.join(artifacts, "small-config.json");
    fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 16 }));
    capture(project, after, expected === 4 ? 4 : 0, ...(expected === 4 ? ["--config", budget] : []));
    if (expected === 2) fs.writeFileSync(resultPath, "Existing artifact\n");
    const result = spawnSync("/bin/sh", ["-e", "-c", script], {
      cwd: project, encoding: "utf8", timeout: 10000,
      env: { ...process.env, PATH: [bin, path.dirname(process.execPath), process.env.PATH].join(path.delimiter) },
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    assert.ok(result.stderr.endsWith("Review exit: " + expected + "\n"));
    const saved = fs.readFileSync(resultPath, "utf8");
    if (expected === 2) assert.equal(saved, "Existing artifact\n");
    else {
      assert.equal(JSON.parse(saved).exitCode, expected);
      assert.match(result.stdout, /^Review written to [^\r\n]+\r?\n$/);
    }
  }
});
