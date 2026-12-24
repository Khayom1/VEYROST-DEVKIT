# Offline change review

VEYROST-DEVKIT combines repository hygiene checks with a deliberately limited set of credential-pattern detectors. The review workflow records what was inspected and separates existing debt from changed risk. It runs without a network connection or repository code execution.

## Capture, change, compare

Install the source branch or local package as described in the README. From the target project:

    mkdir ../review-artifacts
    veyrost-review snapshot . --output ../review-artifacts/before.json
    # Make and test your change.
    veyrost-review snapshot . --output ../review-artifacts/after.json
    veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json

Use a fresh filename for each capture. All output parents must already exist. Snapshot output must be outside the canonical target directory. If the tool could not fully inspect the declared scope, it still saves valid incomplete evidence and exits 4. Resolve the listed coverage issues, then capture a new file.

A complete capture exits 0 even if findings exist. This allows recording an honest baseline without pretending the repository is clean. A scan with the original scanner command has different semantics: it gates all observed findings, including existing debt.

### Working tree or staged files?

Snapshots read the files currently on disk within the declared scope. They do not read Git's staged copies. If a file has both staged and unstaged edits, the snapshot observes the working-tree copy. Two captures at the same Git commit can therefore produce different evidence.

To compare two exact commits, capture from clean checkouts of each intended revision. Use `git status --short` to check for local changes first, and record the two commit IDs with your artifacts if you need provenance. The snapshot does not record or verify the Git commit.

### Which snapshot goes first?

Pass the trusted baseline first and the candidate second. The command does not sort snapshots by filename or capture time. If you capture the candidate first and later recover the original baseline from a separate checkout, still pass the baseline first:

    veyrost-review compare ../review-artifacts/baseline.json ../review-artifacts/candidate.json --fail-on low

Swapping the files reverses the question. For example, if the candidate introduced a short-README finding, the correct order reports it as introduced and returns 1 at this threshold. The reversed order reports it as resolved and can return 0. Check the snapshot roles before interpreting a pass.

### Receiving saved snapshots

