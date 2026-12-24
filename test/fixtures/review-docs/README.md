# Saved documentation fixtures

The original three portable snapshots are the frozen ordinary synthetic examples
behind [the report-selection guide](../../../docs/report-selection.md).
They contain only generic recorded hygiene findings and coverage from a
disposable two-text-file documentation fixture, with a separate incomplete
capture using a file limit. They contain no actual repository path, source
text, credentials or live target data. The timestamps and integrity digests
belong to the synthetic capture and are retained to test real artifact
reading; neither establishes authenticity.

The smoke test copies these saved files into temporary directories; it
does not recreate the project, run a scan or generate new findings. Do not
substitute snapshots from an actual project. If the artifact schema
intentionally changes, review the fixture and documentation together.


The additional `handoff-start.json` and `handoff-regression.json` pair
is a deliberately **constructed** ordinary synthetic review fixture (not
a scan result). It records one generic `TEST001` medium comparison item
without a location in the second document, and contains no source text,
actual target, credential, or security finding. Both declare complete,
compatible coverage. The first-to-first comparison exits 0 and the
first-to-second comparison exits 1 with `--fail-on medium`. The original
before/incomplete pair provides the separate exit-4 example. These fixed
snapshots are used only by the [saved-artifact handoff
regression](../../../docs/exit-status-handoff.md); the test never recreates
or scans a project.
