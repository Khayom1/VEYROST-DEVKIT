import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("saving an incomplete comparison preserves its full report and exit code", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-saved-comparison-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "project"));
  fs.mkdirSync(path.join(root, "artifacts"));
  fs.writeFileSync(path.join(root, "project", "README.md"), "# Garden log\n\nNotes on local plants.\n");
  fs.writeFileSync(path.join(root, "project", "greeting.txt"), "Салом!\n");
  fs.writeFileSync(path.join(root, "one-file.json"), JSON.stringify({ maxFiles: 1 }));

  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  }

  const before = "artifacts/before.json";
  const after = "artifacts/after.json";
  run(0, "snapshot", "project", "--output", before);
  run(4, "snapshot", "project", "--config", "../one-file.json", "--output", after);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, after), "utf8")).report.coverage.complete, false);

  const compare = ["compare", before, after, "--fail-on", "none"];
  for (const [format, extension] of [["json", "json"], ["markdown", "md"], ["html", "html"]]) {
    const args = [...compare, "--format", format];
    const streamed = run(4, ...args);
    const destination = "artifacts/review." + extension;
    assert.match(run(4, ...args, "--output", destination), /^Review written to [^\r\n]+\r?\n$/);
    assert.equal(fs.readFileSync(path.join(root, destination), "utf8"), streamed);
    if (format === "json") {
      const result = JSON.parse(streamed);
      assert.equal(result.exitCode, 4);
      assert.equal(result.comparable, false);
      assert.deepEqual(result.gate, { threshold: "none", failedFindings: 0 });
      assert.equal(result.after.coverage.complete, false);
    } else {
      assert.match(streamed, /provisional/i);
      assert.match(streamed, format === "markdown" ? /MAX\\_FILES/ : /MAX_FILES/);
    }
  }
});
