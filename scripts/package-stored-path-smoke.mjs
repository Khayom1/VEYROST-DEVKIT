#!/usr/bin/env node
// Optional, entirely local packed-install and stored-artifact portability test.
// Use frozen benign snapshots only; never run snapshot or scanner commands.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createPackageTemporaryDirectory } from "./package-temp-root.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = path.join(root, "test", "fixtures", "review-docs");
if (process.platform === "win32") {
  console.error("This optional script exercises POSIX npm launchers. Native Windows launcher verification is not included.");
  process.exit(2);
}
const temporary = createPackageTemporaryDirectory();
let report;
try {
  const pack = path.join(temporary, "Бастаи санҷишӣ with spaces");
  const prefix = path.join(temporary, "Насби маҳаллӣ with spaces");
  const working = path.join(temporary, "Қайдҳои ҳифзшуда with spaces");
  const output = path.join(working, "Натиҷаи санҷишӣ with spaces");
  const cache = path.join(temporary, "Кэши маҳаллӣ");
  for (const directory of [pack, prefix, working, output, cache]) fs.mkdirSync(directory);
  // Isolate npm configuration and its disposable cache. No dependency
  // downloads, lifecycle scripts, updates, audit or registry lookups.
  const userConfig = path.join(temporary, "empty-user.npmrc");
  const globalConfig = path.join(temporary, "empty-global.npmrc");
  fs.writeFileSync(userConfig, "");
  fs.writeFileSync(globalConfig, "");
  const guard = path.join(temporary, "offline.cjs");
  fs.writeFileSync(guard, [
    'const fail = () => { throw new Error("No network in stored-artifact package fixture"); };',
    'require("node:net").Socket.prototype.connect = fail;',
    'for (const key of ["lookup","resolve","resolve4","resolve6","reverse"]) {',
    '  require("node:dns")[key] = fail; require("node:dns").promises[key] = fail;',
    '}',
    'require("node:dgram").createSocket = fail;',
    'globalThis.fetch = fail;',
  ].join("\n"));
  const env = {
    ...process.env,
    NO_COLOR: "1",
    NODE_OPTIONS: [process.env.NODE_OPTIONS, "--require=" + JSON.stringify(guard)].filter(Boolean).join(" "),
    npm_config_offline: "true",
    npm_config_update_notifier: "false",
    npm_config_ignore_scripts: "true",
    npm_config_audit: "false",
    npm_config_fund: "false",
  };

  const counts = { launchersAndHelp: 0, storedArtifactCommands: 0, savedOutputs: 0, noOverwrite: 0,
    canonicalParity: 0, docsBytes: 0, docsLinks: 0, installedHandoffSuite: 0, installedHandoffBash: false, installedMarkdownSuite: 0, installedLanguageChoiceSuite: 0 };
  function run(command, args, cwd, expected = 0) {
    const result = spawnSync(command, args, {
      cwd, env, encoding: "utf8", timeout: 45000, maxBuffer: 8 * 1024 * 1024
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, path.basename(command) + ": " + result.stderr);
    if (expected !== 2 && command !== "npm") assert.equal(result.stderr, "");
    return result;
  }
  function npm(args, cwd) {
    return run("npm", ["--cache", cache, "--userconfig", userConfig, "--globalconfig", globalConfig,
      ...args], cwd);
  }
  const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
  const npmVersion = npm(["--version"], working).stdout.trim();
  const packed = JSON.parse(npm(["pack", "--json", "--offline", "--ignore-scripts",
    "--pack-destination", pack], root).stdout);
  assert.equal(packed.length, 1);
  assert.equal(packed[0].version, version);
  // Copy the exact tarball under a non-ASCII file name as well.
  const archive = path.join(pack, "VEYROST бастаи маҳаллӣ.tgz");
  fs.copyFileSync(path.join(pack, packed[0].filename), archive);
  npm(["install", "--prefix", prefix, "--offline", "--ignore-scripts",
    "--no-audit", "--no-fund", "--bin-links", "--package-lock=false", archive], working);

  const installed = path.join(prefix, "node_modules", "veyrost-devkit");
  const bin = path.join(prefix, "node_modules", ".bin");
  const scanner = path.join(bin, "veyrost-devkit");
  const review = path.join(bin, "veyrost-review");
  const installedReview = path.join(installed, "src", "review-cli.js");
  const sourceReview = path.join(root, "src", "review-cli.js");
  const identity = JSON.parse(fs.readFileSync(path.join(installed, "package.json"), "utf8"));
  assert.equal(identity.version, version);
  for (const key of ["dependencies","optionalDependencies","peerDependencies"]) {
    assert.deepEqual(Object.keys(identity[key] || {}), []);
  }
  for (const launcher of [scanner, review]) {
    assert.ok(fs.existsSync(launcher));
    const installedTarget = fs.realpathSync(launcher);
    assert.ok(installedTarget.startsWith(installed + path.sep));
    assert.equal(run(launcher, ["--version"], working).stdout, version + "\n");
    assert.match(run(launcher, ["--help"], working).stdout, /VEYROST/i);
    counts.launchersAndHelp += 2;
  }

  // The installed docs may reference developer-only tests not shipped in
  // the runtime tarball. Assert byte equality for the published docs,
  // and verify the installation/onboarding navigation in the package.
  const docNames = ["README.md","CONTRIBUTING.md","docs/start-here.md","docs/review-languages.md",
    "docs/report-selection.md","docs/language-choice.md","docs/privacy.md","docs/cli-reference.md","docs/benchmark.md","docs/package-portability.md","docs/exit-status-handoff.md"];
  for (const name of docNames) {
    assert.deepEqual(fs.readFileSync(path.join(installed,name)), fs.readFileSync(path.join(root,name)),name);
    counts.docsBytes++;
  }
  const readme = fs.readFileSync(path.join(installed,"README.md"),"utf8");
  assert.ok(readme.includes("(docs/package-portability.md)"));
  const onboarding = fs.readFileSync(path.join(installed,"docs/start-here.md"),"utf8");
  const quick = fs.readFileSync(path.join(installed,"docs/review-languages.md"),"utf8");
  const selection = fs.readFileSync(path.join(installed,"docs/report-selection.md"),"utf8");
  const choice = fs.readFileSync(path.join(installed,"docs/language-choice.md"),"utf8");
  assert.match(selection,/^### Explicit one-snapshot output choices$/m);
  for(const doc of [onboarding,quick]) {
    assert.ok(doc.includes("(report-selection.md#explicit-one-snapshot-output-choices)"));
    counts.docsLinks++;
  }
  const docsLanguages = ["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"];
  for (const locale of docsLanguages) {
    assert.ok(readme.includes("(docs/start-here.md#" + locale + ")"));
    assert.match(onboarding,new RegExp("^## "+locale+"$","m"));
    assert.ok(onboarding.includes("(review-languages.md#" + locale + ")"));
    assert.match(quick,new RegExp("^## "+locale+"$","m"));
    assert.ok(selection.includes("(review-languages.md#" + locale + ")"));
    assert.ok(choice.includes("(review-languages.md#" + locale + ")"));
    counts.docsLinks += 4;
  }

  // Only copies of existing synthetic saved review artifacts become inputs.
  const copies = {
    before: path.join(working, "сабти пешина тоҷикӣ.json"),
    after: path.join(working, "сабти баъдӣ тоҷикӣ.json"),
    partial: path.join(working, "сабти нопурра тоҷикӣ.json"),
  };
  for (const [key, name] of [["before","before.json"],["after","after.json"],["partial","incomplete.json"]]) {
    fs.copyFileSync(path.join(fixtures,name),copies[key]);
  }
  const originals = Object.fromEntries(Object.entries(copies).map(([key,file])=>[key,fs.readFileSync(file)]));
  const inputNames = Object.values(copies).map(file=>path.basename(file)).sort();
  let savedIndex = 0;
  for (const [key, exit] of [["after",0],["partial",4]]) {
    const common = ["compare",copies.before,copies[key],"--fail-on","none"];
    const commands = [
      ["inspect",copies[key]],
      ["inspect",copies[key],"--json"],
      [...common,"--format","summary"],
      [...common,"--format","summary-json"],
      [...common,"--format","html","--locale","tg"],
    ];
    for (const args of commands) {
      const a=run(review,args,working,exit);
      const b=run(process.execPath,[installedReview,...args],working,exit);
      const c=run(process.execPath,[sourceReview,...args],working,exit);
      assert.equal(a.stdout,b.stdout);
      assert.equal(a.stdout,c.stdout);
      assert.equal(a.stderr,b.stderr);
      counts.storedArtifactCommands += 3;
      assert.ok(!a.stdout.includes(working));
      assert.ok(!a.stdout.includes(path.basename(copies[key])));
      if (args.includes("--format") && args.includes("summary-json")) {
        const data=JSON.parse(a.stdout);
        assert.equal(data.status,exit===0?"pass":"incomplete");
        assert.equal(data.exitCode,exit);
        assert.equal(data.coverage.after.complete,exit===0);
        assert.equal(data.score.provisional,exit===4);
        counts.canonicalParity++;
      } else if (args.includes("--json")) {
        const data=JSON.parse(a.stdout);
        assert.equal(data.coverage.complete,exit===0);
        assert.equal(data.score.provisional,exit===4);
        counts.canonicalParity++;
      } else if (args.includes("html")) {
        assert.ok(a.stdout.includes('<html lang="tg"'));
        assert.ok(a.stdout.includes(exit===0?"PASS":"INCOMPLETE"));
      }
      const suffix=args.includes("html")?".html":args.includes("--json") || args.includes("summary-json")?".json":".txt";
      const target=path.join(output,"хулосаи санҷишӣ "+(++savedIndex)+suffix);
      const saved=run(review,[...args,"--output",target],working,exit);
      assert.equal(fs.readFileSync(target,"utf8"),a.stdout);
      // These baseline formats retain their existing English save notice.
      // Destination confirmation is separate from the saved report.
      const expectedPrefix=args[0]==="inspect"?"Inspection written to ":"Review written to ";
      assert.equal(saved.stdout,expectedPrefix+target+"\n");
      counts.savedOutputs++;
      const blocked=run(review,[...args,"--output",target],working,2);
      assert.equal(blocked.stdout,"");
      assert.match(blocked.stderr,/never overwritten/i);
      assert.equal(fs.readFileSync(target,"utf8"),a.stdout);
      counts.noOverwrite++;
    }
  }
  for (const [key,file] of Object.entries(copies)) assert.deepEqual(fs.readFileSync(file),originals[key]);
  assert.deepEqual(fs.readdirSync(working).sort(),[...inputNames,path.basename(output)].sort());
  assert.equal(fs.readdirSync(output).length,counts.savedOutputs);
  // Reuse the fixed frozen-artifact handoff test with the real installed
  // launcher. The optional quiet-save flag is determined by installed help.
  const handoff=spawnSync(process.execPath,["--test",path.join(root,"test","review-exit-handoff-docs.test.js")],{
    cwd:working,env:{...env,VEYROST_HANDOFF_TEST_REVIEW_BIN:review},encoding:"utf8",timeout:60000
  });
  assert.ifError(handoff.error);
  assert.equal(handoff.signal,null);
  assert.equal(handoff.status,0,handoff.stderr||handoff.stdout);
  assert.match(handoff.stdout,/POSIX handoff retains 0\/1\/4/);
  counts.installedHandoffSuite++;
  counts.installedHandoffBash=spawnSync("bash",["--version"],{encoding:"utf8"}).status===0;
  const markdown=spawnSync(process.execPath,["--test",path.join(root,"test","review-inspect-md-docs.test.js")],{
    cwd:working,env:{...env,VEYROST_MARKDOWN_DOCS_TEST_REVIEW_BIN:review},encoding:"utf8",timeout:60000
  });
  assert.ifError(markdown.error);
  assert.equal(markdown.signal,null);
  assert.equal(markdown.status,0,markdown.stderr||markdown.stdout);
  assert.match(markdown.stdout,/conditional single-snapshot Markdown documentation/);
  counts.installedMarkdownSuite++;
  const languageChoice=spawnSync(process.execPath,["--test",path.join(root,"test","review-language-choice-docs.test.js")],{
    cwd:working,env:{...env,VEYROST_LANGUAGE_CHOICE_TEST_REVIEW_BIN:review},encoding:"utf8",timeout:60000
  });
  assert.ifError(languageChoice.error);
  assert.equal(languageChoice.signal,null);
  assert.equal(languageChoice.status,0,languageChoice.stderr||languageChoice.stdout);
  assert.match(languageChoice.stdout,/actual installed language choice and guide examples/);
  counts.installedLanguageChoiceSuite++;
  report = {node:process.version,npm:npmVersion,platform:process.platform,arch:process.arch,
    packageVersion:version, unicodeAndSpacePaths:true, counts, actualLauncher:true,
    scope:"offline installed stored-artifact commands only; no scanner or live targets"};
} finally {
  // This exact temporary directory was created for this optional test.
  fs.rmSync(temporary,{recursive:true,force:true});
}
assert.ok(!fs.existsSync(temporary));
console.log("PACKAGE_STORED_PATH_RESULT " + JSON.stringify({...report,temporaryDirectoryRemoved:true}));
