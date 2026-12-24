import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd, timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-inspect-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "example project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local project\n\nTest file.\n");
  return { root, project };
}

test("inspect validates one saved snapshot and gives a brief summary without paths or rewriting it", (t) => {
  const { root, project } = fixture(t);
  const snapshot = path.join(root, "-private-name.json");
  const capture = run(root, "snapshot", project, "-o", snapshot);
  assert.equal(capture.status, 0, capture.stderr);
  const original = fs.readFileSync(snapshot, "utf8");
  const { report } = JSON.parse(original);
  fs.renameSync(project, path.join(root, "relocated source"));
  const result = run(root, "inspect", "--", path.basename(snapshot));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.ok(result.stdout.includes("Captured (UTC): " + report.generatedAt));
  assert.ok(result.stdout.includes("Tool: " + report.tool + " " + report.version));
  assert.match(result.stdout, /^Coverage: COMPLETE for the declared policy$/m);
  assert.ok(result.stdout.includes("Score: " + report.summary.score + "/100"));
  assert.ok(result.stdout.includes("Findings recorded: " + report.summary.findings));
  assert.match(result.stdout, /does not verify authenticity or run a comparison/i);
  assert.doesNotMatch(result.stdout, /README|private-name|example project|sha256/i);
  assert.equal(fs.readFileSync(snapshot, "utf8"), original);
});

test("inspect prints the incomplete status of valid saved evidence, without suggesting a gate passed", (t) => {
  const { root, project } = fixture(t);
  const snapshot = path.join(root, "capture.json");
  fs.writeFileSync(path.join(project, "ordinary second file.txt"), "Ordinary content\n");
  fs.writeFileSync(path.join(project, "veyrost.config.json"), '{"maxFiles":1}\n');
  const capture = run(root, "snapshot", project, "-o", snapshot);
  assert.equal(capture.status, 4, capture.stderr);
  const { report } = JSON.parse(fs.readFileSync(snapshot, "utf8"));
  const result = run(root, "inspect", snapshot);
  assert.equal(result.status, 4, result.stderr);
  assert.equal(result.stderr, "");
  assert.match(result.stdout, /^Coverage: INCOMPLETE$/m);
  assert.match(result.stdout, /^Score: .*provisional/im);
  assert.ok(result.stdout.includes("Coverage issues recorded: " + report.coverage.issues.length));
  assert.doesNotMatch(result.stdout, /ordinary second file|README|PASS|exits 0/i);
});

test("inspect rejects invalid input and options without outputting paths or creating a file", (t) => {
  const { root, project } = fixture(t);
  fs.writeFileSync(path.join(root, "private-invalid.json"), "{bad}");
  for (const [args, expected] of [
    [[], /requires exactly one SNAPSHOT\.json/i],
    [[""], /SNAPSHOT\.json path cannot be empty/i],
    [[project], /SNAPSHOT\.json: .*regular file/i],
    [["private-invalid.json"], /SNAPSHOT\.json: .*JSON/i],
    [["private-missing.json"], /SNAPSHOT\.json: /i],
    [["private-invalid.json", "--output", "not-written.txt"], /SNAPSHOT\.json: .*JSON/i],
    [["private-missing.json", "--output", "nowhere/out.txt"], /Output directory is unavailable/i],
    [["private-invalid.json", "--format=html"], /Inspect format must be text/i],
    [["private-invalid.json", "--format=json"], /SNAPSHOT\.json: .*JSON/i],
    [["private-invalid.json", "--format=text"], /SNAPSHOT\.json: .*JSON/i],
    [["private-invalid.json", "--json", "--json"], /more than once/i],
    [["private-invalid.json", "--json"], /SNAPSHOT\.json: .*JSON/i]
  ]) {
    const result = run(root, "inspect", ...args);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, expected);
    assert.doesNotMatch(result.stderr, /private-invalid|private-missing|example project|not-written/);
  }
  assert.equal(fs.existsSync(path.join(root, "not-written.txt")), false);
});

