import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function run(args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: "utf8",
    timeout: 10000
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function help(args) {
  const result = run(args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  return result.stdout;
}

test("top-level review help without arguments or with a help option lists both commands", () => {
  const text = help([]);
  assert.match(text, /veyrost-review snapshot \[DIRECTORY\]/);
  assert.match(text, /veyrost-review compare BEFORE\.json AFTER\.json/);
  assert.match(text, /--version.*standalone option/);
  for (const flag of ["--help", "-h"]) assert.equal(help([flag]), text);
});

test("snapshot help explains capture options and exit codes without compare flags", () => {
  const text = help(["snapshot", "--help"]);
  assert.equal(help(["snapshot", "-h"]), text);
  assert.match(text, /veyrost-review snapshot \[DIRECTORY\] --output FILE/);
  assert.match(text, /--output FILE, -o/);
  assert.match(text, /--config FILE/);
  assert.match(text, /outside the scanned directory/i);
  assert.match(text, /^  4 .*incomplete/im);
  assert.doesNotMatch(text, /--format|--fail-on|^  1 /m);
});

test("compare help explains review options and exit codes without snapshot flags", () => {
  const text = help(["compare", "--help"]);
  assert.equal(help(["compare", "-h"]), text);
  assert.match(text, /veyrost-review compare BEFORE\.json AFTER\.json/);
  assert.match(text, /--output FILE, -o/);
  assert.match(text, /--format TYPE/);
  assert.match(text, /--fail-on LEVEL/);
  assert.match(text, /^  1 .*threshold/im);
  assert.match(text, /^  4 .*incomplete/im);
  assert.doesNotMatch(text, /--config|snapshot \[DIRECTORY\]/);
});

test("option separator still makes --help a positional path instead of a help request", () => {
  const result = run(["snapshot", "--", "--help"]);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /snapshot requires --output FILE/);
});
