// Render only summary fields from an already validated portable snapshot.
export function renderSnapshotInspection({ report }) {
  const { generatedAt, tool, version, coverage, summary } = report;
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  return [
    "VEYROST REVIEW SNAPSHOT",
    "Captured (UTC): " + generatedAt,
    "Tool: " + tool + " " + version,
    "Coverage: " + (coverage.complete ? "COMPLETE for the declared policy" : "INCOMPLETE"),
    "Files read: " + filesRead + "/" + filesDiscovered + " · " + bytesRead + " bytes",
    "Score: " + summary.score + "/100 (" + summary.grade + ")" + (coverage.complete ? "" : " [PROVISIONAL]"),
    "Findings recorded: " + summary.findings,
    "Coverage issues recorded: " + coverage.issues.length,
    "Valid snapshot structure and integrity. This does not verify authenticity or run a comparison.",
    ""
  ].join("\n");
}
