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

// Use the already computed comparison, never recompute a gate from the display.
export function renderTextSummary(result, decision) {
  const { score, counts, before, after, reasons } = result;
  return [
    "VEYROST REVIEW — " + result.status.toUpperCase(),
    decision,
    `Exit code: ${result.exitCode} · threshold: ${result.failOn}`,
    "Score: " + humanScoreChange(score),
    `Introduced ${counts.introduced} · worsened ${counts.worsened} · persisting ${counts.persisting} · resolved ${counts.resolved} · unobserved ${counts.unobserved}`,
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
