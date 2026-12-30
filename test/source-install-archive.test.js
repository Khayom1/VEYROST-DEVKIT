import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const script = path.join(root, "scripts", "source-install-smoke.mjs");

// Exercise the actual source-install command without contacting codeload or npm.
// The workflow itself uses a POSIX launcher and Python's standard-library tar reader.
test("source-install accepts matching package contents and rejects missing or changed shipped files offline", { timeout: 300000 }, t => {
  if (process.platform === "win32") {
    t.skip("source-install smoke uses POSIX launchers");
    return;
  }
  for (const command of ["git", "python3", "npm"]) {
    const probe = spawnSync(command, ["--version"], { encoding: "utf8", timeout: 10000 });
    if (probe.error?.code === "ENOENT") {
      t.skip(command + " is unavailable");
      return;
    }
    assert.ifError(probe.error);
    assert.equal(probe.status, 0, probe.stderr);
  }
  const commit = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" });
  if (commit.status !== 0) {
    t.skip("source-install smoke requires a Git checkout");
    return;
  }
  const sha = commit.stdout.trim();
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-source-fixture-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const archive = path.join(dir, "source.tar");
  const complete = path.join(dir, "complete.tar.gz");
  const omitted = path.join(dir, "omitted.tar.gz");
  const changed = path.join(dir, "changed.tar.gz");
  const preload = path.join(dir, "mock.cjs");
  const prefix = "VEYROST-DEVKIT-" + sha + "/";
  const prepared = spawnSync("git", ["archive", "--format=tar", "--prefix=" + prefix, "--output=" + archive, sha], {
    cwd: root, encoding: "utf8", timeout: 30000
  });
  assert.ifError(prepared.error);
  assert.equal(prepared.status, 0, prepared.stderr);
  // Use the shipped scoring guide: removing it must not change the CLI fixture
  // itself, while a changed guide must fail the content comparison.
  const build = spawnSync("python3", ["-I", "-c", String.raw`
import io, sys, tarfile
source, prefix, complete, omitted, changed = sys.argv[1:]
target = prefix + "docs/scoring.md"
for dest, variant in ((complete, "complete"), (omitted, "omitted"), (changed, "changed")):
    found = False
    with tarfile.open(source, "r:") as incoming, tarfile.open(dest, "w:gz") as output:
        for entry in incoming:
            data = incoming.extractfile(entry) if entry.isfile() else None
            if entry.name == target:
                found = True
                if variant == "omitted":
                    continue
                if variant == "changed":
                    content = data.read() + b"\nLocal fixture change.\n"
                    entry.size = len(content)
                    data = io.BytesIO(content)
            output.addfile(entry, data)
    assert found, "fixture guide must exist"
`, archive, prefix, complete, omitted, changed], { encoding: "utf8", timeout: 30000 });
  assert.ifError(build.error);
  assert.equal(build.status, 0, build.stderr);
  fs.writeFileSync(preload, `
const fs = require("node:fs");
const path = require("node:path");
const child = require("node:child_process");
const {syncBuiltinESMExports} = require("node:module");
const spawn = child.spawnSync;
child.spawnSync = function(command, args, options) {
  const result = spawn(command, args, options);
  if (process.env.LOCAL_FIXTURE_INSTALL_CHANGE && command === "npm" &&
      args[0] === "install" && result.status === 0) {
    const consumer = args[args.indexOf("--prefix") + 1];
    const temp = path.dirname(consumer);
    if (path.basename(consumer) !== "consumer" ||
        path.dirname(temp) !== fs.realpathSync(process.env.TMPDIR) ||
        !path.basename(temp).startsWith("veyrost-source-install-")) {
      throw new Error("Unexpected disposable installation location");
    }
    const guide = path.join(consumer, "node_modules", "veyrost-devkit", "docs", "scoring.md");
    if (process.env.LOCAL_FIXTURE_INSTALL_CHANGE === "missing") fs.unlinkSync(guide);
    else fs.appendFileSync(guide, "fixture-only changed installed guide");
  }
  return result;
};
syncBuiltinESMExports();
globalThis.fetch = async (url, options) => {
  if (url !== "https://codeload.github.com/Khayom1/VEYROST-DEVKIT/tar.gz/" + process.env.DEVKIT_SOURCE_SHA ||
      options.redirect !== "error") throw new Error("Unexpected fixture request");
  return new Response(fs.readFileSync(process.env.LOCAL_MOCK_ARCHIVE), {status: 200});
};
`);
  const run = (fixture, installedChange = "") => spawnSync(process.execPath, ["--require", preload, script], {
    cwd: root, env: { ...process.env, DEVKIT_SOURCE_SHA: sha, LOCAL_MOCK_ARCHIVE: fixture,
      LOCAL_FIXTURE_INSTALL_CHANGE: installedChange, TMPDIR: dir, TMP: dir, TEMP: dir },
    encoding: "utf8", timeout: 60000, maxBuffer: 2 * 1024 * 1024
  });
  const good = run(complete);
  assert.ifError(good.error);
  assert.equal(good.status, 0, good.stderr);
  const line = good.stdout.split("\n").find(value => value.startsWith("SOURCE_INSTALL_RESULT "));
  assert.ok(line, good.stdout);
  const receipt = JSON.parse(line.slice("SOURCE_INSTALL_RESULT ".length));
  assert.equal(receipt.status, "passed");
  assert.equal(receipt.sourceCommit, sha);
  assert.equal(receipt.packagePathSetMatched, true);
  assert.equal(receipt.installedPackageFilesMatched, receipt.package.files);
  assert.ok(receipt.installedPackageFilesMatched > 0);
  assert.equal(receipt.installedVersionCommands, 2);
  assert.equal(receipt.cleanComparisons, 1);
  for (const [fixture, reason] of [
    [omitted, /public archive and checked-out commit must include the same package paths/],
    [changed, /public archive package input must match the checked-out commit: docs\/scoring\.md/]
  ]) {
    const failure = run(fixture);
    assert.ifError(failure.error);
    assert.equal(failure.signal, null);
    assert.equal(failure.status, 1, failure.stderr);
    assert.match(failure.stderr, reason);
    assert.doesNotMatch(failure.stdout, /SOURCE_INSTALL_RESULT/);
  }
  // Keep the public and checkout files identical; only the disposable
  // consumer install is corrupted after a successful offline npm install.
  for (const [change, reason] of [
    ["missing", /installed package is missing: docs\/scoring\.md/],
    ["changed", /installed package content must match the public source: docs\/scoring\.md/]
  ]) {
    const failure = run(complete, change);
    assert.ifError(failure.error);
    assert.equal(failure.signal, null);
    assert.equal(failure.status, 1, failure.stderr);
    assert.match(failure.stderr, reason);
    assert.doesNotMatch(failure.stdout, /SOURCE_INSTALL_RESULT/);
  }
});