test("inspect --json emits only the compact summary and keeps the recorded coverage exit code", (t) => {
  const { root, project } = fixture(t);
  fs.writeFileSync(path.join(project, "private fixture detail.txt"), "Ordinary content\n");
  for (const expected of [0, 4]) {
    if (expected === 4) fs.writeFileSync(path.join(project, "veyrost.config.json"), '{"maxFiles":1}\n');
    const snapshot = path.join(root, `capture-${expected}.json`);
    assert.equal(run(root, "snapshot", project, "-o", snapshot).status, expected);
    const original = fs.readFileSync(snapshot, "utf8");
    const { report } = JSON.parse(original);
    const { filesRead, filesDiscovered, bytesRead } = report.coverage.counts;
    const result = run(root, "inspect", "--json", snapshot);
    assert.equal(result.status, expected, result.stderr);
    assert.equal(result.stderr, "");
    assert.deepEqual(JSON.parse(result.stdout), {
      capturedAt: report.generatedAt,
      tool: report.tool,
      toolVersion: report.version,
      coverage: { complete: expected === 0, filesRead, filesDiscovered, bytesRead, issues: report.coverage.issues.length },
      score: { value: report.summary.score, grade: report.summary.grade, provisional: expected === 4 },
      findings: report.summary.findings
    });
    assert.doesNotMatch(result.stdout, /private fixture detail|example project|capture-[04]\.json|policyFingerprint|digest/);
    assert.equal(fs.readFileSync(snapshot, "utf8"), original);
  }
});

test("inspect saves the same summary to a new file and does not overwrite an existing one", (t) => {
  const { root, project } = fixture(t);
  fs.writeFileSync(path.join(project, "Another ordinary file.txt"), "Ordinary content\n");
  for (const expected of [0, 4]) {
    if (expected === 4) fs.writeFileSync(path.join(project, "veyrost.config.json"), '{"maxFiles":1}\n');
    const snapshot = path.join(root, `input-${expected}.json`);
    assert.equal(run(root, "snapshot", project, "-o", snapshot).status, expected);
    const original = fs.readFileSync(snapshot, "utf8");
    for (const format of ["text", "json"]) {
      const args = ["inspect", snapshot, ...(format === "json" ? ["--json"] : [])];
      const output = path.join(root, `short-${expected}.${format}`);
      const summary = run(root, ...args);
      assert.equal(summary.status, expected, summary.stderr);
      const saved = run(root, ...args, "--output", output);
      assert.equal(saved.status, expected, saved.stderr);
      assert.equal(saved.stderr, "");
      assert.equal(saved.stdout, `Inspection written to ${output}\n`);
      assert.equal(fs.readFileSync(output, "utf8"), summary.stdout);
      const blocked = run(root, ...args, "-o", output);
      assert.equal(blocked.status, 2);
      assert.equal(blocked.stdout, "");
      assert.match(blocked.stderr, /never overwritten/i);
      assert.equal(fs.readFileSync(output, "utf8"), summary.stdout);
    }
    const blockedInputOverwrite = run(root, "inspect", snapshot, "--output", snapshot);
    assert.equal(blockedInputOverwrite.status, 2);
    assert.match(blockedInputOverwrite.stderr, /never overwritten/i);
    assert.equal(fs.readFileSync(snapshot, "utf8"), original);
  }
});

