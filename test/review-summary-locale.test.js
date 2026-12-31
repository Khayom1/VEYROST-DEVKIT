import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { REVIEW_LOCALES, reviewText } from "../src/review-locale.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const headings = {
  en: "VEYROST REVIEW", tg: "Баррасии VEYROST", ru: "Сравнение VEYROST",
  uz: "VEYROST taqqoslash", tr: "VEYROST inceleme", es: "Revisión VEYROST",
  fr: "Comparaison VEYROST", de: "VEYROST-Vergleich", pt: "Revisão VEYROST",
  it: "Revisione VEYROST", id: "Tinjauan VEYROST", az: "VEYROST baxışı",
      zh:"VEYROST 审查", hi:"VEYROST समीक्षा", ja:"VEYROST レビュー"
};

function originalEnglish(result) {
  const decision = !result.comparable
    ? "Comparison is provisional. Missing findings are unobserved, never confirmed resolved."
    : result.failOn === "none"
      ? "Finding threshold is disabled (none). Existing debt remains visible. Completeness and compatibility still apply."
      : result.status === "fail"
      ? `Introduced or worsened findings meet the ${result.failOn} threshold.`
      : `No introduced or worsened findings meet the ${result.failOn} threshold. Existing debt remains visible.`;
  const { score, counts, before, after, reasons } = result;
  const delta = score.delta >= 0 ? "+" + score.delta : score.delta;
  const coverage = (label, side) =>
    `${label} coverage: ${side.coverage.complete ? "COMPLETE" : "INCOMPLETE"} · Read ${side.coverage.counts.filesRead} of ${side.coverage.counts.filesDiscovered} enumerated files · ${side.coverage.counts.bytesRead} bytes read`;
  return [
    "VEYROST REVIEW — " + result.status.toUpperCase(), decision,
    `Exit code: ${result.exitCode} · threshold: ${result.failOn}`,
    `Score: ${score.before} → ${score.after}` + (score.provisional ? " [PROVISIONAL] — This is not a verified score change." : " (" + delta + ")"),
    `Introduced ${counts.introduced} · worsened ${counts.worsened} · persisting ${counts.persisting} · resolved ${counts.resolved} · unobserved ${counts.unobserved}`,
    (result.comparable ? "Check changes" : "Observed check changes (provisional)") +
      `: regressions ${counts.checkRegressions} · improvements ${counts.checkImprovements}`,
    ...(reasons.length ? ["Reasons: " + reasons.join(", ")] : []),
    coverage("Before", before), coverage("After", after),
    "Use --format text for individual findings, coverage issues and checks.", ""
  ].join("\n");
}

test("localized compact text is opt-in and retains aggregate outcome across all 15 locales", (t) => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-summary-locale-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const project = path.join(cwd, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local fixture\n");
  fs.writeFileSync(path.join(project, "private-fixture-file.txt"), "Ordinary sample content\n");
  fs.writeFileSync(path.join(project, "LICENSE"), "MIT License\n");
  const run = (status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, status, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  run(0, "snapshot", "project", "-o", "before.json");
  fs.unlinkSync(path.join(project, "LICENSE"));
  run(0, "snapshot", "project", "-o", "after.json");
  fs.writeFileSync(path.join(cwd, "partial-config.json"), '{"maxFileBytes":1}');
  run(4, "snapshot", "project", "--config", "../partial-config.json", "-o", "partial.json");
  fs.writeFileSync(path.join(cwd, "different-config.json"), '{"ignorePatterns":["private-fixture-file.txt"]}');
  run(0, "snapshot", "project", "--config", "../different-config.json", "-o", "different.json");
  assert.deepEqual(REVIEW_LOCALES, Object.keys(headings));

  for (const [status, second, threshold] of [
    [0, "before.json", "medium"], [1, "after.json", "medium"],
    [0, "after.json", "none"], [4, "partial.json", "none"],
    [4, "different.json", "none"]
  ]) {
    const args = ["compare", "before.json", second, "--fail-on", threshold];
    const fullBytes = run(status, ...args, "--json");
    const compactJson = run(status, ...args, "--format", "summary-json");
    const full = JSON.parse(fullBytes);
    const plain = run(status, ...args, "--format", "summary");
    assert.equal(plain, originalEnglish(full), "default English text retains all fields plus explicit check-change totals");
    const code = full.status.toUpperCase();
    for (const locale of REVIEW_LOCALES) {
      const text = run(status, ...args, "--format", "summary", "--locale=" + locale);
      assert.ok(text.startsWith(headings[locale] + " — "));
      if (locale === "en") {
        assert.equal(text, plain);
      } else {
        assert.notEqual(text, plain);
        assert.ok(text.split("\n")[0].includes("(" + code + ")"));
        assert.ok(text.includes("(" + threshold + ")"));
        assert.ok(text.includes(reviewText(locale, "Exit {exit} · threshold {threshold}", {
          exit: status, threshold: reviewText(locale, threshold) + " (" + threshold + ")"
        })));
        for (const [key, label] of [
          ["introduced", "Introduced"], ["worsened", "Worsened"], ["persisting", "Persisting debt"],
          ["resolved", "Resolved"], ["unobserved", "Unobserved — resolution unconfirmed"]
        ]) assert.ok(text.includes(reviewText(locale, label) + ": " + full.counts[key]));
        if (full.comparable && threshold === "none") {
          assert.ok(text.includes(reviewText(locale,
            "Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.",
            { threshold: "none" })));
        }
      }
      for (const side of [full.before, full.after]) {
        const counts = side.coverage.counts;
        assert.ok(text.includes(reviewText(locale, "Read {read} of {discovered} enumerated files · {bytes} bytes read", {
          read: counts.filesRead, discovered: counts.filesDiscovered, bytes: counts.bytesRead
        })));
      }
      assert.ok(text.includes(full.score.before + " → " + full.score.after));
      const checkLine = reviewText(locale, full.comparable
        ? "Check changes: regressions {regressions} · improvements {improvements}"
        : "Observed check changes (provisional): regressions {regressions} · improvements {improvements}", {
        regressions: full.counts.checkRegressions, improvements: full.counts.checkImprovements
      });
      assert.ok(text.split("\n").includes(checkLine));
      for (const reason of full.reasons) assert.ok(text.includes(reason), "canonical compatibility code");
      assert.equal(text.includes("[PROVISIONAL]"), status === 4);
      assert.doesNotMatch(text, /private-fixture-file|before\.json|after\.json|License missing|ruleId|fingerprint|<span|<code/i);
      if (locale === "tg") {
        const filename = `summary-${second}-${threshold}.txt`;
        run(status, ...args, "--format", "summary", "--locale", locale, "--output", filename);
        assert.equal(fs.readFileSync(path.join(cwd, filename), "utf8"), text);
      }
    }
    assert.equal(run(status, ...args, "--json"), fullBytes);
    assert.equal(run(status, ...args, "--format", "summary-json"), compactJson);
  }
  assert.match(run(0, "compare", "--help"), /--locale.*summary/i);
});
