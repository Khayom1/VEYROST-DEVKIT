import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function run(cwd, args) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

async function closedStdout(cwd, args) {
  // Start the actual CLI only after the downstream read end has closed.
  const wrapper = [
    'import { pathToFileURL } from "node:url";',
    "for await (const chunk of process.stdin) { if (chunk.length) break; }",
    "await import(pathToFileURL(process.argv[1]));"
  ].join("\n");
  const child = spawn(process.execPath, ["--input-type=module", "-e", wrapper, "--", cli, ...args], {
    cwd, stdio: ["pipe", "pipe", "pipe"], timeout: 10000
  });
  child.stdin.on("error", () => {});
  child.stderr.setEncoding("utf8");
  let stderr = "";
  child.stderr.on("data", chunk => { stderr += chunk; });
  const completed = once(child, "close");
  const pipeClosed = once(child.stdout, "close");
  child.stdout.destroy();
  await pipeClosed;
  child.stdin.end("start");
  const [code, signal] = await completed;
  return { code, signal, stderr };
}

test("a closed review stdout preserves incomplete evidence status", {
  skip: process.platform === "win32" && "closed stdout error codes differ on Windows"
}, async t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-pipe-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cwd, "project"));
  fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Garden\n");
  fs.writeFileSync(path.join(cwd, "project", "notes.md"), "Planting notes.\n");

  const complete = run(cwd, ["snapshot", "project", "-o", "complete.json"]);
  assert.equal(complete.status, 0, complete.stderr);
  fs.writeFileSync(path.join(cwd, "project", "veyrost.config.json"), '{"maxFiles":1}');
  const incomplete = run(cwd, ["snapshot", "project", "-o", "partial.json"]);
  assert.equal(incomplete.status, 4, incomplete.stderr);

  await t.test("snapshot still saves incomplete evidence and exits 4", async () => {
    const args = ["snapshot", "project", "-o", "piped-partial.json"];
    assert.deepEqual(await closedStdout(cwd, args), { code: 4, signal: null, stderr: "" });
    const saved = JSON.parse(fs.readFileSync(path.join(cwd, "piped-partial.json"), "utf8"));
    assert.equal(saved.report.coverage.complete, false);
  });
  await t.test("comparison keeps exit 4", async () => {
    const args = ["compare", "partial.json", "partial.json", "--format", "json", "--fail-on", "none"];
    assert.equal(run(cwd, args).status, 4);
    assert.deepEqual(await closedStdout(cwd, args), { code: 4, signal: null, stderr: "" });
  });
  await t.test("otherwise successful comparison exits 1", async () => {
    const args = ["compare", "complete.json", "complete.json", "--format", "json"];
    assert.equal(run(cwd, args).status, 0);
    assert.deepEqual(await closedStdout(cwd, args), { code: 1, signal: null, stderr: "" });
  });
});
