import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createPackageTemporaryDirectory } from "./package-temp-root.mjs";
import { healthyProject, githubToken, awsKey, privateKeyHeader, writeFixtureFile, manifest } from "./fixtures/review-corpus.mjs";

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temporary = createPackageTemporaryDirectory();
const packDirectory = path.join(temporary, "pack");
const consumer = path.join(temporary, "consumer");
const evidence = path.join(temporary, "evidence");
for (const directory of [packDirectory, consumer, evidence]) fs.mkdirSync(directory);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const results = [];
let legacyBin;
let reviewBin;
let sequence = 0;

function run(command, args, expected = 0, cwd = temporary) {
  // The dependency-free offline install must not rely on a writable user npm cache.
  const commandArgs = command === npm ? ["--cache", path.join(temporary, "npm-cache"), ...args] : args;
  const result = spawnSync(command, commandArgs, {
    cwd, encoding: "utf8", timeout: 45000, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1", npm_config_update_notifier: "false" }
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, "subprocess must terminate normally");
  assert.equal(result.status, expected, "Unexpected exit from " + path.basename(command) + " " + args.join(" ") + "\n" + result.stderr.slice(0, 1500) + "\n" + result.stdout.slice(0, 500));
  return result;
}
function check(name, body) {
  try {
    body();
    results.push(name);
    console.log("PASS " + name);
  } catch (error) {
    console.error("FAIL " + name);
    throw error;
  }
}
function scan(root, expected = 0) {
  return JSON.parse(run(legacyBin, [root, "--format", "json"], expected).stdout);
}
function snapshot(root, name, expected = 0) {
  const file = path.join(evidence, String(++sequence) + "-" + name + ".json");
  run(reviewBin, ["snapshot", root, "--output", file], expected);
  return { file, document: JSON.parse(fs.readFileSync(file, "utf8")) };
}
function compare(before, after, expected = 0, extra = []) {
  return JSON.parse(run(reviewBin, ["compare", before.file, after.file, "--format", "json", ...extra], expected).stdout);
}
function secretFindings(report) { return report.findings.filter((item) => /^SECRET/.test(item.ruleId)); }
function assertPrivate(document, root, tokens = []) {
  const serialized = JSON.stringify(document);
  assert(!serialized.includes(root), "portable evidence must not contain absolute target paths");
  assert(!serialized.includes("privateSourceSentinel"), "portable evidence must not contain source excerpts");
  for (const token of tokens) {
    assert(!serialized.includes(token), "portable evidence must not contain credentials");
    assert(!serialized.includes(token.slice(0, 12)), "portable evidence must not contain credential prefixes");
  }
}
function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
function modifiedSnapshot(original, name, mutate, resign = true) {
  const document = JSON.parse(JSON.stringify(original.document));
  mutate(document);
  if (resign) {
    const { digest, ...unsigned } = document;
    document.digest = { algorithm: "sha256", value: createHash("sha256").update(canonical(unsigned)).digest("hex") };
  }
  const file = path.join(evidence, String(++sequence) + "-" + name + ".json");
  fs.writeFileSync(file, JSON.stringify(document));
  return { file, document };
}

try {
  check("npm pack and offline tarball installation expose both real executables", () => {
    const packed = JSON.parse(run(npm, ["pack", "--json", "--offline", "--ignore-scripts", "--pack-destination", packDirectory], 0, sourceRoot).stdout);
    assert.equal(packed.length, 1);
    for (const file of ["src/cli.js", "src/review-cli.js", "LICENSE"]) {
      assert(packed[0].files.some((item) => item.path === file), "package missing " + file);
    }
    for (const file of packed[0].files) {
      assert(!/^(?:test|tests|scripts|\.github|\.git|node_modules|\.tmp|tmp|evidence|coverage|reports)(?:\/|$)/.test(file.path), "development or private output must not ship: " + file.path);
      if (!file.path.includes("/") && file.path.endsWith(".json")) assert.equal(file.path, "package.json", "root local JSON evidence/config must not ship");
      assert(!/^(?:before|after|snapshot|benchmark-result|report|health)\.(?:json|html|svg)$/.test(file.path), "generated local evidence must not ship");
    }
    fs.writeFileSync(path.join(consumer, "package.json"), JSON.stringify({ name: "local-package-consumer", private: true }));
    // This disposable install tests npm's generated launchers even if a user's npm config disables them.
    run(npm, ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund",
      "--bin-links", "--package-lock=false", "--prefix", consumer, path.join(packDirectory, packed[0].filename)]);
    const installed = path.join(consumer, "node_modules", "veyrost-devkit");
    const pkg = JSON.parse(fs.readFileSync(path.join(installed, "package.json"), "utf8"));
    assert.equal(pkg.license, "MIT");
    assert.equal(Object.keys(pkg.dependencies || {}).length, 0, "runtime dependencies require an explicit design review");
    assert.equal(Object.keys(pkg.optionalDependencies || {}).length, 0);
    const suffix = process.platform === "win32" ? ".cmd" : "";
    legacyBin = path.join(consumer, "node_modules", ".bin", "veyrost-devkit" + suffix);
    reviewBin = path.join(consumer, "node_modules", ".bin", "veyrost-review" + suffix);
    for (const bin of [legacyBin, reviewBin]) {
      assert(fs.existsSync(bin), "missing installed binary");
      const version = run(bin, ["--version"]);
      assert.equal(version.stdout, pkg.version + "\n");
      assert.equal(version.stderr, "");
    }
    console.log("PACKAGE " + JSON.stringify({ name: pkg.name, version: pkg.version, files: packed[0].files.length, unpackedBytes: packed[0].unpackedSize, integrity: packed[0].integrity, install: "offline tarball; lifecycle scripts disabled" }));
  });
  check("both installed binaries provide usable help", () => {
    assert.match(run(legacyBin, ["--help"]).stdout, /VEYROST/i);
    const help = run(reviewBin, ["--help"]).stdout;
    assert.match(help, /snapshot/);
    assert.match(help, /compare/);
  });

  check("installed static guide prints all 15 localized saved-artifact instructions without project access", () => {
    const headings = {
      en:"VEYROST REVIEW — local command guide", tg:"VEYROST REVIEW — роҳнамои фармонҳои маҳаллӣ",
      ru:"VEYROST REVIEW — справочник локальных команд", uz:"VEYROST REVIEW — mahalliy buyruqlar qo‘llanmasi",
      tr:"VEYROST REVIEW — yerel komut kılavuzu", es:"VEYROST REVIEW — guía de comandos locales",
      fr:"VEYROST REVIEW — guide des commandes locales", de:"VEYROST REVIEW — Anleitung für lokale Befehle",
      pt:"VEYROST REVIEW — guia de comandos locais",
      it:"VEYROST REVIEW — guida ai comandi locali", id:"VEYROST REVIEW — panduan perintah lokal",
      az:"VEYROST REVIEW — yerli əmrlər bələdçisi",
      zh:"VEYROST REVIEW — 本地命令指南", hi:"VEYROST REVIEW — स्थानीय कमांड मार्गदर्शिका", ja:"VEYROST REVIEW — ローカルコマンドガイド"
    };
    const before = fs.readdirSync(consumer).sort();
    const ordinary = run(reviewBin, ["guide"], 0, consumer);
    assert.equal(ordinary.stdout, run(reviewBin, ["guide", "--locale=en"], 0, consumer).stdout);
    for (const [locale, heading] of Object.entries(headings)) {
      const result = run(reviewBin, ["guide", "--locale", locale], 0, consumer);
      assert.equal(result.stderr, "");
      assert.ok(result.stdout.startsWith(heading + "\n"));
      assert.ok(result.stdout.includes(`veyrost-review inspect SNAPSHOT.json --locale ${locale}`));
      assert.ok(result.stdout.includes(`veyrost-review inspect SNAPSHOT.json --format markdown --locale ${locale}`));
      assert.ok(result.stdout.includes(`veyrost-review compare BEFORE.json AFTER.json --format summary --locale ${locale}`));
      assert.ok(result.stdout.includes(`veyrost-review compare BEFORE.json AFTER.json --format summary-md --locale ${locale}`));
      assert.ok(result.stdout.includes("veyrost-review compare BEFORE.json AFTER.json --format summary-json"));
      assert.ok(result.stdout.includes("--fail-on none"));
    }
    const help = run(reviewBin, ["guide", "--help"], 0, consumer);
    assert.equal(help.stdout, run(reviewBin, ["help", "guide"], 0, consumer).stdout);
    const invalid = run(reviewBin, ["guide", "--output", "private-unused.json"], 2, consumer);
    assert.equal(invalid.stdout, "");
    assert.doesNotMatch(invalid.stderr, /private-unused/);
    assert.deepEqual(fs.readdirSync(consumer).sort(), before);
  });
  check("installed guide version is a standalone command, never a localized guide option", () => {
    const before=fs.readdirSync(consumer).sort();
    const version=run(reviewBin,["--version"],0,consumer);
    const installedVersion=JSON.parse(fs.readFileSync(path.join(consumer,"node_modules","veyrost-devkit","package.json"),"utf8")).version;
    assert.equal(version.stdout,installedVersion+"\n");
    assert.equal(version.stderr,"");
    for(const flags of [[],["--locale","tg"],["--locales"],["--help"]]){
      const wrong=run(reviewBin,["guide",...flags,"--version"],2,consumer);
      assert.equal(wrong.stdout,"");
      assert.equal(wrong.stderr,"VEYROST REVIEW: Use --version by itself.\n");
    }
    const attached=run(reviewBin,["guide","--version=private-synthetic-value"],2,consumer);
    assert.equal(attached.stdout,"");
    assert.equal(attached.stderr,"VEYROST REVIEW: --version does not take a value.\n");
    assert.deepEqual(fs.readdirSync(consumer).sort(),before);
  });
  check("installed locale chooser matches the actual compact and HTML locale lists", () => {
    const before=fs.readdirSync(consumer).sort();
    const guide=run(reviewBin, ["guide","--help"],0,consumer).stdout;
    const compare=run(reviewBin, ["compare","--help"],0,consumer).stdout;
    const human=guide.match(/--locale CODE\s+([a-z, ]+) \(default en\)/)[1].split(", ");
    const html=compare.match(/HTML: ([a-z, ]+)\n/)[1].split(", ");
    const result=run(reviewBin, ["guide","--locales"],0,consumer);
    assert.equal(result.stderr,"");
    const rows=result.stdout.split("\n").filter(line=>/^[a-z]{2} \| /.test(line))
      .map(line=>line.split(" | "));
    assert.deepEqual(rows.map(row=>row[0]),[...new Set([...human,...html])]);
    for(const [code,name,compact,web] of rows){
      assert.ok(name);
      assert.equal(compact,human.includes(code)?"yes":"no");
      assert.equal(web,html.includes(code)?"yes":"no");
    }
    assert.ok(result.stdout.includes("zh | Simplified Chinese (简体中文)"));
    assert.ok(result.stdout.includes("hi | Hindi (हिन्दी)"));
    assert.ok(result.stdout.includes("ja | Japanese (日本語)"));
    const conflict=run(reviewBin,["guide","--locales","--locale","tg"],2,consumer);
    assert.equal(conflict.stdout,"");
    assert.match(conflict.stderr,/cannot be combined/);
    const invalid=run(reviewBin,["guide","--locales","--output","private-not-written"],2,consumer);
    assert.equal(invalid.stdout,"");
    assert.doesNotMatch(invalid.stderr,/private-not-written/);
    assert.deepEqual(fs.readdirSync(consumer).sort(),before);
  });
  check("installed snapshot and compare help list only their own options", () => {
    const snapshotHelp = run(reviewBin, ["snapshot", "--help"]);
    const compareHelp = run(reviewBin, ["compare", "-h"]);
    assert.equal(snapshotHelp.stderr + compareHelp.stderr, "");
    assert.equal(run(reviewBin, ["help", "snapshot"]).stdout, snapshotHelp.stdout);
    assert.equal(run(reviewBin, ["help", "compare"]).stdout, compareHelp.stdout);
    assert.match(snapshotHelp.stdout, /--config FILE/);
    assert.doesNotMatch(snapshotHelp.stdout, /--fail-on/);
    assert.match(compareHelp.stdout, /--fail-on LEVEL/);
    assert.doesNotMatch(compareHelp.stdout, /--config/);
  });

  check("installed scanner usage errors do not echo arbitrary arguments", () => {
    const file = path.join(evidence, "never-written.json");
    for (const [args, category, value] of [
      [["--unlisted-demo=example-value"], /Unknown option/, "example-value"],
      [["--format=example-format"], /Unsupported format/, "example-format"],
      [["first-directory", "example-extra-directory"], /Unexpected argument/, "example-extra-directory"]
    ]) {
      const result = run(legacyBin, [...args, "--output", file], 2, consumer);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, category);
      assert.match(result.stderr, /--help/);
      assert(!result.stderr.includes(value));
      assert(!fs.existsSync(file));
    }
  });
  check("installed review options point to the right subcommand without printing values", () => {
    const capture = run(reviewBin, ["snapshot", "--format=example-format"], 2);
    assert.equal(capture.stdout, "");
    assert.equal(capture.stderr,
      "VEYROST REVIEW: Snapshot output is always JSON. Use --format with compare or inspect --format markdown.\n");
    const review = run(reviewBin, ["compare", "--config", "example-config.json"], 2);
    assert.equal(review.stdout, "");
    assert.equal(review.stderr,
      "VEYROST REVIEW: Unsupported option for this command: --config is only available with snapshot. Run veyrost-review snapshot --help.\n");
  });

  check("installed snapshot and inspect explain format options without creating output", () => {
    assert.match(run(reviewBin, ["snapshot", "--help"]).stdout, /Snapshot evidence is always JSON/);
    const output = path.join(evidence, "never-created-format-mistake.json");
    const absent = path.join(temporary, "intentionally-absent");
    for (const [args, expected] of [
      [["snapshot", absent, "--json"], "Snapshot output is already JSON. Omit --json and use snapshot --output FILE."],
      [["inspect", absent, "--format=html"], "Inspect format must be text (default), json (compact summary), or markdown. --json is a shortcut for --format json. Run veyrost-review inspect --help."],
      [["inspect", absent, "--format", "example-format"], "Inspect format must be text (default), json (compact summary), or markdown. --json is a shortcut for --format json. Run veyrost-review inspect --help."]
    ]) {
      const result = run(reviewBin, [...args, "--output", output], 2, consumer);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr, "VEYROST REVIEW: " + expected + "\n");
      assert(!fs.existsSync(output));
    }
  });

  check("installed review rejects incompatible presentation before inspecting inputs or outputs", () => {
    const sentinel = path.join(evidence, "private-existing-report.md");
    const original = "ordinary existing local evidence\n";
    fs.writeFileSync(sentinel, original);
    const absent = path.join(evidence, "private-absent-report.md");
    const inspectLocale = "--locale is available for inspect text or Markdown only; omit it for JSON (--json or --format json).";
    const quiet = "--quiet-save requires --output FILE with inspect text or Markdown, or compare --format summary or summary-md.";
    for (const [command, flags, message, paths] of [
      ["inspect", ["--json", "--locale=tg"], inspectLocale, [[], ["private-snapshot.json"]]],
      ["inspect", ["--format=json", "--quiet-save"], quiet, [[], ["private-snapshot.json"]]],
      ["compare", ["--format=html", "--quiet-save"], quiet, [[], ["private-before.json"], ["private-before.json", "private-after.json"]]],
    ]) {
      for (const inputs of paths) for (const destination of [absent, sentinel]) {
        const result = run(reviewBin, [command, ...flags, "--output", destination, ...inputs], 2, consumer);
        assert.equal(result.stdout, "");
        assert.equal(result.stderr, "VEYROST REVIEW: " + message + "\n");
        assert(!result.stderr.includes("private-"));
        assert(!fs.existsSync(absent));
        assert.equal(fs.readFileSync(sentinel, "utf8"), original);
      }
    }
    for (const [command,format] of [["inspect","md"],["compare","summary-md"]]) {
      const missing = run(reviewBin, [command, "--format", format, "--quiet-save", "--output", absent], 2, consumer);
      assert.equal(missing.stdout, "");
      assert.equal(missing.stderr, command === "inspect"
        ? "VEYROST REVIEW: inspect requires exactly one SNAPSHOT.json.\n"
        : "VEYROST REVIEW: compare requires BEFORE.json and AFTER.json.\n");
      assert(!fs.existsSync(absent));
      const help=run(reviewBin,[command,"--quiet-save","--help"],0,consumer);
      assert.match(help.stdout,/VEYROST REVIEW/);
      assert.equal(help.stderr,"");
    }
  });

  const clean = healthyProject(path.join(temporary, "clean"));
  const cleanManifest = manifest(clean);
  let cleanEvidence;
  check("complete repository scan is clean and reports schema2 coverage", () => {
    const report = scan(clean);
    assert.equal(report.schemaVersion, 2);
    assert.equal(report.coverage.complete, true);
    assert.equal(report.coverage.issues.length, 0);
    assert.equal(report.summary.score, 100);
    assert.equal(report.findings.length, 0);
    assert(report.checks.some((item) => item.id === "changelog" && item.passed), "preserved changelog feature must be installed");
    const text = run(legacyBin, [clean]).stdout;
    assert.match(text, /^Captured \(UTC\): \d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/m);
    assert(text.includes("Tool version: " + report.version + "\n"));
  });
  check("installed terminal output identifies a bounded next-step preview", () => {
    const fixture = path.join(temporary, "ordinary-preview");
    fs.mkdirSync(fixture);
    fs.writeFileSync(path.join(fixture, "README.md"), "# Ordinary local project\n");
    const report = scan(fixture);
    const total = report.findings.filter(item => item.recommendation).length;
    assert.ok(total > 10, "fixture must exercise the preview limit");
    const text = run(legacyBin, [fixture, "--format", "text"]).stdout;
    const heading = "Recommended next steps (showing 10 of " + total + "):\n";
    assert.ok(text.includes(heading));
    assert.equal(text.split(heading)[1].trim().split("\n").length, 10);
  });
  check("both installed binaries accept attached short output filenames", () => {
    run(legacyBin, [clean, "--json", "-o=-scan=copy.json"], 0, evidence);
    run(reviewBin, ["snapshot", clean, "-o=-snapshot=copy.json"], 0, evidence);
    const saved = JSON.parse(fs.readFileSync(path.join(evidence, "-scan=copy.json"), "utf8"));
    const captured = JSON.parse(fs.readFileSync(path.join(evidence, "-snapshot=copy.json"), "utf8"));
    assert.equal(saved.coverage.complete, true);
    assert.equal(captured.report.coverage.complete, true);
  });
  check("snapshot and compare are an installed end-to-end clean workflow", () => {
    cleanEvidence = snapshot(clean, "clean");
    assert.equal(cleanEvidence.document.kind, "veyrost-review-snapshot");
    assert.equal(cleanEvidence.document.report.schemaVersion, 2);
    assert.equal(cleanEvidence.document.report.coverage.complete, true);
    assertPrivate(cleanEvidence.document, clean);
    const compared = compare(cleanEvidence, cleanEvidence);
    assert.equal(compared.comparable, true);
    assert.equal(compared.status, "pass");
    assert.equal(compared.counts.introduced, 0);
    assert.equal(compared.counts.resolved, 0);
  });
  check("installed review can inspect one existing snapshot from an unrelated directory", () => {
    const help = run(reviewBin, ["inspect", "--help"]);
    assert.equal(help.stdout, run(reviewBin, ["help", "inspect"]).stdout);
    const result = run(reviewBin, ["inspect", cleanEvidence.file], 0, consumer);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /^Coverage: COMPLETE for the declared policy$/m);
    assert.match(result.stdout, /^Score: 100\/100 \(A\)$/m);
    assert.match(result.stdout, /^Findings recorded: 0$/m);
    assert(!result.stdout.includes(cleanEvidence.file));
    const json = run(reviewBin, ["inspect", cleanEvidence.file, "--json"], 0, consumer);
    assert.equal(json.stderr, "");
    assert(!json.stdout.includes(cleanEvidence.file));
    const compact = JSON.parse(json.stdout);
    assert.deepEqual(Object.keys(compact), ["capturedAt", "tool", "toolVersion", "coverage", "score", "findings"]);
    assert.equal(compact.capturedAt, cleanEvidence.document.report.generatedAt);
    assert.equal(compact.coverage.complete, true);
    assert.deepEqual(compact.score, { value: 100, grade: "A", provisional: false });
    assert.equal(compact.findings, 0);
    const inspection = path.join(evidence, "inspection-summary.json");
    const save = run(reviewBin, ["inspect", cleanEvidence.file, "--json", "-o", inspection], 0, consumer);
    assert.equal(save.stderr, "");
    assert.match(save.stdout, /^Inspection written to /);
    assert.equal(fs.readFileSync(inspection, "utf8"), json.stdout);
    const refuse = run(reviewBin, ["inspect", cleanEvidence.file, "-o", inspection], 2, consumer);
    assert.equal(refuse.stdout, "");
    assert.match(refuse.stderr, /never overwritten/);
    assert.equal(fs.readFileSync(inspection, "utf8"), json.stdout);
  });
  check("installed review accepts --json as the structured compare format", () => {
    const inputs = ["compare", cleanEvidence.file, cleanEvidence.file];
    const explicit = run(reviewBin, [...inputs, "--format=json"]);
    const shortcut = run(reviewBin, [...inputs, "--json"]);
    assert.equal(shortcut.stderr, "");
    assert.equal(shortcut.stdout, explicit.stdout);
    assert.equal(JSON.parse(shortcut.stdout).status, "pass");
  });
  check("installed review summary keeps coverage and exit status without long details", () => {
    const inputs = ["compare", cleanEvidence.file, cleanEvidence.file];
    const result = run(reviewBin, [...inputs, "--format", "summary"]);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /^VEYROST REVIEW — PASS/);
    assert.match(result.stdout, /Exit code: 0.*threshold: high/);
    assert.match(result.stdout, /Before coverage: COMPLETE/);
    assert.match(result.stdout, /After coverage: COMPLETE/);
    assert.doesNotMatch(result.stdout, /^Checks:\s*$/m);
  });
  check("installed compact comparison summaries localize all 15 locales without changing the gate", () => {
    const args = ["compare", cleanEvidence.file, cleanEvidence.file, "--format", "summary"];
    const plain = run(reviewBin, args).stdout;
    const headings = {
      en: "VEYROST REVIEW", tg: "Баррасии VEYROST", ru: "Сравнение VEYROST",
      uz: "VEYROST taqqoslash", tr: "VEYROST inceleme", es: "Revisión VEYROST",
      fr: "Comparaison VEYROST", de: "VEYROST-Vergleich", pt: "Revisão VEYROST",
      it: "Revisione VEYROST", id: "Tinjauan VEYROST", az: "VEYROST baxışı",
      zh:"VEYROST 审查", hi:"VEYROST समीक्षा", ja:"VEYROST レビュー"
    };
    for (const [locale, heading] of Object.entries(headings)) {
      const result = run(reviewBin, [...args, "--locale", locale]);
      assert.equal(result.stderr, "");
      assert.ok(result.stdout.startsWith(heading + " — "));
      if (locale === "en") assert.equal(result.stdout, plain);
      else {
        assert.notEqual(result.stdout, plain);
        assert.ok(result.stdout.includes("(PASS)"));
        assert.ok(result.stdout.includes("(high)"));
      }
      const destination=path.join(evidence,`compact-confirm-${locale}.txt`);
      const confirmation=run(reviewBin,[...args,"--locale",locale,"--output",destination]);
      assert.equal(fs.readFileSync(destination,"utf8"),result.stdout);
      if(locale==="en") assert.equal(confirmation.stdout,"Review written to "+destination+"\n");
      else {
        assert.ok(confirmation.stdout.endsWith("0" + ({zh:"。",hi:"।",ja:"。"}[locale] ?? ".") + "\n"));
        assert.ok(!confirmation.stdout.includes(destination));
        assert.doesNotMatch(confirmation.stdout,/Review written to/);
      }
    }
    const tj = run(reviewBin, [...args, "--locale", "tg"]).stdout;
    const saved = path.join(evidence, "localized-compact-tg.txt");
    run(reviewBin, [...args, "--locale", "tg", "--output", saved]);
    assert.equal(fs.readFileSync(saved, "utf8"), tj);
  });
  check("installed aggregate comparison JSON retains the gate without detailed evidence", () => {
    const args = ["compare", cleanEvidence.file, cleanEvidence.file];
    const full = JSON.parse(run(reviewBin, [...args, "--json"]).stdout);
    const result = run(reviewBin, [...args, "--format", "summary-json"]);
    const compact = JSON.parse(result.stdout);
    assert.equal(result.stderr, "");
    assert.equal(compact.kind, "veyrost-review-comparison-summary");
    assert.equal(compact.schemaVersion, 1);
    assert.equal(compact.exitCode, full.exitCode);
    assert.deepEqual(compact.counts, full.counts);
    assert.deepEqual(compact.gate, full.gate);
    assert.deepEqual(compact.score, full.score);
    assert.equal(compact.coverage.before.complete, true);
    assert.equal(compact.coverage.after.complete, true);
    assert.doesNotMatch(result.stdout, /"before":\s*\{\s*"digest"|fingerprint|generatedAt|"checks":|"issues":/i);
    const saved = path.join(evidence, "compact-comparison.json");
    run(reviewBin, [...args, "--format=summary-json", "--output", saved]);
    assert.equal(fs.readFileSync(saved, "utf8"), result.stdout);
  });
  check("source npm report shortcuts accept one explicit local project directory", () => {
    const reportArgs = ["--offline", "run", "--silent"];
    const plain = JSON.parse(run(npm,
      [...reportArgs, "scan", "--", clean, "--json"], 0, sourceRoot).stdout);
    const json = JSON.parse(run(npm,
      [...reportArgs, "report:json", "--", clean], 0, sourceRoot).stdout);
    assert.equal(plain.repository, clean);
    assert.equal(json.repository, clean);
    assert.equal(plain.coverage.complete, true);
    assert.equal(json.coverage.complete, true);
    const svg = path.join(evidence, "source shortcut.svg");
    run(npm, [...reportArgs, "report:svg", "--", clean, "--output", svg], 0, sourceRoot);
    assert.match(fs.readFileSync(svg, "utf8"), /<svg\b/);
  });
  check("analysis leaves source unchanged and executes no project scripts", () => {
    assert.equal(manifest(clean).sha256, cleanManifest.sha256);
    assert(!fs.existsSync(path.join(clean, "EXECUTED.flag")));
  });

  const debt = healthyProject(path.join(temporary, "debt"));
  const tokenA = githubToken("smoke-existing");
  const tokenB = githubToken("smoke-new");
  writeFixtureFile(debt, "src/credential.js", 'const privateSourceSentinel = "' + tokenA + '";\n');
  let before;
  let after;
  check("snapshot can capture complete existing high debt without failing the capture", () => {
    before = snapshot(debt, "before");
    assert.equal(secretFindings(before.document.report).length, 1);
    assertPrivate(before.document, debt, [tokenA]);
    const legacy = scan(debt, 1);
    assert.equal(legacy.coverage.complete, true);
    assert.equal(secretFindings(legacy).length, 1);
  });
  check("unchanged debt stays visible without becoming a new regression", () => {
    const same = snapshot(debt, "unchanged");
    const diff = compare(before, same);
    assert.equal(diff.counts.persisting, 1);
    assert.equal(diff.counts.introduced, 0);
    assert.equal(diff.counts.resolved, 0);
  });
  check("new high debt fails the default gate and honors explicit none threshold", () => {
    writeFixtureFile(debt, "src/new.js", 'const value = "' + tokenB + '";\n');
    after = snapshot(debt, "after");
    const diff = compare(before, after, 1);
    assert.equal(diff.status, "fail");
    assert.equal(diff.counts.introduced, 1);
    assert.equal(diff.counts.persisting, 1);
    assertPrivate(diff, debt, [tokenA, tokenB]);
    assert.equal(compare(before, after, 0, ["--fail-on", "none"]).status, "pass");
  });
  check("removing a previously observed finding resolves it on a complete scan", () => {
    fs.unlinkSync(path.join(debt, "src", "credential.js"));
    const removed = snapshot(debt, "removed");
    const diff = compare(after, removed);
    assert.equal(diff.counts.resolved, 1);
    assert.equal(diff.counts.persisting, 1);
    assert.equal(diff.counts.introduced, 0);
  });

  const rotation = healthyProject(path.join(temporary, "rotation"));
  writeFixtureFile(rotation, "credential.js", 'const token = "' + tokenA + '";\n');
  const rotationBefore = snapshot(rotation, "rotation-before");
  check("a credential change at the same location is new material debt", () => {
    writeFixtureFile(rotation, "credential.js", 'const token = "' + tokenB + '";\n');
    const changed = snapshot(rotation, "rotation-after");
    const diff = compare(rotationBefore, changed, 1);
    assert.equal(diff.counts.introduced, 1);
    assert.equal(diff.counts.resolved, 1);
  });
  check("line moves alone preserve stable credential identity", () => {
    writeFixtureFile(rotation, "credential.js", '\n\nconst token = "' + tokenA + '";\n');
    const shifted = snapshot(rotation, "shifted");
    const diff = compare(rotationBefore, shifted);
    assert.equal(diff.counts.persisting, 1);
    assert.equal(diff.counts.introduced, 0);
    assert.equal(diff.counts.resolved, 0);
  });
  check("duplicate occurrences are counted and an extra copy is a regression", () => {
    writeFixtureFile(rotation, "credential.js", 'const tokens = ["' + tokenA + '", "' + tokenA + '"];\n');
    const duplicates = snapshot(rotation, "duplicates");
    assert.equal(secretFindings(duplicates.document.report).length, 2);
    const diff = compare(rotationBefore, duplicates, 1);
    assert.equal(diff.counts.persisting, 1);
    assert.equal(diff.counts.introduced, 1);
  });

  check("an unterminated private-key header does not hide other credential patterns", () => {
    const mixed = healthyProject(path.join(temporary, "malformed-key"));
    const aws = awsKey("malformed-key");
    writeFixtureFile(mixed, "mixed.txt", privateKeyHeader() + "\n" + tokenA + "\n" + aws + "\n");
    const captured = snapshot(mixed, "malformed-key");
    assert.equal(captured.document.report.coverage.complete, true);
    assert.deepEqual(secretFindings(captured.document.report).map((item) => item.ruleId).sort(), ["SECRET001", "SECRET002", "SECRET003"]);
    assertPrivate(captured.document, mixed, [tokenA, aws]);
  });
  check("repeated complete private-key shapes retain occurrence multiplicity", () => {
    const keys = healthyProject(path.join(temporary, "repeated-keys"));
    const block = privateKeyHeader() + "\n" + "A".repeat(80) + "\n-----END PRIVATE KEY-----\n";
    writeFixtureFile(keys, "keys.txt", block);
    const single = snapshot(keys, "key-single");
    writeFixtureFile(keys, "keys.txt", block + block);
    const repeated = snapshot(keys, "key-repeated");
    assert.equal(secretFindings(repeated.document.report).length, 2);
    const diff = compare(single, repeated, 1);
    assert.equal(diff.counts.introduced, 1);
    assert.equal(diff.counts.persisting, 1);
  });
  check("unsupported C1 and bidi paths produce portable incomplete evidence", () => {
    const controls = healthyProject(path.join(temporary, "unicode-controls"));
    for (const relative of ["unsafe-\u0085.js", "unsafe-\u202e.js"]) writeFixtureFile(controls, relative, tokenA);
    const report = scan(controls, 4);
    assert.equal(report.coverage.complete, false);
    assert(report.coverage.issues.some((issue) => issue.code === "UNSUPPORTED_PATH" && issue.path === "."));
    const captured = snapshot(controls, "unicode-controls", 4);
    assert.equal(captured.document.report.coverage.complete, false);
    assertPrivate(captured.document, controls, [tokenA]);
  });
  check("bare and suffixed environment files are inspected when not ignored", () => {
    const env = healthyProject(path.join(temporary, "environment"), { ignoreEnv: false });
    writeFixtureFile(env, ".env", "VALUE=" + tokenA + "\n");
    writeFixtureFile(env, ".env.production", "VALUE=" + tokenB + "\n");
    const report = scan(env, 1);
    assert.equal(report.coverage.complete, true);
    const files = secretFindings(report).map((item) => item.location.file).sort();
    assert.deepEqual(files, [".env", ".env.production"]);
  });
  check("policy exclusions remain explicit without following outside symlinks", () => {
    const excluded = healthyProject(path.join(temporary, "exclusions"));
    const outside = writeFixtureFile(temporary, "outside.txt", tokenA);
    writeFixtureFile(excluded, "binary.dat", Buffer.from([0, 1, 2, 3]));
    fs.symlinkSync(outside, path.join(excluded, "outside.js"));
    const report = scan(excluded);
    assert.equal(report.coverage.complete, true);
    assert.equal(secretFindings(report).length, 0);
    assert.equal(report.coverage.counts.symlinksSkipped, 1);
    assert.equal(report.coverage.counts.unsupportedFiles, 1);
  });

  let incompleteEvidence;
  for (const [limit, value, issue] of [
    ["maxFiles", 1, "MAX_FILES"],
    ["maxFileBytes", 1, "MAX_FILE_BYTES"],
    ["maxTotalBytes", 1, "MAX_TOTAL_BYTES"],
    ["maxDirectories", 1, "MAX_DIRECTORIES"],
    ["maxEntries", 1, "MAX_ENTRIES"],
    ["maxDepth", 0, "MAX_DEPTH"],
    ["maxFindings", 1, "MAX_FINDINGS"]
  ]) {
    check(limit + " exhaustion returns incomplete even with failOn none", () => {
      const limited = healthyProject(path.join(temporary, "limited-" + limit));
      writeFixtureFile(limited, "credential.js", tokenA + "\n" + tokenB + "\n");
      writeFixtureFile(limited, "veyrost.config.json", JSON.stringify({ [limit]: value, failOn: "none" }));
      const report = scan(limited, 4);
      assert.equal(report.coverage.complete, false);
      assert(report.coverage.issues.some((item) => item.code === issue), issue + " must be disclosed");
      if (limit === "maxFiles") incompleteEvidence = snapshot(limited, "incomplete", 4);
    });
  }
  check("installed inspect localizes all 15 human summaries while retaining complete/incomplete exits", () => {
    const headings = {
      en:"VEYROST REVIEW SNAPSHOT", tg:"Сабти ҳолати VEYROST", ru:"Снимок VEYROST",
      uz:"VEYROST holat nusxasi", tr:"VEYROST anlık görüntüsü", es:"Instantánea VEYROST",
      fr:"Instantané VEYROST", de:"VEYROST-Momentaufnahme", pt:"Instantâneo VEYROST",
      it:"Istantanea VEYROST", id:"Snapshot VEYROST", az:"VEYROST vəziyyət qeydi",
      zh:"VEYROST 快照", hi:"VEYROST स्नैपशॉट", ja:"VEYROST スナップショット"
    };
    for (const [capture, code] of [[cleanEvidence, 0], [incompleteEvidence, 4]]) {
      const before = fs.readFileSync(capture.file);
      const args = ["inspect", capture.file];
      const plain = run(reviewBin, args, code, consumer).stdout;
      const machine = run(reviewBin, [...args, "--json"], code, consumer).stdout;
      for (const [locale, heading] of Object.entries(headings)) {
        const result = run(reviewBin, [...args, "--locale", locale], code, consumer);
        assert.equal(result.stderr, "");
        assert.ok(result.stdout.startsWith(heading + "\n"));
        if (locale === "en") assert.equal(result.stdout, plain);
        else assert.ok(result.stdout.includes(code === 0 ? "(COMPLETE)" : "(INCOMPLETE)"));
        assert.equal(result.stdout.includes("[PROVISIONAL]"), code === 4);
        assert.ok(result.stdout.includes(capture.document.report.generatedAt));
        assert.ok(!result.stdout.includes(capture.file));
        const destination=path.join(evidence,`inspect-confirm-${code}-${locale}.txt`);
        const confirmation=run(reviewBin,[...args,"--locale",locale,"--output",destination],code,consumer);
        assert.equal(fs.readFileSync(destination,"utf8"),result.stdout);
        if(locale==="en") assert.equal(confirmation.stdout,"Inspection written to "+destination+"\n");
        else {
          assert.ok(confirmation.stdout.endsWith(code + ({zh:"。",hi:"।",ja:"。"}[locale] ?? ".") + "\n"));
          assert.ok(!confirmation.stdout.includes(destination));
          assert.doesNotMatch(confirmation.stdout,/Inspection written to/);
        }
      }
      const localized = run(reviewBin, [...args, "--locale", "tg"], code, consumer);
      const saved = path.join(evidence, `localized-inspect-${code}.txt`);
      run(reviewBin, [...args, "--locale", "tg", "--output", saved], code, consumer);
      assert.equal(fs.readFileSync(saved, "utf8"), localized.stdout);
      const refused = run(reviewBin, [...args, "--json", "--locale=en"], 2, consumer);
      assert.match(refused.stderr, /--locale.*text.*--json/i);
      assert.equal(refused.stdout, "");
      assert.equal(run(reviewBin, [...args, "--json"], code, consumer).stdout, machine);
      assert.deepEqual(fs.readFileSync(capture.file), before);
    }
  });
  check("installed compact Markdown localizes aggregate summaries without changing complete/incomplete gates", () => {
    const headings = {
      en:"VEYROST REVIEW", tg:"Баррасии VEYROST", ru:"Сравнение VEYROST",
      uz:"VEYROST taqqoslash", tr:"VEYROST inceleme", es:"Revisión VEYROST",
      fr:"Comparaison VEYROST", de:"VEYROST-Vergleich", pt:"Revisão VEYROST",
      it:"Revisione VEYROST", id:"Tinjauan VEYROST", az:"VEYROST baxışı",
      zh:"VEYROST 审查", hi:"VEYROST समीक्षा", ja:"VEYROST レビュー"
    };
    for (const [after,code] of [[cleanEvidence,0],[incompleteEvidence,4]]) {
      const args=["compare",cleanEvidence.file,after.file,"--fail-on","none"];
      const json=run(reviewBin,[...args,"--format","summary-json"],code,consumer).stdout;
      const plain=run(reviewBin,[...args,"--format","summary-md"],code,consumer).stdout;
      for (const [locale,heading] of Object.entries(headings)) {
        const result=run(reviewBin,[...args,"--format","summary-md","--locale",locale],code,consumer);
        assert.equal(result.stderr,"");
        assert.ok(result.stdout.startsWith("# "+heading+" — "));
        assert.match(result.stdout,/^## /m);
        assert.equal(result.stdout.includes("\\[PROVISIONAL\\]"),code===4);
        assert.doesNotMatch(result.stdout,/fingerprint|policyFingerprint|generatedAt|ruleId|digest|\.json:/i);
        assert.ok(!result.stdout.includes(cleanEvidence.file));
        if(locale==="en") assert.equal(result.stdout,plain);
        else assert.notEqual(result.stdout,plain);
        const destination=path.join(evidence,`markdown-confirm-${code}-${locale}.md`);
        const confirmation=run(reviewBin,[...args,"--format","summary-md","--locale",locale,"--output",destination],code,consumer);
        assert.equal(fs.readFileSync(destination,"utf8"),result.stdout);
        if(locale==="en") assert.equal(confirmation.stdout,"Review written to "+destination+"\n");
        else {
          assert.ok(confirmation.stdout.endsWith(code + ({zh:"。",hi:"।",ja:"。"}[locale] ?? ".") + "\n"));
          assert.ok(!confirmation.stdout.includes(destination));
          assert.doesNotMatch(confirmation.stdout,/Review written to/);
        }
      }
      const localized=run(reviewBin,[...args,"--format","summary-md","--locale","tg"],code,consumer);
      const saved=path.join(evidence,`localized-summary-${code}.md`);
      run(reviewBin,[...args,"--format","summary-md","--locale","tg","--output",saved],code,consumer);
      assert.equal(fs.readFileSync(saved,"utf8"),localized.stdout);
      assert.equal(run(reviewBin,[...args,"--format","summary-json"],code,consumer).stdout,json);
    }
  });
  check("installed inspect compact Markdown uses existing localized summary and preserves coverage exits", () => {
    for(const [capture,code] of [[cleanEvidence,0],[incompleteEvidence,4]]) {
      const input=fs.readFileSync(capture.file),base=["inspect",capture.file];
      const machine=run(reviewBin,[...base,"--json"],code,consumer).stdout;
      for(const locale of [undefined,"en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"]){
        const args=locale===undefined?base:[...base,"--locale",locale];
        const plain=run(reviewBin,args,code,consumer).stdout;
        const result=run(reviewBin,[...args,"--format","markdown"],code,consumer);
        const [title,...fields]=plain.trimEnd().split("\n");
        assert.ok(result.stdout.startsWith("# "+title+"\n\n"));
        assert.equal(fields.length,8);
        assert.equal(result.stdout.split("\n").filter(line=>line.startsWith("- ")).length,7);
        assert.equal(result.stdout.includes("\\[PROVISIONAL\\]"),code===4);
        assert.doesNotMatch(result.stdout,/fingerprint|policyFingerprint|digest|ruleId|\.json:/i);
        const output=path.join(evidence,`inspect-markdown-${code}-${locale??"default"}.md`);
        const saved=run(reviewBin,[...args,"--format=markdown","--output",output,"--quiet-save"],code,consumer);
        assert.equal(saved.stdout,"");
        assert.equal(saved.stderr,"");
        assert.equal(fs.readFileSync(output,"utf8"),result.stdout);
        const blocked=run(reviewBin,[...args,"--format=markdown","--output",output],2,consumer);
        assert.equal(blocked.stdout,"");
        assert.match(blocked.stderr,/never overwritten/i);
        assert.equal(fs.readFileSync(output,"utf8"),result.stdout);
      }
      assert.equal(run(reviewBin,[...base,"--json"],code,consumer).stdout,machine);
      assert.deepEqual(fs.readFileSync(capture.file),input);
    }
  });
  check("installed explicit inspect text/json formats mirror existing compact outputs in all locales", () => {
    assert.match(run(reviewBin,["inspect","--help"]).stdout,/--format TYPE: text \(default\), json \(compact summary\), or markdown/);
    for (const [capture,code] of [[cleanEvidence,0],[incompleteEvidence,4]]) {
      const base=["inspect",capture.file];
      const input=fs.readFileSync(capture.file);
      const machine=run(reviewBin,[...base,"--json"],code,consumer).stdout;
      assert.equal(run(reviewBin,[...base,"--format","json"],code,consumer).stdout,machine);
      assert.equal(run(reviewBin,[...base,"--format=json"],code,consumer).stdout,machine);
      const output=path.join(evidence,`explicit-inspect-json-${code}.json`);
      assert.equal(run(reviewBin,[...base,"--format=json","--output",output],code,consumer).stdout,
        `Inspection written to ${output}\n`);
      assert.equal(fs.readFileSync(output,"utf8"),machine);
      assert.match(run(reviewBin,[...base,"--format=json","--output",output],2,consumer).stderr,/never overwritten/i);
      assert.equal(fs.readFileSync(output,"utf8"),machine);
      for (const locale of [undefined,"en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"]) {
        const args=locale===undefined?base:[...base,"--locale",locale];
        const body=run(reviewBin,args,code,consumer).stdout;
        assert.equal(run(reviewBin,[...args,"--format","text"],code,consumer).stdout,body);
        assert.equal(run(reviewBin,[...args,"--format=text"],code,consumer).stdout,body);
        const destination=path.join(evidence,`explicit-inspect-text-${code}-${locale??"default"}.txt`);
        const quiet=run(reviewBin,[...args,"--format=text","--output",destination,"--quiet-save"],code,consumer);
        assert.equal(quiet.stdout,"");
        assert.equal(quiet.stderr,"");
        assert.equal(fs.readFileSync(destination,"utf8"),body);
        const blocked=run(reviewBin,[...args,"--format=text","--output",destination,"--quiet-save"],2,consumer);
        assert.equal(blocked.stdout,"");
        assert.match(blocked.stderr,/never overwritten/i);
        assert.equal(fs.readFileSync(destination,"utf8"),body);
      }
      assert.deepEqual(fs.readFileSync(capture.file),input);
    }
    const absent=path.join(evidence,"unavailable-format-artifact.json");
    const output=path.join(evidence,"never-created-invalid-alias.json");
    for(const flags of [["--format=json","--json"],["--json","--format=text"],
      ["--format=text","--format=markdown"],["--format=json","--locale=tg"],
      ["--format=json","--quiet-save"]]) {
      const result=run(reviewBin,["inspect",absent,"--output",output,...flags],2,consumer);
      assert.equal(result.stdout,"");
      assert.match(result.stderr,/more than once|--locale.*JSON|--quiet-save.*--output/);
      assert(!fs.existsSync(output));
    }
  });
  check("installed inspect short aliases preserve canonical content, locale and exit status", () => {
    const help=run(reviewBin,["inspect","--help"]).stdout;
    assert.match(help,/Format aliases: terminal = text; md = markdown\./);
    for(const [capture,code] of [[cleanEvidence,0],[incompleteEvidence,4]]){
      const base=["inspect",capture.file];
      const original=fs.readFileSync(capture.file);
      for(const [alias,canonical] of [["terminal","text"],["md","markdown"]]){
        for(const locale of ["en","tg","ja"]){
          const args=[...base,"--locale",locale];
          const body=run(reviewBin,[...args,"--format",canonical],code,consumer).stdout;
          assert.equal(run(reviewBin,[...args,"--format",alias],code,consumer).stdout,body);
          const file=path.join(evidence,`installed-inspect-${alias}-${locale}-${code}.txt`);
          const saved=run(reviewBin,[...args,`--format=${alias}`,"--output",file,"--quiet-save"],code,consumer);
          assert.equal(saved.stdout,"");
          assert.equal(saved.stderr,"");
          assert.equal(fs.readFileSync(file,"utf8"),body);
          const duplicate=run(reviewBin,[...args,"--format",alias,"--format",canonical],2,consumer);
          assert.equal(duplicate.stdout,"");
          assert.match(duplicate.stderr,/more than once/);
        }
      }
      assert.deepEqual(fs.readFileSync(capture.file),original);
    }
  });
  check("installed quiet compact saves retain report bytes, status and error diagnostics", () => {
    for(const [capture,code] of [[cleanEvidence,0],[incompleteEvidence,4]]) {
      for(const args of [
        ["inspect",capture.file],
        ["compare",cleanEvidence.file,capture.file,"--format","summary","--fail-on","none"],
        ["compare",cleanEvidence.file,capture.file,"--format","summary-md","--fail-on","none"],
      ]){
        for(const locale of [undefined,"tg","az","zh","hi","ja"]){
          const opts=locale===undefined?args:[...args,"--locale",locale];
          const body=run(reviewBin,opts,code,consumer).stdout;
          const format=args.includes("summary-md")?"markdown":args.includes("summary")?"summary":"inspect";
          const saved=path.join(evidence,`quiet-${code}-${format}-${locale??"default"}.txt`);
          const quiet=run(reviewBin,[...opts,"--quiet-save","--output",saved],code,consumer);
          assert.equal(quiet.stdout,"");
          assert.equal(quiet.stderr,"");
          assert.equal(fs.readFileSync(saved,"utf8"),body);
          const failed=run(reviewBin,[...opts,"--quiet-save","--output",saved],2,consumer);
          assert.equal(failed.stdout,"");
          assert.ok(failed.stderr);
          assert.equal(fs.readFileSync(saved,"utf8"),body);
        }
      }
    }
    const invalid=run(reviewBin,["inspect",cleanEvidence.file,"--quiet-save"],2,consumer);
    assert.equal(invalid.stdout,"");
    assert.match(invalid.stderr,/--quiet-save.*--output/);
  });
  check("incomplete comparisons are never clean and do not invent resolutions", () => {
    const diff = compare(before, incompleteEvidence, 4, ["--fail-on", "none"]);
    assert.equal(diff.comparable, false);
    assert.equal(diff.status, "incomplete");
    assert.equal(diff.counts.resolved, 0);
    assert.equal(diff.resolved.length, 0);
    assert(diff.counts.unobserved >= 1);
  });
  for (const format of ["text", "markdown", "html", "svg", "badge"]) {
    check("legacy " + format + " prominently discloses incomplete coverage", () => {
      const limited = path.join(temporary, "limited-maxFiles");
      assert.match(run(legacyBin, [limited, "--format", format], 4).stdout, /INCOMPLETE/i);
    });
  }
  check("binary and invalid UTF8 selected text cannot masquerade as a clean scan", () => {
    for (const [name, bytes] of [["binary", Buffer.from([0, 1, 2])], ["utf8", Buffer.from([0xc3, 0x28])]]) {
      const invalid = healthyProject(path.join(temporary, name));
      writeFixtureFile(invalid, "selected.txt", bytes);
      writeFixtureFile(invalid, "veyrost.config.json", JSON.stringify({ failOn: "none" }));
      const report = scan(invalid, 4);
      assert.equal(report.coverage.complete, false);
      assert(report.coverage.issues.length > 0);
    }
  });
  check("changed ignore policy is incomparable and thresholds alone are not policy", () => {
    const policy = healthyProject(path.join(temporary, "policy"));
    const original = snapshot(policy, "policy-before");
    writeFixtureFile(policy, "veyrost.config.json", JSON.stringify({ failOn: "none" }));
    const thresholdOnly = snapshot(policy, "threshold-only");
    assert.equal(compare(original, thresholdOnly).comparable, true);
    writeFixtureFile(policy, "veyrost.config.json", JSON.stringify({ ignorePatterns: ["unused/**"], failOn: "none" }));
    const changedPolicy = snapshot(policy, "policy-after");
    const diff = compare(original, changedPolicy, 4, ["--fail-on", "none"]);
    assert.equal(diff.status, "incompatible");
    assert.equal(diff.counts.resolved, 0);
  });
  check("corrupted evidence fails digest validation", () => {
    const altered = modifiedSnapshot(before, "bad-digest", (doc) => { doc.report.findings[0].title = "changed"; }, false);
    run(reviewBin, ["compare", before.file, altered.file], 2);
  });
  check("re-signed hostile snapshot paths and control strings still fail validation", () => {
    for (const value of ["../outside.js", "/outside.js", "C:\\outside.js", "safe\u001b[31m.js"]) {
      const invalid = modifiedSnapshot(before, "hostile-path", (doc) => { doc.report.findings[0].location.file = value; });
      const result = run(reviewBin, ["compare", before.file, invalid.file], 2);
      assert(!result.stderr.includes("\u001b"), "terminal diagnostics must not echo escape sequences");
    }
    const invalid = modifiedSnapshot(before, "hostile-message", (doc) => { doc.report.findings[0].message = "bad\u001b[31mmessage"; });
    const result = run(reviewBin, ["compare", before.file, invalid.file], 2);
    assert(!result.stderr.includes("\u001b"));
  });
  check("compare provides all documented formats with safely escaped filenames", () => {
    const hostile = healthyProject(path.join(temporary, "hostile-filename"));
    writeFixtureFile(hostile, "<img src=x onerror=alert(1)>.js", tokenA);
    const hostileEvidence = snapshot(hostile, "hostile");
    for (const format of ["text", "json", "markdown", "html"]) {
      const rendered = run(reviewBin, ["compare", cleanEvidence.file, hostileEvidence.file, "--format", format], 1).stdout;
      assert(rendered.length > 50);
      if (format === "html") {
        assert(!rendered.includes("<img src=x"), "filename must not become an HTML element");
        assert.match(rendered, /&lt;img/);
      }
    }
  });
  check("output never overwrites source, existing evidence, or symlink targets", () => {
    const readme = path.join(clean, "README.md");
    const original = fs.readFileSync(readme, "utf8");
    run(legacyBin, [clean, "--output", readme], 2);
    run(reviewBin, ["snapshot", clean, "--output", readme], 2);
    run(reviewBin, ["snapshot", clean, "--output", cleanEvidence.file], 2);
    const inside = path.join(clean, "new-evidence.json");
    run(reviewBin, ["snapshot", clean, "--output", inside], 2);
    assert(!fs.existsSync(inside));
    const accidental = path.join(evidence, "not-a-directory");
    const directoryMarker = accidental + "/child/..";
    for (const [command, args] of [
      [legacyBin, [clean]],
      [reviewBin, ["snapshot", clean]],
      [reviewBin, ["compare", cleanEvidence.file, cleanEvidence.file]],
      [reviewBin, ["inspect", cleanEvidence.file]]
    ]) {
      const result = run(command, [...args, "--output", directoryMarker], 2);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /Output must name a file, not a directory path/);
      assert(!fs.existsSync(accidental), "a directory marker must not create its normalized filename");
    }
    const link = path.join(evidence, "symlink.json");
    fs.symlinkSync(readme, link);
    run(reviewBin, ["snapshot", clean, "--output", link], 2);
    run(legacyBin, [clean, "--output", link], 2);
    assert.equal(fs.readFileSync(readme, "utf8"), original);
    assert.equal(JSON.parse(fs.readFileSync(cleanEvidence.file, "utf8")).digest.value, cleanEvidence.document.digest.value);
  });
  check("oversized valid configuration is rejected by both installed CLIs", () => {
    const configured = healthyProject(path.join(temporary, "oversized-config"));
    writeFixtureFile(configured, "veyrost.config.json", "{}" + " ".repeat(65536));
    run(legacyBin, [configured, "--format", "json"], 2);
    const destination = path.join(evidence, "oversized-config.json");
    run(reviewBin, ["snapshot", configured, "--output", destination], 2);
    assert(!fs.existsSync(destination), "failed capture must not create evidence");
  });
  check("oversized otherwise-valid snapshot is rejected before an unbounded read", () => {
    const file = path.join(evidence, "oversized-input.json");
    const descriptor = fs.openSync(file, "wx");
    try {
      fs.writeSync(descriptor, JSON.stringify(before.document));
      const spaces = Buffer.alloc(65536, 32);
      for (let bytes = 0; bytes <= 32 * 1024 * 1024; bytes += spaces.length) fs.writeSync(descriptor, spaces);
    } finally { fs.closeSync(descriptor); }
    run(reviewBin, ["compare", before.file, file], 2);
  });
  check("missing CLI values are usage errors in both installed binaries", () => {
    run(legacyBin, [clean, "--output"], 2);
    run(legacyBin, [clean, "--config", "--format", "json"], 2);
    run(reviewBin, ["snapshot", clean, "--output"], 2);
    run(reviewBin, ["compare", before.file, after.file, "--fail-on"], 2);
  });
  console.log("PACKAGE_SMOKE_RESULT " + JSON.stringify({
    checks: results.length, passed: results.length, failed: 0,
    node: process.version, platform: process.platform, architecture: process.arch,
    execution: "npm-packed, offline locally installed binaries; synthetic temporary targets",
    cases: results
  }));
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
