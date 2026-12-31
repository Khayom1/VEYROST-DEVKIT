import { reviewText } from "./review-locale.js";

// A retained overflow marker is not an additional filesystem failure or an
// exact count of omitted issues. Keep evidence unchanged and explain the limit.
export function coverageIssueLimitNotice(coverage) {
  return coverage?.issues?.some(issue => issue.code === "MAX_ISSUES")
    ? "The coverage issue list exceeded its retention limit. MAX_ISSUES replaces the last issue slot; the number of omitted issues is not recorded. Resolve underlying coverage problems and recapture."
    : null;
}

export function coverageSummary(coverage) {
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  const status = coverage.complete ? "COMPLETE" : "INCOMPLETE";
  return `${status} · Read ${filesRead} of ${filesDiscovered} enumerated files · ${bytesRead} bytes read`;
}

// Keep both observed scores, but never present an incomparable delta as verified progress.
export function humanScoreChange(score) {
  const pair = `${score.before} → ${score.after}`;
  if (score.provisional) return pair + " [PROVISIONAL] — This is not a verified score change.";
  const delta = score.delta >= 0 ? "+" + score.delta : score.delta;
  return pair + " (" + delta + ")";
}

// Project the same aggregate counters as compact JSON; confidence follows the
// comparison, not the score or finding threshold.
function checkChangesSummary(result, locale) {
  return reviewText(locale, result.comparable
    ? "Check changes: regressions {regressions} · improvements {improvements}"
    : "Observed check changes (provisional): regressions {regressions} · improvements {improvements}",
  { regressions: result.counts.checkRegressions, improvements: result.counts.checkImprovements });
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
      status + " · " + t("Read {read} of {discovered} enumerated files · {bytes} bytes read", {
        read: filesRead, discovered: filesDiscovered, bytes: bytesRead
      });
  };
  return [
    t("VEYROST review — {status}", { status: t(result.status.toUpperCase()) }),
    decision,
    t("Exit {exit} · threshold {threshold}", { exit: result.exitCode, threshold }),
    t(score.provisional ? "Observed scores (provisional)" : "Health score") +
      `: ${score.before} → ${score.after}` + (score.provisional ? " [PROVISIONAL] — " + t("This is not a verified score change.") : " (" + delta + ")"),
    occurrenceLabels.map(([key, label]) => t(label) + ": " + counts[key]).join(" · "),
    checkChangesSummary(result, locale),
    ...(reasons.length ? [t("Why this comparison cannot pass:") + " " + reasons.join(", ")] : []),
    cover("Before snapshot", before),
    ...(coverageIssueLimitNotice(before.coverage) ? [t("Before snapshot") + ": " + t(coverageIssueLimitNotice(before.coverage))] : []),
    cover("After snapshot", after),
    ...(coverageIssueLimitNotice(after.coverage) ? [t("After snapshot") + ": " + t(coverageIssueLimitNotice(after.coverage))] : []),
    t("Use --format text for individual findings, coverage issues and checks."),
    ""
  ].join("\n");
}

// Use the already computed comparison, never recompute a gate from the display.
export function renderTextSummary(result, decision, locale = "en") {
  if (locale !== "en") return localizedTextSummary(result, locale);
  const { score, counts, before, after, reasons } = result;
  return [
    "VEYROST REVIEW — " + result.status.toUpperCase(),
    decision,
    `Exit code: ${result.exitCode} · threshold: ${result.failOn}`,
    "Score: " + humanScoreChange(score),
    `Introduced ${counts.introduced} · worsened ${counts.worsened} · persisting ${counts.persisting} · resolved ${counts.resolved} · unobserved ${counts.unobserved}`,
    checkChangesSummary(result, locale),
    ...(reasons.length ? ["Reasons: " + reasons.join(", ")] : []),
    "Before coverage: " + coverageSummary(before.coverage),
    ...(coverageIssueLimitNotice(before.coverage) ? ["Before coverage notice: " + coverageIssueLimitNotice(before.coverage)] : []),
    "After coverage: " + coverageSummary(after.coverage),
    ...(coverageIssueLimitNotice(after.coverage) ? ["After coverage notice: " + coverageIssueLimitNotice(after.coverage)] : []),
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
