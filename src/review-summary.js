import { reviewText } from "./review-locale.js";

function coverageLine(label, coverage) {
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  const status = coverage.complete ? "COMPLETE" : "INCOMPLETE";
  return `${label} coverage: ${status} · ${filesRead}/${filesDiscovered} files read · ${bytesRead} bytes`;
}

function localizedTextSummary(result, locale) {
  const t = (key, values) => reviewText(locale, key, values);
  const { score, counts, before, after, reasons } = result;
  const threshold = t(result.failOn) + " (" + result.failOn + ")";
  const decision = !result.comparable
    ? t("Comparison is provisional. Missing findings are unobserved, never confirmed resolved.")
    : result.failOn === "none"
      ? t("Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.", { threshold: result.failOn })
      : t(result.status === "fail" ? "Introduced or worsened findings meet the {threshold} threshold."
        : "No introduced or worsened findings meet the {threshold} threshold. Existing debt remains visible.", { threshold });
  const delta = score.delta >= 0 ? "+" + score.delta : score.delta;
  const occurrenceLabels = [
    ["introduced", "Introduced"], ["worsened", "Worsened"],
    ["persisting", "Persisting debt"], ["resolved", "Resolved"],
    ["unobserved", "Unobserved — resolution unconfirmed"]
  ];
  const cover = (label, { coverage }) => {
    const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
    const status = t(coverage.complete ? "COMPLETE" : "INCOMPLETE");
    return t(label) + " — " + t("Coverage") + ": " +
      t("{status} · {read}/{discovered} files read · {bytes} bytes", {
        status, read: filesRead, discovered: filesDiscovered, bytes: bytesRead
      });
  };
  return [
    t("VEYROST review — {status}", { status: t(result.status.toUpperCase()) }),
    decision,
    t("Exit {exit} · threshold {threshold}", { exit: result.exitCode, threshold }),
    t(score.provisional ? "Observed scores (provisional)" : "Health score") +
      `: ${score.before} → ${score.after} (${delta})${score.provisional ? " [PROVISIONAL]" : ""}`,
    occurrenceLabels.map(([key, label]) => t(label) + ": " + counts[key]).join(" · "),
    ...(reasons.length ? [t("Why this comparison cannot pass:") + " " + reasons.join(", ")] : []),
    cover("Before snapshot", before),
    cover("After snapshot", after),
    t("Use --format text for individual findings, coverage issues and checks."),
    ""
  ].join("\n");
}

// Use the already computed comparison, never recompute a gate from the display.
export function renderTextSummary(result, decision, locale = "en") {
  if (locale !== "en") return localizedTextSummary(result, locale);
  const { score, counts, before, after, reasons } = result;
  const delta = score.delta >= 0 ? "+" + score.delta : score.delta;
  return [
    "VEYROST REVIEW — " + result.status.toUpperCase(),
    decision,
    `Exit code: ${result.exitCode} · threshold: ${result.failOn}`,
    `Score: ${score.before} → ${score.after} (${delta})${score.provisional ? " [PROVISIONAL]" : ""}`,
    `Introduced ${counts.introduced} · worsened ${counts.worsened} · persisting ${counts.persisting} · resolved ${counts.resolved} · unobserved ${counts.unobserved}`,
    ...(reasons.length ? ["Reasons: " + reasons.join(", ")] : []),
    coverageLine("Before", before.coverage),
    coverageLine("After", after.coverage),
    "Use --format text for individual findings, coverage issues and checks.",
    ""
  ].join("\n");
}

function compactCoverage(coverage) {
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  return { complete: coverage.complete, filesRead, filesDiscovered, bytesRead };
}

// Explicit field projection: no snapshots, paths, fingerprints, rule/check IDs,
// timestamps or raw evidence. The already computed gate is never recalculated.
export function renderJsonSummary(result) {
  const { counts, gate, score } = result;
  return JSON.stringify({
    kind: "veyrost-review-comparison-summary",
    schemaVersion: 1,
    status: result.status,
    exitCode: result.exitCode,
    comparable: result.comparable,
    failOn: result.failOn,
    reasons: [...result.reasons],
    counts: {
      introduced: counts.introduced,
      persisting: counts.persisting,
      resolved: counts.resolved,
      worsened: counts.worsened,
      unobserved: counts.unobserved,
      checkRegressions: counts.checkRegressions,
      checkImprovements: counts.checkImprovements
    },
    gate: { threshold: gate.threshold, failedFindings: gate.failedFindings },
    score: {
      before: score.before, after: score.after, delta: score.delta,
      provisional: score.provisional
    },
    coverage: {
      before: compactCoverage(result.before.coverage),
      after: compactCoverage(result.after.coverage)
    }
  }, null, 2) + "\n";
}
