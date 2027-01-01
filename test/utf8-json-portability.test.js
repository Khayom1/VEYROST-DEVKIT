import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const encodings = [
  ["lf", "\n", false],
  ["crlf", "\r\n", false],
  ["bom-lf", "\n", true],
  ["bom-crlf", "\r\n", true]
];
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-json-portability-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function putJson(file, object, lineEnding, bom) {
  const text = JSON.stringify(object, null, 2) + "\n";
  const bytes = Buffer.concat([
    bom ? Buffer.from([0xef, 0xbb, 0xbf]) : Buffer.alloc(0),
    Buffer.from(text.replaceAll("\n", lineEnding), "utf8")
  ]);
  fs.writeFileSync(file, bytes);
  return bytes;
}
function run(cwd, entry, code, ...args) {
  const result = spawnSync(process.execPath, [entry, ...args], {
    cwd, encoding: "utf8", timeout: 15000
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, code, result.stderr || result.stdout);
  assert.equal(result.stderr, "");
  return result.stdout;
}

test("UTF-8 configuration editor variants preserve effective scanner and snapshot policy", t => {
  const root = fixture(t);
  const project = path.join(root, "garden");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Garden notes\n");
  fs.writeFileSync(path.join(project, "боғ.txt"), "Local garden fixture\n");
  const policy = { maxFiles: 12, failOn: "none", ignorePatterns: ["боғ.txt"] };
  let fingerprint;
  for (const [name, eol, bom] of encodings) {
    for (const implicit of [true, false]) {
      const local = path.join(project, "veyrost.config.json");
      const config = implicit ? local : path.join(root, "policy.json");
      if (fs.existsSync(local)) fs.unlinkSync(local);
      const bytes = putJson(config, policy, eol, bom);
      const flags = implicit ? [] : ["--config", config];
      const output = path.join(root, `${name}-${implicit}.json`);
      const scan = JSON.parse(run(root, scanner, 0, project, ...flags, "--json"));
      run(root, review, 0, "snapshot", project, ...flags, "--output", output);
      const snapshot = JSON.parse(fs.readFileSync(output, "utf8"));
      for (const { coverage } of [scan, snapshot.report]) {
        assert.equal(coverage.complete, true);
        assert.equal(coverage.limits.maxFiles, 12);
        fingerprint ??= coverage.policyFingerprint;
        assert.equal(coverage.policyFingerprint, fingerprint);
      }
      assert.deepEqual(fs.readFileSync(config), bytes);
    }
  }
});

test("saved UTF-8 snapshot editor variants preserve inspection and comparison evidence", t => {
  const root = fixture(t);
  const beforeProject = path.join(root, "before");
  const afterProject = path.join(root, "after");
  for (const project of [beforeProject, afterProject]) {
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "README.md"), "# Боғ / Garden notes\n");
    fs.writeFileSync(path.join(project, "боғ.txt"), "Garden note\n");
  }
  fs.writeFileSync(path.join(beforeProject, "CONTRIBUTING.md"), "# Contributing\n");
  const config = path.join(root, "policy.json");
  fs.writeFileSync(config, '{"failOn":"none"}');
  const before = path.join(root, "before.json"), after = path.join(root, "after.json");
  run(root, review, 0, "snapshot", beforeProject, "--config", config, "--output", before);
  run(root, review, 0, "snapshot", afterProject, "--config", config, "--output", after);
  const originalBefore = fs.readFileSync(before), originalAfter = fs.readFileSync(after);
  const snapshot = JSON.parse(originalAfter.toString("utf8"));
  const reference = new Map();
  for (const [name, eol, bom] of encodings) {
    const selected = path.join(root, name + ".json");
    const bytes = putJson(selected, snapshot, eol, bom);
    const cases = [
      ["inspect", 0, ["inspect", selected, "--format", "json"]],
      ["compare", 1, ["compare", before, selected, "--format", "json", "--fail-on", "info"]],
      ["summary", 1, ["compare", before, selected, "--format", "summary-json", "--fail-on", "info"]]
    ];
    for (const [key, code, args] of cases) {
      const result = JSON.parse(run(root, review, code, ...args));
      if (key === "compare") {
        assert.equal(result.comparable, true);
        assert.deepEqual(result.gate, { threshold: "info", failedFindings: 1 });
      }
      if (!reference.has(key)) reference.set(key, result);
      assert.deepEqual(result, reference.get(key));
      assert.deepEqual(fs.readFileSync(selected), bytes);
      assert.deepEqual(fs.readFileSync(before), originalBefore);
      assert.deepEqual(fs.readFileSync(after), originalAfter);
    }
  }
});
