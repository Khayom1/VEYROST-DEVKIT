import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../src/", import.meta.url));

test("a different reviewing executable does not reconcile snapshots captured with different tool versions", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-tool-version-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local fixture\n");

  const sourceCli = path.join(source, "review-cli.js");
  const run = (cli, args, expected = 0) => {
    const result = spawnSync(process.execPath, [cli, ...args],
      { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  const currentVersion = run(sourceCli, ["--version"]).trim();
  const fixtureVersion = currentVersion === "0.0.0-fixture" ? "0.0.1-fixture" : "0.0.0-fixture";

  // A disposable source copy differs only in its displayed tool version.
  // Neither artifact has been edited or re-signed after capture.
  const variant = path.join(root, "version-fixture");
  fs.mkdirSync(variant);
  fs.writeFileSync(path.join(variant, "package.json"), '{"type":"module"}');
  fs.cpSync(source, path.join(variant, "src"), { recursive: true });
  const constants = path.join(variant, "src", "constants.js");
  const original = fs.readFileSync(constants, "utf8");
  const edited = original.replace(
    /export const TOOL_VERSION = "[^"]+";/,
    `export const TOOL_VERSION = "${fixtureVersion}";`
  );
  assert.notEqual(edited, original);
  fs.writeFileSync(constants, edited);
  const variantCli = path.join(variant, "src", "review-cli.js");
  assert.equal(run(variantCli, ["--version"]).trim(), fixtureVersion);

  run(sourceCli, ["snapshot", project, "--output", "before.json"]);
  run(variantCli, ["snapshot", project, "--output", "after.json"]);
  const before = JSON.parse(fs.readFileSync(path.join(root, "before.json"), "utf8"));
  const after = JSON.parse(fs.readFileSync(path.join(root, "after.json"), "utf8"));
  assert.equal(before.report.version, currentVersion);
  assert.equal(after.report.version, fixtureVersion);

  for (const cli of [sourceCli, variantCli]) {
    const result = JSON.parse(run(cli, ["compare", "before.json", "after.json",
      "--format", "json", "--fail-on", "none"], 4));
    assert.equal(result.comparable, false);
    assert.ok(result.reasons.includes("TOOL_VERSION_MISMATCH"));
    assert.equal(Object.hasOwn(result.before, "version"), false);
    assert.equal(Object.hasOwn(result.after, "version"), false);
  }
  // Preserve actual capture versions, not the reviewing executable's own version.
  for (const [left, right, leftVersion, rightVersion, expected] of [
    ["before.json", "after.json", currentVersion, fixtureVersion, 4],
    ["after.json", "before.json", fixtureVersion, currentVersion, 4],
    ["before.json", "before.json", currentVersion, currentVersion, 0]
  ]) {
    const args = ["compare", left, right, "--fail-on", "none", "--format"];
    for (const format of ["text", "markdown"]) {
      const output = run(sourceCli, [...args, format], expected);
      assert.ok(output.includes("Before snapshot tool version: " + leftVersion));
      assert.ok(output.includes("After snapshot tool version: " + rightVersion));
      assert.ok(!output.includes(root));
      assert.equal(output.includes("Capture both with the same version."), expected === 4);
    }
    const html = run(sourceCli, [...args, "html"], expected);
    assert.deepEqual([...html.matchAll(/class="snapshot-tool-version">([^<]+)<\/span>/g)].map(m => m[1]),
      [leftVersion, rightVersion]);
    for (const format of ["summary", "summary-json"]) {
      const output = run(sourceCli, [...args, format], expected);
      assert.ok(!output.includes(leftVersion));
      assert.ok(!output.includes(rightVersion));
    }
  }

});
