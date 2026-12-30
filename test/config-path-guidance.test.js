import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import { describeConfigError, loadConfig } from "../src/config.js";

test("configuration metadata failures provide bounded recovery guidance", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-config-path-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const cases = [
    ["ENOTDIR", "A component of the configuration path is not a directory. Check the path."],
    ["ENAMETOOLONG", "Configuration path is too long for the operating system. Use a shorter path."],
    ["EACCES", "Configuration file access was denied. Check that you have permission to read it."],
    ["EPERM", "Configuration file access was denied. Check that you have permission to read it."],
    ["ELOOP", "Configuration path contains a symbolic-link loop. Choose a path without a loop."],
    ["EIO", "Configuration storage reported an I/O error. Restore access to the intended file before retrying."],
    ["ESTALE", "Configuration storage reported a stale file handle. Restore access to the intended file before retrying."],
    ["UNKNOWN", "Configuration file is unavailable."]
  ];
  const original = fs.lstatSync;
  for (const [code, expected] of cases) {
    const selected = path.join(root, "fixture.json");
    const mock = t.mock.method(fs, "lstatSync", (target, ...args) => {
      if (target === selected) throw Object.assign(new Error("private fixture: " + selected), {code});
      return original(target, ...args);
    });
    try {
      assert.throws(() => loadConfig(root, "fixture.json"), e => describeConfigError(e) === expected);
    } finally { mock.mock.restore(); }
  }
});

for (const [module, extra, prefix] of [
  ["cli.js", [], "VEYROST-DEVKIT"], ["review-cli.js", ["snapshot"], "VEYROST REVIEW"]
]) {
  test(module + " refuses a config path beneath a file without publishing", t => {
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-path-cli-"));
    t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
    const project = path.join(cwd, "project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "private-fixture"), "unchanged");
    const filename = path.join("private-fixture", "config.json");
    let code;
    try { fs.lstatSync(path.join(project,filename)); } catch (e) { code=e.code; }
    if (code !== "ENOTDIR") return t.skip("platform does not classify this path as ENOTDIR");
    const cli = fileURLToPath(new URL("../src/"+module, import.meta.url));
    const result = spawnSync(process.execPath,[cli,...extra,"project","--config",filename,"--output","report.json"],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,2);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,prefix+": A component of the configuration path is not a directory. Check the path.\n");
    assert.equal(fs.existsSync(path.join(cwd,"report.json")),false);
    assert.equal(fs.readFileSync(path.join(project,"private-fixture"),"utf8"),"unchanged");
  });
}

