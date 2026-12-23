import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
function withFixture(run) {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-format-"));
  try {
    fs.mkdirSync(path.join(cwd, "project"));
    fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Local format fixture\n");
    run(cwd);
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
}
function invoke(cwd, ...args) {
  return spawnSync(process.execPath, [cli, "./project", ...args], { cwd, encoding: "utf8" });
}

test("conflicting report formats are rejected before creating any artifact", () => withFixture(cwd => {
  for (const flags of [
    ["--format", "markdown", "--json"],
    ["--json", "--format=html"],
    ["--format=svg", "--format", "json"]
  ]) {
    const result = invoke(cwd, ...flags, "--output", "./report");
    assert.equal(result.status, 2, JSON.stringify(flags));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Choose one report format/);
    assert.equal(fs.existsSync(path.join(cwd, "report")), false);
  }
}));

test("a later valid format cannot hide an unsupported format", () => withFixture(cwd => {
  const result = invoke(cwd, "--format", "plain", "--json");
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Unsupported format\. Use --help for report formats/);
  assert.doesNotMatch(result.stderr, /plain/);
}));

test("equivalent format spellings still agree", () => withFixture(cwd => {
  const json = invoke(cwd, "--json", "--format=json");
  assert.equal(json.status, 0);
  assert.doesNotThrow(() => JSON.parse(json.stdout));
  const markdown = invoke(cwd, "--format=markdown", "--format", "md");
  assert.equal(markdown.status, 0);
  assert.match(markdown.stdout, /^# /);
  const terminal = invoke(cwd, "--format", "text", "--format=terminal");
  assert.equal(terminal.status, 0);
  assert.match(terminal.stdout, /VEYROST/);
}));
