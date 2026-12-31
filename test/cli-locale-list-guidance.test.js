import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("misplaced locale-list options point to the static chooser without touching project evidence", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-chooser-guidance-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  const run = (cli, args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {cwd, encoding:"utf8", timeout:10000});
    assert.ifError(result.error);
    return result;
  };
  fs.writeFileSync(path.join(cwd, "veyrost.config.json"), "fixture deliberately invalid");
  const before = fs.readdirSync(cwd);
  const cases = [
    [scan, ["--output", "unused.json"]],
    [review, []],
    [review, ["snapshot", "--output", "unused.json"]],
    [review, ["inspect", "missing.json"]],
    [review, ["compare", "missing-before.json", "missing-after.json"]]
  ];
  for (const [cli, args] of cases) {
    for (const option of ["--locales", "--locales=private-synthetic-value"]) {
      const result = run(cli, [...args, option]);
      assert.equal(result.status, 2, result.stderr);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /run veyrost-review guide --locales\./);
      if (cli === scan) assert.match(result.stderr, /--locale CODE with --format html/);
      assert.doesNotMatch(result.stderr, /private-synthetic|unused\.json|missing-|configuration/i);
    }
  }
  assert.deepEqual(fs.readdirSync(cwd), before);
  const help = run(scan, ["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /veyrost-review guide --locales/);
  const chooser = run(review, ["guide", "--locales"]);
  assert.equal(chooser.status, 0, chooser.stderr);
  assert.match(chooser.stdout, /tg \| Tajik \(Тоҷикӣ\)/);
  assert.deepEqual(fs.readdirSync(cwd), before);
});

test("locale-list spelling remains a literal directory after the option separator", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-literal-chooser-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.mkdirSync(path.join(cwd, "--locales"));
  fs.writeFileSync(path.join(cwd, "--locales", "README.md"), "# Fixture\n");
  const result = spawnSync(process.execPath, [scan, "--json", "--", "--locales"], {cwd, encoding:"utf8", timeout:10000});
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).summary.filesScanned, 1);
});
