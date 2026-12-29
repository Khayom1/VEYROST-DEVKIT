// Render only summary fields from an already validated portable snapshot.
export function renderSnapshotInspection({ report }, asJson = false) {
  const { generatedAt, tool, version, coverage, summary } = report;
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  if (asJson) {
    return JSON.stringify({
      capturedAt: generatedAt,
      tool,
      toolVersion: version,
      coverage: { complete: coverage.complete, filesRead, filesDiscovered, bytesRead, issues: coverage.issues.length },
      score: { value: summary.score, grade: summary.grade, provisional: !coverage.complete },
      findings: summary.findings
    }, null, 2) + "\n";
  }
  return [
    "VEYROST REVIEW SNAPSHOT",
    "Captured (UTC): " + generatedAt,
    "Tool: " + tool + " " + version,
    "Coverage: " + (coverage.complete ? "COMPLETE for the declared policy" : "INCOMPLETE"),
    "Files read: " + filesRead + "/" + filesDiscovered + " · " + bytesRead + " bytes",
    "Score: " + summary.score + "/100 (" + (coverage.complete ? summary.grade : "grade not verified") + ")" + (coverage.complete ? "" : " [PROVISIONAL]"),
    "Findings recorded: " + summary.findings,
    "Coverage issues recorded: " + coverage.issues.length,
    "Valid snapshot structure and integrity. This does not verify authenticity or run a comparison.",
    ""
  ].join("\n");
}
