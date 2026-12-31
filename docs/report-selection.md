# Choose the right report artifact

## Choose between a scanner and a saved review

The scanner reads a selected project now. A saved review reads only
previously captured evidence. Choose the command before choosing its output
format:

| Need | Command | Important limitation |
|---|---|---|
| Full report or image scorecard of one current project | `veyrost-devkit ./project --format svg` (or text, JSON, Markdown, HTML, badge) | Not a before/after gate. |
| Compact before/after decision | `veyrost-review compare before.json after.json --format summary-json` | No individual findings or file paths in the compact artifact. |
| Inspect one saved snapshot | `veyrost-review inspect before.json --json` | No scanner run or comparison decision. |

The scanner's SVG and badge formats do not belong to `compare`; compact
comparison summaries do not belong to the scanner. Check installed help
before copying a command.

Recent source revisions record capture time and the producing tool version
in full scanner text, JSON, Markdown, HTML and standalone SVG scorecards.
The small SVG badge is only an aggregate indicator; it does not carry the
same provenance. Use the original structured report or snapshot for a
repeatable handoff. A timestamp and version describe the observation, not
its authenticity or current project state. Do not substitute the current
time or installed tool version when an older artifact lacks that metadata.

Recent terminal, Markdown and HTML renderers show `not available` for a
missing, blank or non-string recorded version (translated in localized
HTML). Earlier compact SVG scorecards with provenance required a short
version token for legibility. Newer renderers retain longer snapshot-valid
version tokens on two footer lines: the capture time and the complete
recorded tool version, also present in the accessible description. Invalid
or unsupported tokens remain `not available`; older scorecards may omit
provenance entirely. A normal version string is retained, not replaced
with the version of the reader. If the version is unavailable, use the original
artifact and capture a new observation when you need verified provenance;
do not edit the old report to fill in the missing value.

### Recover coverage before acting on recommendations

On a newer terminal renderer, an incomplete scan shows
`Resolve coverage issues and scan again before using a gate.`
When recorded coverage metadata is absent, the separate guidance is
`Capture fresh evidence with recorded coverage before using a gate.`
This recovery text appears before the recommendation preview, even when
no findings were observed. A missing finding or recommendation is not
proof that the declared scope was completely inspected.

Newer Markdown scanner reports apply the same distinction in **Next steps**,
before any available finding recommendations. Unknown coverage requires a
fresh capture; it does not establish that specific reads failed. Older
Markdown reports can show generic recovery or omit it when recommendations
are present. Use the recorded coverage status, not the presence of a
particular sentence, to decide whether evidence can support a gate.

If a retained coverage object has a missing or malformed issue list,
newer terminal and Markdown renderers show `Coverage issue list unavailable or
incomplete; only readable recorded issues are shown.` They keep readable
entries without treating the list as empty. Capture fresh evidence with
recorded coverage before using a gate; it is not enough to resolve only
the visible entries. A retained `MAX_ISSUES` record also warns that the
number of omitted issues is not recorded. A raw `complete: true` flag without a valid empty
issue list is not proof of complete coverage. Earlier renderers may
fail to display malformed evidence. Use the original local artifact or
a fresh capture; never replace an unavailable list with `[]` to make
a report appear complete. No renderer changes the stored evidence.

Newer HTML scanner reports show the same unavailable-list notice and
fresh-capture action in **Coverage**, in the selected supported HTML
interface language. They preserve readable recorded issue codes and paths
as original evidence, including the retention-limit notice when a valid
`MAX_ISSUES` record is present. Older HTML renderers may fail to display
malformed issue data; do not use that failure to infer an empty list or
complete coverage. The underlying JSON remains unchanged. A translated
message is interface guidance, not new evidence and not a browser test.

Older renderers may show only the original coverage label or issue
details without this explicit next step. Inspect the full local JSON
coverage object, resolve the recorded limits or failed reads, and capture
fresh evidence. Do not manually replace missing coverage or change the
gate based on the human text. The recovery guidance does not modify the
JSON or existing exit status (an actual incomplete scan exits 4).

### Understand recorded coverage counts