test("inspect text locale is explicit, with the same saved aggregate values and exit for all 15 languages", (t) => {
  const { root, project } = fixture(t);
  fs.writeFileSync(path.join(project, "private-local-fixture.txt"), "Ordinary content\n");
  const headings = {
    en:"VEYROST REVIEW SNAPSHOT", tg:"Сабти ҳолати VEYROST", ru:"Снимок VEYROST",
    uz:"VEYROST holat nusxasi", tr:"VEYROST anlık görüntüsü", es:"Instantánea VEYROST",
    fr:"Instantané VEYROST", de:"VEYROST-Momentaufnahme", pt:"Instantâneo VEYROST",
    it:"Istantanea VEYROST", id:"Snapshot VEYROST", az:"VEYROST vəziyyət qeydi",
      zh:"VEYROST 快照", hi:"VEYROST स्नैपशॉट", ja:"VEYROST スナップショット"
  };
  for (const expected of [0, 4]) {
    if (expected === 4) fs.writeFileSync(path.join(project, "veyrost.config.json"), '{"maxFiles":1}\n');
    const snapshot = path.join(root, `private-snapshot-${expected}.json`);
    assert.equal(run(root, "snapshot", project, "-o", snapshot).status, expected);
    const original = fs.readFileSync(snapshot, "utf8");
    const { report } = JSON.parse(original);
    const { filesRead, filesDiscovered, bytesRead } = report.coverage.counts;
    const plain = run(root, "inspect", snapshot);
    const machine = run(root, "inspect", snapshot, "--json");
    assert.equal(plain.status, expected);
    assert.equal(machine.status, expected);
    for (const [locale, heading] of Object.entries(headings)) {
      const result = run(root, "inspect", snapshot, "--locale=" + locale);
      assert.equal(result.status, expected, result.stderr);
      assert.equal(result.stderr, "");
      const lines = result.stdout.trimEnd().split("\n");
      assert.equal(lines.length, 9);
      assert.equal(lines[0], heading);
      assert.ok(lines[1].endsWith(report.generatedAt));
      assert.ok(lines[2].endsWith(report.tool + " " + report.version));
      if (locale === "en") assert.equal(lines[3], expected === 0 ? "Coverage: COMPLETE for the declared policy" : "Coverage: INCOMPLETE");
      else assert.ok(lines[3].includes(expected === 0 ? "(COMPLETE)" : "(INCOMPLETE)"));
      assert.ok(lines[4].includes(filesRead + "/" + filesDiscovered + " · " + bytesRead));
      assert.ok(lines[5].includes(report.summary.score + "/100 (" + report.summary.grade + ")"));
      assert.equal(lines[5].includes("[PROVISIONAL]"), expected === 4);
      assert.ok(lines[6].endsWith(": " + report.summary.findings));
      assert.ok(lines[7].endsWith(": " + report.coverage.issues.length));
      if (locale === "en") assert.equal(result.stdout, plain.stdout);
      else {
        assert.notEqual(result.stdout, plain.stdout);
        assert.notEqual(lines[8], plain.stdout.trimEnd().split("\n")[8]);
      }
      assert.doesNotMatch(result.stdout, /private-local-fixture|private-snapshot|example project|README|sha256|policyFingerprint|digest/i);
      if (locale === "tg") {
        const output = path.join(root, `localized-${expected}.txt`);
        const saved = run(root, "inspect", snapshot, "--locale", locale, "--output", output);
        assert.equal(saved.status, expected, saved.stderr);
        assert.equal(fs.readFileSync(output, "utf8"), result.stdout);
      }
    }
    // Presentation is opt-in and does not alter the established machine schema/bytes.
    assert.equal(run(root, "inspect", snapshot, "--json").stdout, machine.stdout);
    assert.equal(fs.readFileSync(snapshot, "utf8"), original);
  }
});

test("inspect locale cannot be combined with JSON, repeated or unrecognized; invalid intent is rejected before reading/writing", (t) => {
  const { root } = fixture(t);
  const output = path.join(root, "must-not-write.txt");
  for (const [extra, expected] of [
    [["--locale", "tg", "--json"], /--locale.*text.*--json/i],
    [["--json", "--locale=en"], /--locale.*text.*--json/i],
    [["--locale", "tg", "--locale=ru"], /more than once/i],
    [["--locale", "private-invalid-locale"], /locale must be one of/i],
    [["--locale="], /requires a value/i]
  ]) {
    const result = run(root, "inspect", "missing-private.json", "--output", output, ...extra);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, expected);
    assert.doesNotMatch(result.stderr, /missing-private|private-invalid-locale|must-not-write/);
    assert.equal(fs.existsSync(output), false);
  }
  const help = run(root, "inspect", "--help");
  assert.match(help.stdout, /--locale.*en, tg, ru, uz, tr, es, fr, de, pt/);
  assert.equal(help.stdout, run(root, "help", "inspect").stdout);
});
