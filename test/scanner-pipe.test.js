import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));

async function closedStdout(cwd, args) {
  const child = spawn(process.execPath, [cli, ...args], {
    cwd, stdio: ["ignore", "pipe", "pipe"], timeout: 10000
  });
  child.stdout.destroy();
  child.stderr.setEncoding("utf8");
  let stderr = "";
  child.stderr.on("data", chunk => { stderr += chunk; });
  const [code, signal] = await once(child, "close");
  return { code, signal, stderr };
}

test("scanner stdout closes quietly for version and JSON", {
  skip: process.platform === "win32" && "closed stdout error codes differ on Windows"
}, async t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-pipe-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.writeFileSync(path.join(cwd, "README.md"), "# Local fixture\n");

  for (const args of [["--version"], ["--json"]]) {
    await t.test(args[0], async () => {
      assert.deepEqual(await closedStdout(cwd, args), { code: 1, signal: null, stderr: "" });
    });
  }
  await t.test("incomplete scan keeps exit 4", async () => {
    fs.writeFileSync(path.join(cwd, "notes.md"), "# Another local file\n");
    fs.writeFileSync(path.join(cwd, "veyrost.config.json"), '{"maxFiles":1}');
    assert.deepEqual(await closedStdout(cwd, ["--json"]), { code: 4, signal: null, stderr: "" });
  });
});
