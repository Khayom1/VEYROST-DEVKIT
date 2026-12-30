import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cliRef = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
const reportGuide = fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("configuration recovery and recorded provenance distinguish current and older renderers",()=>{
  for(const diagnostic of ["A component of the configuration path is not a directory","Configuration path is too long",
    "Configuration file access was denied","Configuration path contains a symbolic-link loop"]) assert.ok(cliRef.includes(diagnostic));
  assert.match(cliRef,/returns exit 2 before a report or snapshot is\s+published/);
  assert.match(cliRef,/Older versions may say only that the configuration is unavailable/);
  assert.match(reportGuide,/missing, blank or non-string recorded version/);
  assert.match(reportGuide,/Earlier compact SVG scorecards with provenance required a short\s+version token/);
  assert.match(reportGuide,/longer snapshot-valid\s+version tokens on two footer lines/);
  assert.match(reportGuide,/recorded tool version, also present in the accessible description/);
  assert.match(reportGuide,/Invalid\s+or unsupported tokens remain `not available`/);
  assert.match(reportGuide,/older scorecards may omit\s+provenance entirely/);
  assert.match(reportGuide,/do not edit the old report/);
});
for(const [entry, extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" config recovery uses the intended valid file without changing a failed path",t=>{
    const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-config-guide-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    const project = path.join(cwd,"project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const ordinary = path.join(project,"ordinary.txt");
    fs.writeFileSync(ordinary,"fixture");
    fs.mkdirSync(path.join(project,"settings"));
    fs.writeFileSync(path.join(project,"settings","scan.json"),'{"maxFiles":20}');
    const cli = fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const run = (config,output)=>spawnSync(process.execPath,[cli,...extra,"project","--config",config,"--output",output],{cwd,encoding:"utf8",timeout:10000});
    const invalid=run(path.join("ordinary.txt","scan.json"),"failed.json");
    assert.ifError(invalid.error);
    assert.equal(invalid.status,2,invalid.stderr);
    assert.equal(invalid.stdout,"");
    assert.match(invalid.stderr,/configuration (path|file)/i);
    assert.doesNotMatch(invalid.stderr,/ordinary\.txt/);
    assert.equal(fs.existsSync(path.join(cwd,"failed.json")),false);
    const valid=run(path.join("settings","scan.json"),"recovered.json");
    assert.ifError(valid.error);
    assert.equal(valid.status,0,valid.stderr);
    assert.equal(valid.stderr,"");
    assert.ok(fs.statSync(path.join(cwd,"recovered.json")).size>0);
    assert.equal(fs.readFileSync(ordinary,"utf8"),"fixture");
    assert.equal(fs.readFileSync(path.join(project,"settings","scan.json"),"utf8"),'{"maxFiles":20}');
  });
}

test("encoding recovery guidance distinguishes UTF-8, NUL bytes and JSON syntax",()=>{
  assert.match(cliRef,/Configuration is not valid UTF-8\. Save it as UTF-8 JSON text\./);
  assert.match(cliRef,/Configuration contains a NUL byte\. Save it as UTF-8 JSON text\./);
  assert.match(cliRef,/Both encoding failures return exit 2 before producing a scan\s+or snapshot artifact/);
  assert.match(cliRef,/Preserve the original file, save the\s+corrected configuration separately/);
  assert.match(cliRef,/valid UTF-8 file can still contain malformed JSON or invalid settings/);
});

for(const [entry, extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" encoding recovery preserves the original and requires valid new JSON",t=>{
    const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-encoding-guide-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    const project=path.join(cwd,"project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const run=(config,output)=>spawnSync(process.execPath,[cli,...extra,"project","--config",config,"--output",output],{cwd,encoding:"utf8",timeout:10000});
    const fixtures=[
      ["invalid-encoding-private.json",Buffer.from([0xff,0x7b,0x7d])],
      ["nul-byte-private.json",Buffer.from([0x7b,0,0x7d,0])]
    ];
    for(const [name,contents] of fixtures) {
      const original=path.join(cwd,name);
      fs.writeFileSync(original,contents);
      const failure=run(original,"failed.json");
      assert.ifError(failure.error);
      assert.equal(failure.status,2,failure.stderr);
      assert.equal(failure.stdout,"");
      assert.match(failure.stderr,/UTF-8/);
      assert.ok(!failure.stderr.includes(name));
      assert.equal(fs.existsSync(path.join(cwd,"failed.json")),false);
      assert.deepEqual(fs.readFileSync(original),contents);
    }
    const recovered=path.join(cwd,"recovered-config.json");
    fs.writeFileSync(recovered,'{"maxFiles":20');
    const malformed=run(recovered,"malformed.json");
    assert.ifError(malformed.error);
    assert.equal(malformed.status,2,malformed.stderr);
    assert.match(malformed.stderr,/not valid JSON/);
    assert.equal(fs.existsSync(path.join(cwd,"malformed.json")),false);
    fs.writeFileSync(recovered,'{"maxFiles":20}');
    const valid=run(recovered,"recovered.json");
    assert.ifError(valid.error);
    assert.equal(valid.status,0,valid.stderr);
    assert.equal(valid.stderr,"");
    assert.ok(fs.statSync(path.join(cwd,"recovered.json")).size>0);
    for(const [name,contents] of fixtures) assert.deepEqual(fs.readFileSync(path.join(cwd,name)),contents);
  });
}

test("configuration file-type recovery preserves the refused object",()=>{
  for(const diagnostic of [
    "Configuration must be a regular file, not a directory or special file.",
    "Configuration must be a regular file, not a symbolic link.",
    "Configuration must be a regular file inside the target repository, not a symbolic link."
  ])assert.ok(cliRef.includes(diagnostic));
  assert.match(cliRef,/The refused directory or link is not read as JSON or\s+replaced/);
  assert.match(cliRef,/Do not remove a link or change filesystem permissions/);
});

for(const [entry, extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" accepts the deliberately selected regular file after refusal",t=>{
    const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-type-guide-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    const project=path.join(cwd,"project");
    const directory=path.join(cwd,"fixture-private-directory");
    fs.mkdirSync(project);fs.mkdirSync(directory);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const config=path.join(directory,"settings.json");
    const content='{"maxFiles":20}';
    fs.writeFileSync(config,content);
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const run=(options,output)=>spawnSync(process.execPath,[cli,...extra,"project",...options,"--output",output],{cwd,encoding:"utf8",timeout:10000});
    function checkRefusal(result) {
      assert.ifError(result.error);
      assert.equal(result.status,2,result.stderr);
      assert.equal(result.stdout,"");
      assert.match(result.stderr,/regular file/);
      assert.doesNotMatch(result.stderr,/fixture-private-directory/);
      assert.equal(fs.existsSync(path.join(cwd,"failed.json")),false);
    }
    checkRefusal(run(["--config",directory],"failed.json"));
    const alias=path.join(project,"veyrost.config.json");
    if(process.platform!=="win32") {
      fs.symlinkSync(config,alias);
      checkRefusal(run([],"failed.json"));
      checkRefusal(run(["--config",alias],"failed.json"));
      assert.equal(fs.lstatSync(alias).isSymbolicLink(),true);
    }
    const recovered=run(["--config",config],"recovered.json");
    assert.ifError(recovered.error);
    assert.equal(recovered.status,0,recovered.stderr);
    assert.equal(recovered.stderr,"");
    assert.ok(fs.statSync(path.join(cwd,"recovered.json")).size>0);
    assert.equal(fs.readFileSync(config,"utf8"),content);
    assert.equal(fs.statSync(directory).isDirectory(),true);
    if(process.platform!=="win32")assert.equal(fs.lstatSync(alias).isSymbolicLink(),true);
  });
}

test("changed-configuration recovery guidance retains old evidence",()=>{
  assert.match(cliRef,/Configuration changed while it was being read\. Stop editing the file before retrying\./);
  assert.match(cliRef,/exits with code 2 and does not publish a new report or\s+snapshot/);
  assert.match(cliRef,/using the stable file and a new output name/);
  assert.match(cliRef,/keep earlier artifacts and compare only independently completed captures/);
  assert.match(cliRef,/Do not increase limits or disable the reader's checks/);
});

for(const [entry, extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" stable configuration rerun preserves earlier evidence",t=>{
    const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-stable-config-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    const project=path.join(cwd,"project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const config=path.join(cwd,"settings.json");
    fs.writeFileSync(config,'{"maxFiles":20}');
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const run=output=>spawnSync(process.execPath,[cli,...extra,"project","--config",config,
      ...(entry==="cli.js"?["--format","json"]:[]),"--output",output],{cwd,encoding:"utf8",timeout:10000});
    const first=run("before.json");
    assert.ifError(first.error);
    assert.equal(first.status,0,first.stderr);
    const before=fs.readFileSync(path.join(cwd,"before.json"));
    fs.writeFileSync(config,'{"maxFiles":30}');
    const next=run("after.json");
    assert.ifError(next.error);
    assert.equal(next.status,0,next.stderr);
    assert.equal(next.stderr,"");
    const after=JSON.parse(fs.readFileSync(path.join(cwd,"after.json"),"utf8"));
    const report=entry==="cli.js"?after:after.report;
    assert.equal(report.coverage.limits.maxFiles,30);
    assert.deepEqual(fs.readFileSync(path.join(cwd,"before.json")),before);
    assert.equal(fs.readFileSync(config,"utf8"),'{"maxFiles":30}');
  });
}

test("disappeared configuration guidance warns against an unintended default-policy rerun",()=>{
  assert.match(cliRef,/Configuration disappeared before it could be read\. Restore the file before retrying\./);
  assert.match(cliRef,/failed attempt exits 2 without publishing evidence/);
  assert.match(cliRef,/would legitimately use built-in defaults/);
  assert.match(cliRef,/Do not retry without the file or remove `--config`/);
  assert.match(cliRef,/confirm the limits in the independently captured result/);
});

for(const [entry, extra] of [["cli.js",[]],["review-cli.js",["snapshot"]]]) {
  test(entry+" restored default configuration retains intended policy",t=>{
    const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-restored-policy-"));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
    const project=path.join(cwd,"project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
    const config=path.join(project,"veyrost.config.json");
    const intended='{"maxFiles":20}';
    fs.writeFileSync(config,intended);
    const cli=fileURLToPath(new URL("../src/"+entry,import.meta.url));
    const capture=(output)=> {
      const result=spawnSync(process.execPath,[cli,...extra,"project",
        ...(entry==="cli.js"?["--format","json"]:[]),"--output",output],{cwd,encoding:"utf8",timeout:10000});
      assert.ifError(result.error);
      assert.equal(result.status,0,result.stderr);
      const bytes=fs.readFileSync(path.join(cwd,output));
      const value=JSON.parse(bytes.toString("utf8"));
      return {bytes,limits:(entry==="cli.js"?value:value.report).coverage.limits};
    };
    const before=capture("before.json");
    assert.equal(before.limits.maxFiles,20);
    // Controlled fixture: demonstrate why a later missing-default capture
    // is not a recovery of the intended policy.
    fs.unlinkSync(config);
    const missing=capture("without-policy.json");
    assert.notEqual(missing.limits.maxFiles,20);
    fs.writeFileSync(config,intended);
    const restored=capture("restored.json");
    assert.deepEqual(restored.limits,before.limits);
    assert.deepEqual(fs.readFileSync(path.join(cwd,"before.json")),before.bytes);
    assert.deepEqual(fs.readFileSync(path.join(cwd,"without-policy.json")),missing.bytes);
    assert.equal(fs.readFileSync(config,"utf8"),intended);
  });
}