for (const [module, extra, prefix] of [
  ["cli.js", [], "VEYROST-DEVKIT"], ["review-cli.js", ["snapshot"], "VEYROST REVIEW"]
]) {
  test(module + " rejects a configuration that changes during its bounded read", t => {
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-changing-"));
    t.after(() => fs.rmSync(cwd,{recursive:true,force:true}));
    const project = path.join(cwd,"project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const selected = path.join(cwd,"fixture-private-config.json");
    const initial = '{"maxFiles":20}';
    fs.writeFileSync(selected,initial);
    const cli = new URL("../src/"+module,import.meta.url).href;
    const script = `
      import fs from "node:fs";
      const selected = ${JSON.stringify(selected)};
      const open = fs.openSync, read = fs.readSync;
      let selectedFd, changed = false;
      fs.openSync = (file,...args) => {
        const fd = open(file,...args);
        if (file === selected) selectedFd = fd;
        return fd;
      };
      fs.readSync = (fd,...args) => {
        const bytes = read(fd,...args);
        if (fd === selectedFd && !changed) {
          changed = true;
          fs.appendFileSync(selected," ");
        }
        return bytes;
      };
      process.argv = [process.execPath,${JSON.stringify(fileURLToPath(cli))},...${JSON.stringify(extra)},
        "project","--config",selected,"--output","report.json"];
      try { await import(${JSON.stringify(cli)}); }
      finally { fs.openSync = open; fs.readSync = read; }
    `;
    const result = spawnSync(process.execPath,["--input-type=module","-e",script],
      {cwd,encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,2,result.stderr);
    assert.equal(result.stdout,"");
    assert.equal(result.stderr,prefix+": Configuration changed while it was being read. Stop editing the file before retrying.\n");
    assert.equal(fs.existsSync(path.join(cwd,"report.json")),false);
    assert.equal(fs.readFileSync(selected,"utf8"),initial+" ");
  });
}

for (const [module, extra, prefix] of [
  ["cli.js", [], "VEYROST-DEVKIT"], ["review-cli.js", ["snapshot"], "VEYROST REVIEW"]
]) {
  test(module + " refuses a selected configuration that disappears before reading", t => {
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-missing-"));
    t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
    const project = path.join(cwd, "project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "README.md"), "# Local fixture\n");
    const cli = new URL("../src/" + module, import.meta.url).href;
    const artifact = path.join(cwd, "previous.json");
    const previous = '{"previous":"fixture"}\n';
    for (const implicit of [true, false]) {
      const selected = implicit ? path.join(project, "veyrost.config.json") :
        path.join(cwd, "fixture-private-config.json");
      fs.writeFileSync(selected, '{"maxFiles":20}');
      fs.writeFileSync(artifact, previous);
      const options = implicit ? [] : ["--config", selected];
      const script = `
        import fs from "node:fs";
        const selected = ${JSON.stringify(selected)};
        const original = fs.lstatSync;
        let removed = false;
        fs.lstatSync = (file, ...args) => {
          const stat = original(file, ...args);
          if (file === selected && !removed) {
            removed = true;
            fs.unlinkSync(selected);
          }
          return stat;
        };
        process.argv = [process.execPath, ${JSON.stringify(fileURLToPath(cli))},
          ...${JSON.stringify(extra)}, "project", ...${JSON.stringify(options)}, "--output", "report.json"];
        try { await import(${JSON.stringify(cli)}); }
        finally { fs.lstatSync = original; }
      `;
      const result = spawnSync(process.execPath, ["--input-type=module", "-e", script],
        {cwd, encoding:"utf8", timeout:10000});
      assert.ifError(result.error);
      assert.equal(result.status, 2, result.stderr);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr, prefix + ": Configuration disappeared before it could be read. Restore the file before retrying.\n");
      assert.equal(fs.existsSync(selected), false);
      assert.equal(fs.existsSync(path.join(cwd, "report.json")), false);
      assert.equal(fs.readFileSync(artifact, "utf8"), previous);
    }
  });
}

for (const [module, extra, prefix] of [
  ["cli.js", [], "VEYROST-DEVKIT"], ["review-cli.js", ["snapshot"], "VEYROST REVIEW"]
]) {
  test(module + " explains a configuration directory becoming unavailable after the read", t => {
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-config-source-"));
    t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
    const project = path.join(cwd, "project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "README.md"), "# Local fixture\n");
    const external = path.join(cwd, "external");
    fs.mkdirSync(external);
    const cli = new URL("../src/" + module, import.meta.url).href;
    for (const implicit of [true, false]) {
      const readRoot = implicit ? project : external;
      const selected = path.join(readRoot, implicit ? "veyrost.config.json" : "fixture-private.json");
      fs.writeFileSync(selected, '{"maxFiles":20}');
      const options = implicit ? [] : ["--config", selected];
      const script = `
        import fs from "node:fs";
        const selected = ${JSON.stringify(selected)}, readRoot = ${JSON.stringify(readRoot)};
        const open = fs.openSync, close = fs.closeSync, realpath = fs.realpathSync;
        let selectedFd, readClosed = false;
        fs.openSync = (file, ...args) => {
          const fd = open(file, ...args);
          if (file === selected) selectedFd = fd;
          return fd;
        };
        fs.closeSync = fd => {
          close(fd);
          if (fd === selectedFd) readClosed = true;
        };
        fs.realpathSync = (file, ...args) => {
          if (readClosed && file === readRoot) {
            const error = new Error("fixture-private-directory");
            error.code = "ENOENT";
            throw error;
          }
          return realpath(file, ...args);
        };
        fs.realpathSync.native = realpath.native;
        process.argv = [process.execPath, ${JSON.stringify(fileURLToPath(cli))},
          ...${JSON.stringify(extra)}, "project", ...${JSON.stringify(options)}, "--output", "report.json"];
        try { await import(${JSON.stringify(cli)}); }
        finally { fs.openSync = open; fs.closeSync = close; fs.realpathSync = realpath; }
      `;
      const result = spawnSync(process.execPath, ["--input-type=module", "-e", script],
        {cwd, encoding:"utf8", timeout:10000});
      assert.ifError(result.error);
      assert.equal(result.status, 2, result.stderr);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr, prefix + ": Configuration directory became unavailable after reading. Restore access before retrying.\n");
      assert.equal(fs.existsSync(path.join(cwd, "report.json")), false);
      assert.equal(fs.readFileSync(selected, "utf8"), '{"maxFiles":20}');
    }
  });
}