Recent terminal and Markdown scan reports distinguish files read from
enumerated files and bytes read, using `not available` for missing or
invalid counts rather than a guessed zero. The canonical numeric fields
remain `coverage.counts.filesRead`, `coverage.counts.filesDiscovered`
and `coverage.counts.bytesRead` in the original JSON.

Newer standalone SVG scorecards also show the recorded read/enumerated
counts in the footer, for example `1/2 FILES READ`, and include both
values in the accessible description. A missing read count is not
a zero count. Earlier scorecards may show just the number of files
enumerated; the smaller badge does not carry the full coverage counts.
The full JSON remains the source for the counts and issue details.

If a saved report records more files read than files enumerated (for
example, seven reads and two enumerated files), the counts are
inconsistent. Updated human report renderers show the read count as
`not available` instead of displaying an impossible ratio. They preserve
the recorded enumeration and byte count where available. Older renderers
may still display the inconsistent pair verbatim or omit one count.
A displayed unavailable count is neither zero nor a repair of the
original JSON. Retain the original evidence, investigate its capture
source, and capture fresh evidence before relying on these counts in a
gate. Do not edit the original counters to make the report look valid.

The same consistency principle applies to summary checks. A saved
`summary.checksPassed` of seven with `summary.checksTotal` of two
cannot be a valid passed-check count. Updated HTML, Markdown and
standalone SVG summaries display the passed count as `not available`
while retaining the recorded total. The SVG description agrees with its
visible label. Older reports may show the impossible ratio or omit the
summary. The renderer does not recalculate individual check decisions,
scores, or the original JSON; investigate the evidence source and
recapture before making a gate decision.

Severity totals provide a separate consistency check. If recorded
nonnegative severity counts sum to more than `summary.findings`,
updated terminal reports show the high/critical subtotal as
`not available`; HTML and Markdown severity summaries also remain
neutral instead of stating an impossible breakdown. Recorded individual
findings and the original JSON are preserved. Missing buckets are not
inferred to be zero, and the renderer does not recompute the score or
gate. Older renderers may still display the inconsistent counts or omit
the breakdown. Review the original evidence and recapture rather than
editing counters to reconcile them.

The detailed findings list is a separate record from the summary.
If `findings` is missing or not an array, or is empty while
`summary.findings` records a positive count, do not conclude that
the project has no findings. Updated terminal and Markdown renderers
show `Findings list: not available`; English HTML shows
`Findings: not available` (localized when supported). Older renderers
may show an empty state or fail to render missing detail. The recorded
summary and original JSON are preserved; the renderer does not recover
missing rows or recalculate the score or gate. A genuinely recorded empty
array with a zero or unavailable summary count still describes the
recorded list, not independent proof of complete coverage.
Retain the original artifact and capture fresh evidence using the same
intended project and policy before making a gate decision.

In revisions with individual finding-slot handling, a null, primitive,
array, missing entry, or record without a readable severity is shown
as an unavailable list entry. The readable neighboring findings
remain in their original order; terminal and Markdown recommendations
retain their original finding numbers. An unavailable entry is not
a clean finding or a new severity classification. It cannot supply
a recommendation, and the original summary and JSON remain unchanged.
Older renderers may fail, omit a slot, or show a default severity.
When details are missing, recapture with the same intended project
and policy before relying on a gate; do not reconstruct the missing
details from neighboring entries or the score.

Similarly, the detailed `checks` list is not the aggregate
`summary.checksPassed` or `summary.checksTotal`. A missing or non-array
check list, or an empty list with a positive recorded total, does not
provide verified per-check detail. Updated terminal and Markdown
renderers show `Checks list: not available`; English HTML shows
`Checks: not available` after the check table (localized when supported).
Older renderers may leave an empty check table or fail to render.
The recorded summary remains unchanged, and an unavailable list does
not convert past checks into passes or failures. Do not reconstruct
missing rows from a score or edit original JSON. A recorded zero and
a genuinely empty list remain distinguishable. Keep the original
artifact and recapture using the same intended project and policy
before making a gate decision.

