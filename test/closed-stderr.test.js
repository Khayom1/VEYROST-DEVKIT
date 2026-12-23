import assert from "node:assert/strict";
import {spawn, spawnSync} from "node:child_process";
import {once} from "node:events";
import {fileURLToPath} from "node:url";
import test from "node:test";

const wrapper = [
  'import {pathToFileURL} from "node:url";',
  "for await (const chunk of process.stdin) { if (chunk.length) break; }",
  "await import(pathToFileURL(process.argv[1]));"
].join("\n");

async function runWithClosedStderr(cli, args) {
  const child = spawn(process.execPath, ["--input-type=module", "-e", wrapper, "--", cli, ...args], {
    stdio: ["pipe", "pipe", "pipe"], timeout: 10000
  });
  child.stdin.on("error", () => {});
  child.stdout.setEncoding("utf8");
  let stdout = "";
  child.stdout.on("data", chunk => { stdout += chunk; });
  const completed = once(child, "close");
  // Close the receiving end before the real entry point can write its error.
  const pipeClosed = once(child.stderr, "close");
  child.stderr.destroy();
  await pipeClosed;
  child.stdin.end("start");
  const [code, signal] = await completed;
  return {code, signal, stdout};
}

const cases = [
  ["scanner", "../src/cli.js", ["--unknown"]],
  ["snapshot", "../src/review-cli.js", ["snapshot", "--unknown"]],
  ["compare", "../src/review-cli.js", ["compare", "--unknown"]]
];

for (const [name, uri, args] of cases) {
  test(name+" preserves exit 2 when a diagnostic's stderr reader closes", {
    skip: process.platform === "win32" && "closed pipe error codes differ on Windows"
  }, async () => {
    const cli = fileURLToPath(new URL(uri, import.meta.url));
    const normal = spawnSync(process.execPath, [cli, ...args], {encoding:"utf8", timeout:10000});
    assert.ifError(normal.error);
    assert.equal(normal.status, 2, normal.stderr);
    assert.equal(normal.stdout, "");
    assert.notEqual(normal.stderr, "");
    assert.deepEqual(await runWithClosedStderr(cli, args), {code:2, signal:null, stdout:""});
  });
}
