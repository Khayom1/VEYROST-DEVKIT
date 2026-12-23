function coverageLine(label, coverage) {
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  const status = coverage.complete ? "COMPLETE" : "INCOMPLETE";
  return `${label} coverage: ${status} · ${filesRead}/${filesDiscovered} files read · ${bytesRead} bytes`;
}

// Use the already computed comparison, never recompute a gate from the display.
export function renderTextSummary(result, decision) {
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
