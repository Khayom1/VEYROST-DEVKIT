import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const guide = fs.readFileSync(new URL("../docs/package-portability.md", import.meta.url), "utf8");
const readme = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8");

test("installation guide distinguishes command resolution from exact revision", () => {
  const section = guide.split("## Identify which installed command is running")[1].split("## ")[0];
  assert.match(readme, /docs\/package-portability\.md#identify-which-installed-command-is-running/);
  assert.match(section, /Equal version strings do not establish equal source revisions/);
  assert.match(section, /git rev-parse HEAD/);
  assert.match(section, /Get-Command veyrost-devkit, veyrost-review -All/);
  assert.match(section, /Neither version command performs a scan/);
  assert.match(section, /dirty working\s+tree may contain additional changes/);
  assert.match(section, /keep them private/);
});

test("documented POSIX commands resolve a selected launcher and print both versions", {skip: process.platform === "win32"}, (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-command-guide-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const bin = path.join(root, "local tools");
  fs.mkdirSync(bin);
  for (const [name, file] of [["veyrost-devkit", "cli.js"], ["veyrost-review", "review-cli.js"]]) {
    const cli = fileURLToPath(new URL("../src/" + file, import.meta.url));
    // Use actual entry points through symlink launchers, without a package install.
    fs.symlinkSync(cli, path.join(bin, name));
  }
  const commands = guide.split("## Identify which installed command is running")[1].match(/```sh\n([^]*?)```/)[1];
  const run = spawnSync("sh", ["-ec", commands], {
    cwd: root, env: {...process.env, PATH:bin + path.delimiter + process.env.PATH}, encoding:"utf8", timeout:30000
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  const [scanner, review, a, b] = run.stdout.trim().split("\n");
  assert.equal(scanner, path.join(bin, "veyrost-devkit"));
  assert.equal(review, path.join(bin, "veyrost-review"));
  assert.match(a, /^\d+\.\d+\.\d+$/);
  assert.equal(a,b);
  assert.deepEqual(fs.readdirSync(root), ["local tools"]);
});

test("package documentation distinguishes real archive delivery from offline fixture evidence", () => {
  const section = guide.split("## Distinguish package installation from public archive verification")[1].split("## ")[0];
  assert.match(section, /package-smoke\.mjs[\s\S]*without a network download/);
  assert.match(section, /source-install-smoke\.mjs[\s\S]*downloads a public archive/);
  assert.match(section, /DEVKIT_SOURCE_SHA.*match the checkout's HEAD/);
  assert.match(section, /canonical system temporary directory/);
  assert.match(section, /enables npm bin links[\s\S]*without changing the user's saved/);
  assert.match(section, /does not prove the live public archive was downloaded/);
  assert.match(section, /without relaxing the\s+scanner's refusal/);
});

test("source package documentation distinguishes matching path sets from matching individual bytes", () => {
  const section = guide.split("## Distinguish package installation from public archive verification")[1].split("## ")[0];
  assert.match(section, /same package paths as an offline dry run/);
  assert.match(section, /SHA-256 of every packaged input file/);
  assert.match(section, /omitted shipped guide fails the path-set check/);
  assert.match(section, /not a claim that unshipped\s+files or an entire archive are byte-identical/);
  assert.match(section, /installed launchers\s+must report the expected version/);
});