In versions with individual check-slot handling, a null, primitive,
array or missing entry inside a check list is shown as an unavailable
row (English: `not available` for its label, result and points). The
readable neighboring checks remain in their recorded order; an
unavailable row is neither a passed nor a failed check. It does not
replace or correct the aggregate counts or original JSON. Earlier
renderers may fail on such an entry or omit a missing slot. Retain
the original artifact and recapture trustworthy evidence instead of
reconstructing the missing details from the score.

Newer terminal and Markdown scan reports add the recovery instruction
`Recorded check details are unavailable; recapture before relying on the checks.`
when the list or an individual check identity is unavailable. In newer HTML
scan reports the **Checks** section includes the same instruction in the
selected interface language. The guidance does not invalidate a genuinely
recorded zero-check list, change the recorded summary, or reconstruct missing
check results. Markdown no longer advises keeping checks passing solely
because there is no finding recommendation when check details are unavailable.
Any actual recorded finding recommendations remain visible. Older renderers
may show unavailable rows without recovery guidance, or even omit missing
detail; an apparently clean summary cannot substitute for readable checks.
Retain the original local JSON and capture fresh evidence for the same intended
project and policy before relying on the checks. This guidance is not a
new scan, a comparison decision, or an independent browser test.

These numbers are observations, not a success ratio. A complete declared
scan may read one of two enumerated files when the other is an unsupported
asset excluded from text inspection by policy. Conversely, a file may
have been read but fail strict UTF-8 decoding; equal read and enumerated
counts can still describe incomplete coverage. Inspect the explicit
`coverage.complete`, `coverage.issues`, `unsupportedFiles` and
`failedReads` fields before drawing conclusions. The words "No coverage
issues were recorded" report the issue list; they do not independently
certify completeness. Older human output may omit the denominator or
display unknown fields differently. Use the original JSON, not a ratio
derived from human-formatted numbers, in an automated gate.

The issue list is bounded by `maxIssues`. When more distinct issues are
encountered than can be retained, the final slot becomes the
`MAX_ISSUES` marker at `.`. For example, three failed text reads with
a two-issue limit can leave one detailed issue and that marker. Do not
treat the two entries as the total number of failures or assume the
marker is a file path. The capture is incomplete (exit 4), even with
`failOn: "none"`. Inspect the recorded counters and resolve the causes
before capturing fresh evidence, not merely raising the issue-list cap.

A scan scorecard with `INCOMPLETE` reports a known coverage problem;
`UNKNOWN` on newer revisions means verifiable coverage metadata is absent.
Both withhold the verified letter grade. In standalone SVG and badges the
provisional observed score remains in the accessible description rather than
as a visually final grade. In HTML the provisional score remains visible
with a qualification. Revisions with the stricter Markdown and terminal
scanner renderers retain the observed number and show the words
`grade not verified` instead of a letter grade. The recorded structured
data is not modified. If an older renderer still displays a letter
beside a provisional score,
do not treat it as a verified grade. Neither status permits a clean gate,
and a badge is not a substitute for the full evidence. Older images may combine incomplete
and unknown under one label; inspect the original report when in doubt.

For incomplete snapshots, recent text inspection renderers display the
observed score with `grade not verified` and a provisional marker.
Older text renderers may still show the recorded letter grade beside that
marker; it does not establish a verified grade. Human presentation and
machine evidence are deliberately distinct: compact JSON retains the
recorded `score.grade` and `score.value`; check `score.provisional`
and `coverage.complete` before interpreting them. A valid structure,
integrity check or zero recorded findings does not make incomplete
coverage complete.

A numerical difference between observed scores is not a verified
improvement or regression when `score.provisional` is true. Recent
full text, compact text (`summary`) and full Markdown comparison
renderers retain both observed scores and explicitly state
"This is not a verified score change." without displaying a signed
delta for that case. HTML gives the same qualification. Older text
renderers may show the arithmetic difference beside a provisional
marker; do not interpret it as verified progress. Machine JSON keeps
the existing numeric `score.delta` and `score.provisional` fields.
In automation, check `comparable` and `score.provisional` before
interpreting a delta, rather than extracting a number from human
report text. The comparison gate and exit status are unchanged.