For a short local guide to choosing an aggregate or detailed saved-snapshot
view, run `veyrost-review guide --locale tg` (or another supported locale).
The guide itself reads no snapshot, executes no examples and writes nothing;
its exit 0 is not a comparison result. Use `guide --help` for its options, or
the [CLI reference](cli-reference.md#review) if your version predates the guide.

If the installed guide help lists `--locales`, use
`veyrost-review guide --locales` to see language names, codes and separate
availability for compact human review and HTML. This chooser lists the
actual installed registries, not a scan or comparison result. The HTML
interface and compact summaries may have different locale support;
choose a supported code explicitly. The output and help remain local,
with no project or snapshot access.

If a teammate hands you two saved snapshots, check each file from the artifact directory, then compare them. You do not need the original checkout to do this:

    veyrost-review inspect before.json
    veyrost-review inspect after.json
    veyrost-review compare before.json after.json --format summary

Use the capture times and tool versions to orient yourself, not to decide which file is the trusted baseline. Two inspections that each return 0 can still produce a comparison exit of 4 if the snapshots used different scan policies. If you see `POLICY_MISMATCH`, follow [scope-mismatch recovery](#recovering-from-a-scope-mismatch) instead of treating either inspection as a passing review.

### Filenames that begin with a dash

Put compare options before the `--` separator so that the remaining arguments are read as literal filenames, not as options. From the directory holding the saved snapshots:

    veyrost-review compare --format json --output=-review.json -- -before.json -after.json

You can also prefix the filenames with `./` (for example, `./-before.json`) and omit the separator. For a dash-prefixed option value, use the attached form above or pass `--output ./-review.json`.

## Comparison decisions

The default comparison threshold is high. Use --fail-on critical, high, medium, low, info or none to change it. Disabling the finding threshold never suppresses coverage or policy failures.

| Classification | Meaning |
|---|---|
| Introduced | An occurrence exists only in the observed after evidence. It is definitive only when both snapshots are complete and compatible. |
| Persisting | The same material identity still exists without increased severity. Severity improvements remain in this debt list. |
| Worsened | An existing identity has a higher severity. |
| Resolved | An occurrence is absent after a complete scan with the same rule/scope policy, tool version and check weights. |
| Unobserved | An old occurrence is missing from incomplete or incompatible evidence; resolution is unconfirmed. |

An unchanged high-severity finding stays visible but does not fail the comparison as a new regression. A new or worsened high finding returns 1 by default. Check results and normalized score changes are always displayed; their score changes alone are not a separate comparison gate.

For example, a newly shortened README can introduce a low-severity finding. With the default threshold, that finding remains in the report but does not fail an otherwise complete and compatible comparison. To fail on new findings of low severity or higher, compare the same saved snapshots:

    veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json --fail-on low --format json

Changing the comparison threshold does not require a new capture. The JSON still reports the same introduced findings; `gate.threshold` and `gate.failedFindings` explain why the exit code changed.

To gate new informational findings too, use `--fail-on info` when comparing the saved snapshots. For example, removing an existing contribution guide introduces an informational finding: the comparison can pass at `low` but fails at `info`. Set this on the compare command, not in `veyrost.config.json`: the configuration's `failOn` does not accept `info` and does not choose the comparison's threshold.

The comparison gate and the full-project scanner answer different questions. If you repair a short README without introducing other findings, a complete comparison can pass and list the repair under `resolved`. The score can improve and still be below 80. Running `veyrost-devkit . --strict --format json` on that candidate can still return 1 for the low overall score or remaining findings. A passing comparison means the change cleared its regression gate, not that the candidate passed a strict full-project scan.

Every occurrence counts. Two identical credentials on one line remain two occurrences. Adding a third creates one introduced occurrence. Stable fingerprints ignore line numbers, so inserting lines does not fabricate changes. Matching material at the same path remains stable; a credential rotation changes its fingerprint. PEM identity covers its bounded block, with whitespace normalized so line wrapping alone does not create new risk. Rename detection is intentionally conservative: moving a file produces introduced/resolved occurrences. The tool does not infer Git rename history.

If either side is incomplete, or the policies/versions/check weights differ, the comparison returns 4. Introduced/worsened and score/check changes are labelled provisional, and missing findings enter unobserved rather than resolved. Do not use this provisional classification as proof that a risk was introduced or removed.

## Coverage and policy

Each schema-2 report contains:

- complete: whether any inspection issues occurred.
- limits: configured file, byte, directory, entry, depth, finding and issue budgets plus the fixed configuration byte bound.
- counts: observed work, selected reads and exclusions.
- issues: bounded stable codes and relative paths; no source excerpts or raw error details.
- policyFingerprint: identity of the effective rule version, root ignore rules, configured ignores/excluded directories and declared text scope.

Resource limits are reported separately from policy identity. Different budgets can be compared if both scans actually complete. Finding thresholds also do not change scanning policy. An ignore-rule or detector-policy change is incompatible even if the resulting findings happen to be identical.

For example, if an existing baseline completed with `maxFiles: 5000`, you can capture the candidate with `maxFiles: 6000` without recreating the baseline, provided the candidate also completes and uses the same tool and scope. Copy the baseline configuration, change only that limit, and keep the copy beside the artifacts, outside the project. From the parent directory:

    veyrost-review snapshot ./project --config ../review-artifacts/candidate-config.json --output review-artifacts/after.json
    veyrost-review compare review-artifacts/before.json review-artifacts/after.json --format json

The relative configuration path above starts inside `project/`; the output and comparison paths start where the commands are run. The JSON records the two budgets separately in `before.coverage.limits` and `after.coverage.limits`. A larger candidate budget does not repair an incomplete baseline: capture that baseline again from the original checkout.

"Complete" is scoped. Excluded directories, ignored entries, symbolic links and unsupported types are not inspected. Those policy exclusions have counters. A selected text file that is unreadable, invalid UTF-8, binary, concurrently changed, or over budget makes coverage incomplete. The same applies to traversal failures, invalid selected metadata and exhausted work budgets. A bounded issue list uses a MAX_ISSUES marker when further issues cannot be retained.

Use an immutable checkout or a quiescent working tree for reproducible evidence. Metadata checks detect obvious concurrent changes; no portable filesystem walk can promise an atomic view of an actively changing tree.

### Recovering from a scope mismatch

If the effective scan policy changed because you selected a different configuration, capture both the trusted baseline and the candidate with one agreed configuration. Do not replace the original artifacts. For example, from the parent of the two checkout directories, store the shared configuration in `review-artifacts/shared-policy.json`:

    veyrost-review snapshot ./baseline --config ../review-artifacts/shared-policy.json --output review-artifacts/baseline-aligned.json
    veyrost-review snapshot ./candidate --config ../review-artifacts/shared-policy.json --output review-artifacts/candidate-aligned.json
    veyrost-review compare review-artifacts/baseline-aligned.json review-artifacts/candidate-aligned.json --fail-on low --format json

This only addresses a configuration difference. If the checkouts' root `.gitignore` policies or tool versions also differ, using the same configuration file alone does not make them compatible. If you no longer have the original baseline checkout, keep the comparison provisional; capturing the candidate twice is not a replacement.

### Recovering from a tool-version mismatch

If a comparison reports `TOOL_VERSION_MISMATCH`, check which version produced each saved capture and which executable you are using now:

    veyrost-review inspect before.json
    veyrost-review inspect after.json
    veyrost-review --version

The versions in the inspections are historical capture metadata; `--version` describes the currently selected executable and runs no scan. The mismatch is between the saved captures. Merely switching the reviewing executable or using `--fail-on none` does not reconcile two different capture versions. A matching package version also does not identify an exact source commit: record the tool checkout's revision separately if you need reproducibility.

If both intended project checkouts remain available, capture them again using the same intended tool checkout. Save the new artifacts under fresh names and retain the originals. Otherwise leave the comparison provisional rather than treating a different executable as a repair.

## Evidence format and privacy

A snapshot envelope has kind veyrost-review-snapshot and schemaVersion 1. Its report has schemaVersion 2 and only these portable fields: tool/version, UTC generation timestamp, summary, checks, findings and coverage. The envelope includes a SHA-256 integrity digest.

Absolute repository paths, source text, raw credentials, token prefixes and nested copies of check findings are omitted. Finding titles/messages/recommendations are projected from an audited generic rule catalog rather than copied from arbitrary source or external reports. This can remove section-specific wording from hygiene findings; rule IDs and material fingerprints still distinguish their occurrences.

Relative filenames and paths remain visible and can be sensitive. Fingerprints are deterministic opaque identifiers, not encryption or secret storage. Review artifacts before sharing them; treat them as project evidence rather than public telemetry. The legacy scanner JSON report is a full local report and can include an absolute repository path; use snapshots when portability/privacy of that field matters.

For a handoff that needs only capture status and aggregate counts, save a compact inspection summary instead of sharing the full snapshot:

    veyrost-review inspect before.json --json --output before-summary.json
    veyrost-review inspect before.json --format markdown --locale tg --output before-summary.md

The summary omits relative filenames and individual findings. Its capture time, score, and counts can still be sensitive; review the summary and its intended audience before sharing. Keep the original `before.json` among the protected review artifacts. A summary is not a snapshot: neither `inspect` nor `compare` accepts `before-summary.json` as snapshot input.

The digest is computed over canonical sorted-key evidence. It detects accidental modification, not authenticity. A person who changes the evidence can recompute its digest. It does not prove that a scan happened, that the files were trustworthy, or that the declared coverage is true. Protect trusted baseline files with the same review controls as other project evidence.

## Strict external input

Snapshot inputs are limited to 32 MiB before reading. The reader refuses symbolic-link files, devices, directories, changing files, invalid UTF-8 and malformed JSON. It bounds reads even if an input grows.

Validation rejects unknown fields/schemas, unsupported rules or presentation, invalid fingerprints, inconsistent counters/scores, oversized collections, absolute/traversal paths, backslashes, colons and terminal-control/bidirectional override characters. Paths are relative slash-separated representations at most 4096 characters. A valid digest is checked after structural validation.

There is no implicit conversion from old scanner JSON to trusted review evidence. Rescan with the current tool. Re-signing an incompatible policy does not make a comparison acceptable.

The JSON comparison has stable top-level status, exitCode, comparable, reasons, counts, gate and score fields, plus before/after evidence metadata and introduced/persisting/resolved/worsened/unobserved arrays. Worsened entries contain before and after findings. Other classification arrays contain findings. Check entries contain id, before, after and change.

## Reports and output files

Comparison supports terminal text, compact text (`--format summary`), compact Markdown (`--format summary-md`), aggregate JSON (`--format summary-json`), full JSON, detailed Markdown and standalone HTML. The original scanner also retains SVG and badge formats. Text escapes control characters, Markdown escapes active syntax, and HTML escapes untrusted text and needs no external scripts, styles or network resources. Incomplete scanner SVG/badges display INCOMPLETE rather than a green grade. SVG identity remains animated when motion is allowed and static when reduced motion is requested.

**Sharing visual summaries:** The scanner's SVG scorecard and badge are compact visual summaries rather than complete review evidence. An incomplete result prominently displays INCOMPLETE instead of a normal grade, but the saved SVG's accessible description or label still includes the provisional observed score. Hiding the score in the visible artwork is not redaction. Review the underlying file before sharing; keep the artifact private if its embedded score or other metadata is sensitive.

The output filename does not select the report format. Both the scanner and `compare` default to plain text, even when `--output` ends in `.json` or `.html`. Choose `--format json` or `--format html` explicitly. For `inspect`, `--json` selects aggregate JSON. On versions whose installed help lists all three values, use `--format text`, `--format json` (equivalent to `--json`) or `--format markdown` for the existing compact outputs. Choose a format only once; JSON remains a compact inspection, not the full snapshot. A `snapshot` is always its portable JSON envelope, regardless of the filename.

File output requests mode 0600 for its temporary file, then publishes it with an atomic hard link. Unix permission bits depend on filesystem support; existing Windows directory ACLs still apply. Existing destinations, including dangling symbolic links, cannot be overwritten. Parent symlinks are refused; parent identity is checked during writing. Parents must already exist, and the filesystem must support hard links. On unsupported/network filesystems choose another existing local artifact directory. Output is limited to 64 MiB. This is not a transaction against arbitrary concurrent directory mutation; use a stable artifact directory.

With `--output`, compare writes the same report it would print. Default and English confirmations, snapshot, and detailed or machine-readable formats still print the absolute destination path, even when you supplied a relative filename. An explicit non-English locale on compact inspection text or Markdown, `summary` or `summary-md` instead prints a localized file-saved acknowledgment and the actual exit code without the destination path. This does not make a whole terminal transcript private: inspect it and the saved file separately before sharing (see [Privacy](privacy.md#saved-artifacts-and-terminal-transcripts)). A saved report is not a passing gate: the command still exits 1 for threshold regressions or 4 for an incomplete or incompatible comparison. Failed writes do not print a successful acknowledgment. On versions whose command help lists `--quiet-save`, add it explicitly to `--output` with compact inspect text or Markdown, `summary` or `summary-md` in any locale (including default English) to omit only the save acknowledgment. For example:

    veyrost-review compare before.json after.json --format summary --output compact.txt --quiet-save

The saved report is identical. Stdout is empty after the write, including exits 1 and 4; stderr still reports errors; the exit code preserves the comparison outcome. Retain the exit status and inspect the file rather than treating silence as approval. The option is rejected with stdout-only results, JSON, detailed reports, snapshot and guide. Older revisions without the option keep the original confirmation.

Shell redirection is controlled by the shell, so its overwrite behavior does not receive the CLI file-output protection. Prefer --output when preserving existing files matters.

### Read a shortened next-step list

A complete scanner report can contain more suggested next steps than its terminal recap displays. A label such as `showing 10 of 12` describes the bounded recommendation recap, not missing inspection evidence. The detailed findings and the coverage status are separate from that recap.

Read the explicit COMPLETE or INCOMPLETE notice and retain the command's exit code. A report can be complete and still show a shortened recap; an incomplete report remains incomplete even if every available recommendation fits. The display limit does not change coverage or turn an exit 4 into a success.

### Share or automate an aggregate comparison outcome

When a handoff or script needs only the existing comparison decision and
totals, use an explicit compact JSON format:

    veyrost-review compare before.json after.json --format summary-json

Use `--output summary.json` to save it to a new file. This is the computed
comparison's aggregate view, not a fresh scan: it has
`kind: "veyrost-review-comparison-summary"` and `schemaVersion: 1`,
the status, exit code, comparability, threshold and fixed compatibility
reason codes, occurrence/check totals, gate count, before/after scores and
provisional flag, and aggregate before/after coverage.

It omits individual findings/checks, paths, raw coverage issues, snapshot
digests, timestamps and policy fingerprints. It does not change the
comparison gate: exit 4 remains incomplete/incompatible, even if the
threshold is `none` or one of the scores looks good. The existing full
`--json` / `--format json` result and default terminal report are unchanged.
Review the summary before sharing; aggregate health, coverage and counts
can still be private. Keep the original snapshots to reproduce the
comparison or inspect its detailed evidence.

### Export one comparison in two formats

Keep JSON for automation and HTML for people without capturing the project again. Use the same snapshots in the same order, with the same threshold. For example, from the folder containing the saved snapshots:

    veyrost-review compare before.json after.json --fail-on low --format json --output review.json
    veyrost-review compare before.json after.json --fail-on low --format html --output review.html

The format does not change the decision. If a comparison fails its threshold or is provisional, it can still save its report with exit 1 or 4. Run the two commands separately if your shell stops after the first nonzero exit, and keep their exit codes.

### HTML report languages

Use `--format html --locale CODE` when generating a scanner or comparison report. Supported codes are `en` (English, default), `tg` (Tajik), `ru` (Russian), `uz` (Uzbek in Latin script), `tr` (Turkish), `es` (Spanish), `fr` (French), `de` (German) and `pt` (Portuguese).

    veyrost-review compare before.json after.json --format html --locale uz --output review-uz.html

The selected language is embedded in the standalone HTML document (including accessible navigation and color controls). This does not recapture a snapshot or change its contents, the chosen policy, counts, status, score, threshold or exit code. Existing finding titles, messages, recommendations and identifiers are not translated; English generated prose is marked as English and the report explains this distinction. Paths and identifiers are retained literally, with no language assumed for arbitrary file names. Full terminal reports, detailed Markdown, JSON, SVG, badge, snapshot capture output and command help remain unchanged/English. Generate a new filename to share a different interface language; the CLI does not overwrite existing reports. No external resources or translation service are used.

### Localized compact terminal summary

The local review text registry supports the original nine language codes plus
Italian (`it`), Indonesian (`id`), Azerbaijani Latin (`az`), Simplified Chinese (`zh`), Hindi (`hi`) and Japanese (`ja`) for the human-readable
comparison summary:

    veyrost-review compare before.json after.json --format summary --locale tg

The localized display uses the same already computed comparison, translating
only aggregate labels and the gate explanation. Numeric scores and counts,
canonical status and threshold codes, compatibility reason codes and exit
codes stay unchanged. A provisional comparison is still provisional and a
disabled threshold does not override incompleteness or incompatibility.
Individual findings, check identifiers, paths and other raw evidence are
not shown by this format. Existing English or omitted-locale output is
unchanged. To retain full machine-readable results use `--format json`;
to retain only the machine-readable aggregate use `--format summary-json`.
Neither accepts `--locale`.

### Compact human-readable Markdown

For a human handoff, rather than the full evidence-bearing Markdown report:

    veyrost-review compare before.json after.json --format summary-md --locale tg --output summary-tg.md

This format wraps the existing compact human summary in a Markdown heading,
list and before/after coverage section. It has the same 15 review text language codes
as `summary`: omit `--locale` or use `en` for identical English bytes.
Scores, counts, comparison threshold, reason/status codes, provisional
warnings and exit codes remain the computed result. Incomplete or
incompatible evidence is still not a passing review (exit 4), including
with `--fail-on none`. Markdown syntax in displayed values is escaped;
the rendered text retains the codes, but it is not a JSON schema.
Choose `--format summary-json` for canonical machine-readable aggregate
fields instead. This compact Markdown contains no individual findings,
timestamps, paths, fingerprints or check identifiers. Aggregate values
can still be sensitive and are not a privacy or quality certification.
The detailed `--format markdown` or `md` output is unchanged and does
include individual evidence; selecting a filename ending in `.md` alone
does not select the compact format. Use a fresh output filename.

### Localized inspection of one snapshot

For the same compact snapshot inspection in a preferred language:

    veyrost-review inspect before.json --locale tg
    veyrost-review inspect before.json --locale tg --output before-summary-tg.txt

All 15 review text locales are accepted for human-readable inspection text
and explicit compact Markdown:

    veyrost-review inspect before.json --format markdown --locale tg --output before-summary-tg.md

Markdown uses the same localized heading, seven aggregate lines and integrity
caveat, with literal Markdown escaping. This is not the detailed comparison
Markdown format. On an older installed revision that lacks the format in
`inspect --help`, omit it. Use `--json` alone (or `--format json` when listed) for the existing canonical
inspection summary; repeated format choices and JSON with locale options conflict.
Only labels and the integrity caveat change; the original UTC capture time,
tool/version, score, grade, counts and canonical COMPLETE/INCOMPLETE coverage
codes stay unchanged. Incomplete evidence retains the PROVISIONAL marker and
exit 4. The result contains no filenames, individual findings or raw evidence,
but its time, score and counts can still be sensitive. It is not a comparison,
a new scan, or proof that the snapshot is authentic. Saving writes that same
localized text or selected Markdown. Explicit non-English locale saves use the localized,
path-free acknowledgment with the actual exit code. English/default
confirmations retain the local destination path. Use a new filename for
each export. Default text and explicit English are
byte-identical, and the existing `inspect --json` summary is not localized;
combining JSON (`--json` or `--format json`) with `--locale` returns exit 2.

### Read HTML reports with larger text

Open the HTML file directly in a local browser. Use the browser's default text-size setting to enlarge it. Where the Report colors control is available, choose System, Light, or Dark for the current report. System follows the browser's color preference; a new report starts with System rather than storing a choice from another file.

Use the contents links to jump to sections and Back to contents to return, including near the start of long evidence lists. These are regular links, so you can use Tab to focus them and Enter to follow them. On narrow screens or with larger text, the tables may need to scroll sideways independently of the page. When the scrolling hint appears, Tab to the labelled table region and use the Left/Right arrow keys, or use its horizontal scrolling control. The table keeps its native row and column headings.

### Print or save the HTML report as a PDF

Open the saved `review.html` in a local browser. The standalone report works offline; use the browser's Print or Save as PDF feature if available. Its print layout omits the screen navigation and color controls and keeps individual entries together when they fit on a page. Check the print preview, especially for long reports. Printing does not rerun the comparison or change its exit code.

The printed pages still contain detailed evidence, including relative filenames. Browser-added headers and footers may also disclose the local file URL or date. Turn those off when the browser permits it and review the resulting PDF before sharing. Use the compact inspection summary instead if the recipient only needs aggregate counts, and retain the original snapshots for any subsequent comparison.

### Keep repeated reviews separate

If a POSIX shell script runs reviews repeatedly, give each run a fresh sibling directory. This keeps each pair of snapshots with its report and leaves earlier runs intact. From the project directory:

    mkdir -p ../review-artifacts || exit 2
    run_dir=$(mktemp -d ../review-artifacts/run.XXXXXX) || exit 2
    printf 'Review artifacts: %s\n' "$run_dir"
    veyrost-review snapshot . --output "$run_dir/before.json" || exit $?
    # Make and test your change.
    veyrost-review snapshot . --output "$run_dir/after.json" || exit $?
    veyrost-review compare "$run_dir/before.json" "$run_dir/after.json" --format json --output "$run_dir/review.json"

Use the printed path to find that run's artifacts. A failed capture stops the script; exit 4 can still leave incomplete evidence to inspect. The final comparison keeps its own exit code even when it saves a report.

### Keeping a baseline for the next change

Keep the accepted candidate's **snapshot** as the next `BEFORE.json`, as long as it describes the exact accepted files and the tool version and scan policy still match. For example, if `after-change-1.json` is the accepted snapshot and you capture fresh evidence in `after-change-2.json`:

    veyrost-review compare after-change-1.json after-change-2.json --format json --output review-change-2.json

The saved comparison `review-change-2.json` describes the differences; it cannot be used as a snapshot, even though it contains before/after metadata and also ends in `.json`. Keep the original snapshots alongside the report so you can repeat or continue the review.

## Exit codes and automation

| Code | Meaning |
|---:|---|
| 0 | `snapshot`: complete capture. `inspect`: valid saved snapshot reporting complete coverage. `compare`: complete, compatible evidence without threshold regressions. |
| 1 | Introduced/worsened findings meet the comparison threshold |
| 2 | Invalid command, configuration, input artifact or output destination |
| 3 | Unexpected internal error; no successful gate result exists |
| 4 | `snapshot`: incomplete capture was saved. `inspect`: valid saved snapshot reporting incomplete coverage. `compare`: incomplete or incompatible evidence. |

A successful `inspect` validates the saved file's structure and integrity. It does not confirm that the capture is authentic or that a comparison would pass. Use `compare` and retain that command's own exit code for gate decisions.

Keep every nonzero code visible in automation. Do not turn code 4 into a pass. Check the coverage issues or compatibility reasons before deciding what to capture again.

For review in CI, capture the trusted baseline and candidate using the same package/rule version and declared ignore policy. Store artifacts outside both repositories. Compare them and retain the exit code. Do not execute repository package scripts merely to produce a snapshot.

To save a report and keep the comparison's exit code, use this as the final part of a POSIX shell step, running from the project directory. Use a fresh report filename and configure later artifact collection to run even when the comparison step fails.

```sh
status=0
veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json \
  --fail-on low --format json --output ../review-artifacts/review.json || status=$?
printf 'Review exit: %s\n' "$status" >&2
exit "$status"
```

The `||` saves the comparison's exit code even in a shell that exits on errors. It does not turn a failed review into success. Codes 1 and 4 can still save reports; a code 2 input or destination error may produce no new report. Avoid piping the compare command through another command when you need its exit code: the pipeline can instead report the last command's status.

The baseline and candidate can be in different checkout directories. If their observed files and effective policy are identical and both scans complete, existing findings persist even when you move the saved snapshots elsewhere. The capture time can differ; the two snapshot files need not be byte-for-byte identical.

## Verification and release preparation

Run npm test and npm run check from a source clone. The acceptance workflow packs and installs the local tarball, executes both installed binaries, exercises complete/incomplete/regression cases and checks portable evidence/output boundaries. Separate benchmark and browser checks record their actual environments and limits; see benchmark.md and the pull request results.

No public package publish or deployment is required to use the branch. Before any release, review the exact commit, verify the package manifest and both binaries, run the current acceptance matrix, confirm no synthetic development fixture or local output is packaged, align the version/changelog, and review any evidence-schema or policy change. Preserve the MIT license and attribution. Existing snapshots are intentionally incomparable after a rule/policy-version change; retain or regenerate baselines accordingly.

Known limits include narrow pattern coverage, no live credential validation, no Git-history/staged-file model, conservative renames, no proof of scan authenticity and no atomic view of a changing repository. Physical Termux/Android device behavior requires separate validation.
