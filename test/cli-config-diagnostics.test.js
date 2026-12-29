import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const privateMarker = "fixture-private-value";
const commands = [
  {name:"scanner", args:["src/cli.js"], prefix:"VEYROST-DEVKIT"},
  {name:"snapshot", args:["src/review-cli.js","snapshot"], prefix:"VEYROST REVIEW"}
];
const cases = [
  {name:"missing", contents:null, message:"Configuration file is unavailable. Relative --config paths are resolved from the target directory; use an absolute path for a file elsewhere."},
  {name:"malformed", contents:`{"limit": ${privateMarker}`, message:"Configuration is not valid JSON."},
  {name:"oversized", contents:" ".repeat(65537), message:"Configuration exceeds the 65536-byte limit."},
  {name:"invalid-utf8", contents:Buffer.from([0xff,0x7b,0x7d]),
    message:"Configuration is not valid UTF-8. Save it as UTF-8 JSON text."},
  {name:"nul-byte", contents:Buffer.concat([Buffer.from(privateMarker),Buffer.from([0])]),
    message:"Configuration contains a NUL byte. Save it as UTF-8 JSON text."},
  {name:"invalid-value", contents:JSON.stringify({maxFiles:privateMarker}),
    message:"maxFiles must be an integer between 1 and 100000."},
  {name:"unknown-key", contents:JSON.stringify({[privateMarker]:true}),
    message:"Unsupported configuration option."}
];

for (const {name, args, prefix} of commands) {
  test(name+" identifies configuration problems without revealing paths or values", (t) => {
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-cli-"));
    t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
    const project = path.join(cwd, "project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "README.md"), "# Example\n");
    const [module, ...command] = args;
    const cli = fileURLToPath(new URL("../"+module, import.meta.url));
    const artifact = path.join(cwd, "report.json");
    const run = (...options) => spawnSync(process.execPath,
      [cli, ...command, "project", "--output", "report.json", ...options],
      {cwd, encoding:"utf8", timeout:10000});
    for (const entry of cases) {
      const filename = privateMarker+"-"+entry.name+".json";
      if (entry.contents !== null) fs.writeFileSync(path.join(project, filename), entry.contents);
      const result = run("--config", filename);
      assert.ifError(result.error);
      assert.equal(result.status, 2, result.stderr);
      assert.equal(result.stderr, prefix+": "+entry.message+"\n", entry.name);
      assert.equal(result.stdout, "");
      assert.equal(fs.existsSync(artifact), false);
      if (Buffer.isBuffer(entry.contents)) {
        // The scanner must not treat an intentionally binary fixture as complete text coverage.
        assert.deepEqual(fs.readFileSync(path.join(project, filename)), entry.contents);
        fs.unlinkSync(path.join(project, filename));
      }
    }
    const callerConfig = path.join(cwd, "caller-only.json");
    fs.writeFileSync(callerConfig, JSON.stringify({maxFiles: 100}));
    const unresolved = run("--config", "caller-only.json");
    assert.equal(unresolved.status, 2);
    assert.match(unresolved.stderr, /Relative --config paths are resolved from the target directory/);
    assert.doesNotMatch(unresolved.stderr, /caller-only/);
    assert.equal(fs.existsSync(artifact), false);
    const absolute = run("--config", callerConfig);
    assert.equal(absolute.status, 0, absolute.stderr);
    assert.ok(fs.existsSync(artifact));
    fs.unlinkSync(artifact);
    assert.equal(fs.readFileSync(callerConfig, "utf8"), JSON.stringify({maxFiles: 100}));

    // A missing implicit config remains valid; no override is required.
    const result = run();
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(fs.existsSync(artifact), true);
  });
}
