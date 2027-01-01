# CLI and configuration reference

## Scanner

    veyrost-devkit [DIRECTORY] [options]
    node src/cli.js [DIRECTORY] [options]

Omit DIRECTORY or use `.` to scan the current directory. An explicitly empty directory argument (for example, an empty quoted shell variable) returns exit 2 in both the scanner and `veyrost-review snapshot`. The scanner reports all observed findings and gates them at the configured threshold.

For both the scanner and snapshot, a missing target returns exit 2. If the filesystem identifies a non-directory path component, the CLI explains that instead. These diagnostics do not repeat the supplied path.

| Option | Meaning |
|---|---|
| --format text | Terminal report with UTC capture time and tool version; default (terminal alias also supported) |
| --format json | Full schema-2 local report, including repository path |
| --format markdown | Markdown report (md alias also supported) |
| --format html | Standalone offline HTML report |
| --locale CODE | HTML interface language (en, tg, ru, uz, tr, es, fr, de, pt); requires --format html |
| --format svg | Animated SVG card; static with reduced motion |
| --format badge | Compact SVG badge |
| --json | Shortcut for --format json |
| --output FILE, -o FILE | Write one new file outside DIRECTORY; parent must already exist |
| --quiet-save | With --output, omit the save acknowledgment; errors and exit codes remain (check installed help) |
| --config FILE | Read bounded JSON config; relative to DIRECTORY unless absolute |
| --strict | Fail on low-or-higher findings or score below 80; incomplete still returns 4 |
| --help, -h | Usage and examples |
| --version | Print the tool version without scanning; use on its own |

The terminal report previews at most ten recommended next steps and labels the preview when there are more. This display limit does not change the report result or exit code.

Select one HTML locale at generation time; `--locale tg` and `--locale=tg` are equivalent. Omit the option for English. For the scanner, `--locale` is accepted only with `--format html`; saved review also has explicit compact human locales, and unsupported or repeated locale values return exit 2 before writing a report. Raw evidence is not translated or changed. See [HTML report languages](review.md#html-report-languages).

On revisions that list `--quiet-save` in scanner help, use it with one explicit `--output FILE`. No acknowledgment is written to stdout; the complete or incomplete report is still published with its normal exit status. Invalid options or output failures still return exit 2 and diagnostics. This does not sanitize report contents or permit overwriting an existing file. Without this flag, the destination acknowledgment is unchanged.

Choose one report format. Conflicting `--format` and `--json` selections exit 2 without writing a report; equivalent spellings such as `--json --format=json` still work.

Switches such as `--json`, `--strict`, `--help` and `--version` do not take
values. Omit a switch to disable it: `--strict=false` and `--json=true` are
invalid, not boolean assignments. To choose JSON, pass `--json` or
`--format=json`. To choose ordinary scanning, omit `--strict`. Newer
revisions name the offending switch without printing its supplied value;
older revisions may report an unknown option. Either form of the error
returns exit 2 before scanning or saving. This does not change the meaning
of an explicit path following the `--` separator.

Use `--` to end options before a dash-prefixed DIRECTORY; place options before the separator. For dash-prefixed output filenames, use `--output=-report.json`, `-o=-report.json`, or `--output ./-report.json` from outside the scanned directory. Separated option values cannot consume another option or the separator itself. Empty option values and unknown arguments are errors. Unknown options, unsupported format values and extra positional arguments receive a usage hint without repeating the arbitrary supplied text. Specify `--config` only once: a repeated configuration argument returns exit 2 instead of silently choosing the last file. Specify the output option only once: repeats of either alias return exit 2 without writing a file.

If the receiving program closes a stdout pipe before the scanner finishes writing, the scanner stops without a stack trace. It returns 1 if the scan otherwise succeeded, or keeps the existing nonzero result.

    veyrost-devkit ./project --format html --output ./review.html
    veyrost-devkit ./project --config ./settings/scan.json
    veyrost-devkit ./project --json
    veyrost-devkit --json -- -project
    veyrost-devkit --version

From the DEVKIT source checkout, the `scan`, `report:json` and `report:svg` npm
shortcuts also accept one local directory after `--`. Omit it to inspect the
checkout itself. Use `--silent` for JSON or SVG on stdout without the npm banner.

    npm run --silent report:json -- ../local-project

## Review

    veyrost-review snapshot [DIRECTORY] --output FILE [--config FILE]
    veyrost-review compare BEFORE.json AFTER.json [options]
    veyrost-review inspect SNAPSHOT.json [--json | --format TYPE] [--locale CODE] [--output FILE] [--quiet-save]
    veyrost-review guide [--locale CODE | --locales]
    veyrost-review snapshot --help
    veyrost-review inspect --help
    veyrost-review compare --help
    node src/review-cli.js --help

Snapshot requires a new explicit output file outside the target directory. A complete capture succeeds even with debt. It saves incomplete evidence but exits 4. Snapshot accepts output/config/help options only; it does not suppress findings with a threshold.

To check a saved snapshot before comparing it, run `veyrost-review inspect ./before.json`.
It validates one file using the same reader as compare, then prints a short plain-text summary:
UTC capture time, tool version, declared coverage, score, and selected counts.
It does not rescan the project, change the input or include file paths in the summary. A complete snapshot
returns 0 even if it contains findings; this is not a comparison decision or a guarantee of authenticity.
A valid but incomplete snapshot displays a provisional score and returns 4; unreadable or invalid inputs return 2.
Use `veyrost-review inspect ./before.json --json` for one JSON document with the same summary
fields and exit codes, not the full snapshot or a comparison. For example, `coverage.complete` and
`score.provisional` describe the evidence in that one file. Add `--output FILE` (or `-o FILE`) to save
the same text or JSON to a new file instead of printing it. Compact Markdown is available as `--format markdown`; text/Markdown support explicit locale. With `--output`, `--quiet-save` omits only the human save acknowledgment. Inspect never overwrites an existing
file. It still exits 4 after saving a summary for a valid but incomplete snapshot.

| Compare option | Meaning |
|---|---|
| --format text | Terminal output; default (terminal alias supported) |
| --format summary | Compact terminal output with the decision, finding totals and before/after coverage |
| --format summary-md | Compact Markdown with the same aggregate decision and coverage |
| --format summary-json | Compact machine-readable comparison outcome; no individual findings, paths or fingerprints |
| --format json | Structured comparison with counts, buckets, evidence and gate |
| --format markdown | Markdown review (md alias supported) |
| --format html | Standalone offline HTML |
| --locale CODE | HTML interface or compact summary/summary-md language; use guide --locales for supported codes |
| --quiet-save | With --output and summary/summary-md, omit only the save notice |
| --output FILE, -o FILE | Write a new report instead of stdout |
| --fail-on LEVEL | critical, high (default), medium, low, info, none |
| --help, -h | Usage and examples |

The standalone --version option prints the package/tool version. The review CLI accepts -- to end option parsing before positional paths. Duplicate options, missing values and options for the wrong command return 2.

    veyrost-review snapshot ./project --output ./before.json
    veyrost-review snapshot ./project --output ./after.json
    veyrost-review compare ./before.json ./after.json --format json
    veyrost-review compare ./before.json ./after.json --fail-on low --format summary
    veyrost-review compare ./before.json ./after.json --fail-on medium --format html --output ./review.html

Use `--config` with `snapshot`; it sets the capture policy. Use `--format` and `--fail-on` with `compare` to select how the saved evidence is reviewed. If an option belongs to the other command, the CLI points to that command’s help without printing the option value.

Use `summary` to skim the outcome without printing every finding. It still shows why an incomplete or incompatible comparison could not pass and preserves the same exit code as the full report. To inspect individual findings, coverage issues and checks, rerun the comparison on the same snapshots with `--format text`. Use `--format summary-json` for scripts that need only aggregate decision, score, counts, and coverage. Use `--format json` (or `--json`) for the complete structured comparison. Both formats preserve the comparison exit code.

When given an explicit `--output`, compare checks that the filename is available before reading either snapshot. The destination is checked again when publishing the report.

If a snapshot cannot be read or validated, the error identifies the rejected position (`BEFORE.json` or `AFTER.json`) without printing the path. Both cases return exit 2.

The after snapshot should represent actual changes made after before. Repeated scans without changes preserve existing debt. For detailed semantics, see [Offline change review](review.md).

## Exit codes

| Code | Scanner | Snapshot | Inspect | Compare |
|---:|---|---|---|---|
| 0 | Complete scan below finding/strict gate | Complete capture, including existing debt | Valid saved snapshot with complete declared coverage; not a gate result | Complete compatible evidence without threshold regressions |
| 1 | Finding threshold or strict score fails | Not used for existing debt | No finding gate; a closed output pipe can return 1 | Introduced/worsened findings meet threshold |
| 2 | Invalid arguments/config/target/output | Invalid arguments/config/target/output | Invalid arguments, unreadable/invalid snapshot, or unavailable output | Invalid arguments/artifact/output |
| 3 | Unexpected internal error | Unexpected internal error | Unexpected internal error | Unexpected internal error |
| 4 | Incomplete declared inspection | Incomplete evidence saved | Valid incomplete snapshot; summary printed or saved | Incomplete or incompatible evidence |

Terminal delivery is separate from the scan or review result. If a terminal consumer closes the output pipe, an otherwise successful
review returns 1; a previously determined nonzero outcome is retained.
That 1 does not by itself prove that findings met the threshold.
Newer source revisions also handle output storage errors such as a full
disk, an exhausted quota, a read-only destination or an I/O error:
an otherwise successful review returns 2, and an already determined
nonzero status remains unchanged. Unexpected terminal stream errors
return 3 when the command otherwise succeeded. A bounded diagnostic is
written to stderr when available. Older versions may handle these failures
differently.

A stale terminal-output handle (`ESTALE`) is also a delivery failure.
Revisions with the specific message `Terminal output storage reported a
stale file handle. Check the output destination.` return 2 for an otherwise
successful command; older revisions may report a generic stream error
instead. This diagnosis is not a verdict on the snapshots or the
destination's available capacity. Restore normal access to the intended
destination, or choose a fresh allowed output filename. Do not append to
a possibly partial redirected file or retry blindly: the failing stream
might already contain some data.

In either case the terminal output may be incomplete. In particular,
exit 4 still means the evidence was incomplete or incompatible; a failure
to deliver its output does not turn it into a pass. If an artifact was
published before its terminal acknowledgment failed, verify the artifact
separately; do not assume it was lost or that the saved file is new.
Retain the original exit code and error, keep both input snapshots,
and choose a fresh allowed output filename when repeating the same review.
Do not change the finding threshold or suppress a nonzero code to obtain a
successful-looking result.

Incomplete has priority over finding thresholds and failOn none. A comparison never treats unobserved findings as confirmed resolved. Missing coverage in a legacy report is not evidence of a complete scan.

## Configuration

The default filename is veyrost.config.json in the target repository. An explicit --config path is resolved against that repository unless absolute. A user-selected external config remains bounded and must be a readable UTF-8 regular file; symlink config files are refused. Missing default config uses defaults. Missing explicit config, malformed JSON, unsupported keys or invalid values return 2.
If an explicitly selected config is reported missing even though it exists
in the shell directory, remember that the target directory is the base.
Use the path relative to that target or the absolute path to the intended
file; do not copy it into the project just to resolve the error. A missing
explicit file never silently falls back to defaults or creates an artifact.

### Recover from configuration path errors

The scanner and snapshot command use the same configuration loader. A
configuration path failure returns exit 2 before a report or snapshot is
published. Recent source revisions distinguish these cases:

| Diagnostic | What to check |
|---|---|
| A component of the configuration path is not a directory | A parent component may be a regular file. Select the actual configuration file in an existing directory. |
| Configuration path is too long | Use a shorter existing path to the same intended file. |
| Configuration file access was denied | Confirm that the intended file is readable using the normal account and permissions. |
| Configuration path contains a symbolic-link loop | Choose a direct path without a loop; the config file itself must not be a symlink. |
| Configuration must be a regular file, not a directory or special file. | Select the intended JSON file, not the directory containing it or another file type. |
| Configuration must be a regular file, not a symbolic link. | Select the actual readable configuration file explicitly, after verifying that it is the intended file. |
| Configuration must be a regular file inside the target repository, not a symbolic link. | The repository-default configuration cannot be a symlink. Select an intended regular file using an explicit `--config` path if needed. |

Older versions may describe the last three errors as requiring a readable
UTF-8 regular file. The refused directory or link is not read as JSON or
replaced. Do not remove a link or change filesystem permissions to make
a scan pass; verify the actual configuration you want to use instead.


Older versions may say only that the configuration is unavailable. Do not
change scan limits, use elevated privileges, or replace a configuration
just to make an error disappear. Once the path is corrected, use a new
output filename. The diagnostic does not repeat the selected path or the
operating-system error text.

### Recover from configuration storage errors

During initial file lookup, newer source revisions distinguish
`Configuration storage reported an I/O error. Restore access to the intended file before retrying.`
from
`Configuration storage reported a stale file handle. Restore access to the intended file before retrying.`
(`EIO` and `ESTALE` respectively). Older revisions may report only
`Configuration file is unavailable.` This is not a JSON syntax error or
evidence that the configuration is absent. Both commands refuse the
attempt with exit 2 and do not publish a new artifact.

Restore normal access to the intended storage and verify the same regular
JSON file before retrying with a fresh output name. If the default file
was selected, ensure it is present before retrying; if an explicit file
was selected, keep the same `--config` argument. Do not delete or replace
the file, change scan limits, or use elevated privileges to bypass the
failure. Retain prior evidence and confirm the recorded policy limits
in the successful new capture.

### Recover from file-handle exhaustion during preflight

If the operating system reports `EMFILE` or `ENFILE` during target or
configuration lookup, newer revisions distinguish two diagnostics:

- The operating system has no available file handles for the target directory. Close unused applications or files and retry.
- The operating system has no available file handles for the configuration file. Close unused applications or files and retry.

Older revisions may report only that the target directory or
configuration file is unavailable. Both commands stop with exit 2 before
publishing a report or snapshot. This is not evidence that the target is
missing or that the selected configuration contains invalid JSON.

Close unused applications or files using normal system controls. Retry
the same intended target and configuration with a fresh output name
once access returns. Verify that the original configuration still
exists; do not remove it, change scan limits, or switch to built-in
defaults to obtain a successful exit. Keep prior artifacts and inspect
the new capture independently.

### Recover from a configuration changed during reading

If the scanner or snapshot command reports
`Configuration changed while it was being read. Stop editing the file before retrying.`,
the existing bounded reader refused to use an unstable configuration.
An older revision may report a generic readable-file error instead.
The attempt exits with code 2 and does not publish a new report or
snapshot. Stop the editor or other writer, confirm the intended settings,
and run the command again using the stable file and a new output name.
Do not treat an earlier output file as evidence of the refused attempt;
keep earlier artifacts and compare only independently completed captures.
Do not increase limits or disable the reader's checks to make it pass.

Newer source revisions also compare the initial configuration file
observation with the bounded read. A file changed after the first lookup,
but before the reader opens it, can therefore trigger the same refusal.
Older loaders may accept the later stable contents instead; a successful
exit from such a loader does not prove the initially observed settings
were used. This is not a lock against concurrent edits. Stop concurrent
writers before capture and verify the recorded limits against the
intended configuration, including when the selected file is the default.

### Recover from a configuration that disappears

If the diagnostic says
`Configuration disappeared before it could be read. Restore the file before retrying.`,
the selected file was found initially but was missing when the bounded
reader examined it. Older revisions may report a generic readable-file
error. The failed attempt exits 2 without publishing evidence.

Restore the intended regular JSON file and verify the settings before
rerunning to a new output filename. This matters especially for the
repository-default configuration: a later invocation with no default
file present would legitimately use built-in defaults, which may not be
the intended policy. Do not retry without the file or remove `--config`
merely to obtain a successful exit. Preserve previous artifacts and
confirm the limits in the independently captured result.

### Recover from configuration encoding errors

A configuration must be JSON text saved as UTF-8, not a binary document
or UTF-16 export. Configuration and saved snapshot JSON can use LF or CRLF
line endings and an optional leading UTF-8 byte-order mark (BOM).
The existing input byte limits still apply to the entire file, including
the BOM and line endings. JSON syntax, configuration values and snapshot
schema validation still apply. Recent source revisions distinguish these diagnostics:

| Diagnostic | What to check |
|---|---|
| Configuration is not valid UTF-8. Save it as UTF-8 JSON text. | Open the original with the correct encoding and export JSON text as UTF-8. |
| Configuration contains a NUL byte. Save it as UTF-8 JSON text. | Check for an unintended binary or UTF-16 file; recover the intended JSON rather than removing bytes blindly. |

Older versions may report only that a readable UTF-8 regular file is
required. Both encoding failures return exit 2 before producing a scan
or snapshot artifact. The diagnostic does not include the configuration
contents or the selected filename. Preserve the original file, save the
corrected configuration separately, and point `--config` to that file.
A valid UTF-8 file can still contain malformed JSON or invalid settings;
encoding recovery does not make those settings valid.

Relative paths do not all use the same starting directory. For example, from the parent of `project/`:

    mkdir review-artifacts
    veyrost-devkit ./project --config settings/scan.json --format json --output review-artifacts/scan.json
    veyrost-review snapshot ./project --config settings/scan.json --output review-artifacts/before.json

Both commands read `project/settings/scan.json`, but write into `review-artifacts/` beside `project/`. Relative target and output paths start at the shell's working directory, not the target directory. Relative SNAPSHOT paths for `veyrost-review inspect` and BEFORE/AFTER paths for `veyrost-review compare` also start at the shell's working directory. You can move the artifact directory and inspect a saved snapshot there without the original project.

Example:

    {
      "maxFiles": 5000,
      "maxFileBytes": 1048576,
      "maxTotalBytes": 16777216,
      "maxDirectories": 5000,
      "maxEntries": 50000,
      "maxDepth": 32,
      "maxFindings": 1000,
      "maxIssues": 200,
      "excludedDirectories": ["vendor"],
      "ignorePatterns": ["generated/**"],
      "failOn": "high"
    }

| Limit | Default | Hard maximum | Meaning |
|---|---:|---:|---|
| maxFiles | 5,000 | 100,000 | Discovered in-scope regular files |
| maxFileBytes | 1,048,576 | 16,777,216 | Bytes allowed for one selected text file |
| maxTotalBytes | 16,777,216 | 134,217,728 | Total selected bytes read |
| maxDirectories | 5,000 | 50,000 | Visited directories, including root |
| maxEntries | 50,000 | 500,000 | Directory entries inspected |
| maxDepth | 32 | 128 | Traversal depth; 0 permits root files only |
| maxFindings | 1,000 | 10,000 | Retained finding occurrences |
| maxIssues | 200 | 2,000 | Retained coverage issues |
| maxConfigBytes | 65,536 | 65,536 | Fixed config input bound; not a config option |

All configurable limits are positive safe integers, except maxDepth which permits zero. The fixed configuration limit applies before parsing. Raising limits can increase memory/time; exceeding a budget records incomplete inspection rather than silently claiming success.

excludedDirectories contains directory names, not paths. Default exclusions .git, node_modules, coverage, dist and build remain in force; custom names add to them. ignorePatterns adds bounded patterns to the root .gitignore policy. Each configurable array permits at most 1,000 nonempty single-line strings of at most 1,024 characters. The bounded ignore matcher has a fixed 10,000,000-step safety budget; exceeding it produces MAX_IGNORE_STEPS and incomplete coverage. This is a declared local root-ignore policy, not a complete Git index/history implementation.

A nested ignore file is not a second policy source. For example,
`assets/.gitignore` containing `large.txt` does not exclude
`assets/large.txt` from DevKit. Both are ordinary selected text files
unless the supported root policy excludes them. With `maxFileBytes: 32`,
an oversized `assets/large.txt` records `MAX_FILE_BYTES` and exit 4;
an oversized nested `.gitignore` can itself record the same issue.
Neither nested rule text nor its modification changes the effective root
policy fingerprint. Use the declared scope, not Git's ignored-file list,
when interpreting a capture. Keep original evidence and agree on any
scope changes before recapturing both baseline and candidate; do not
exclude a file merely to make a gate pass.

The root `.gitignore` must be a regular readable file for its rules to
participate in the scan policy. A symbolic link at that name is counted
as a skipped link; DevKit does not read the linked rules. Default and
configured exclusions still apply, so coverage can be complete for that
effective policy even though the linked Git rules were not used.
Replacing a regular root ignore file containing effective rules with a
link changes the effective policy fingerprint: comparison against the
original capture is incompatible (exit 4), even if other settings match.
Check the skipped-link count and policy before interpreting the report.
Use the intended regular root policy consistently in both captures;
do not replace or remove a policy file to obtain a passing gate.

Scanner configuration failOn accepts critical, high, medium, low or none. The compare command has its own --fail-on option and additionally accepts info. Thresholds do not change the coverage policy fingerprint.

For example, an external configuration containing only `{"failOn":"none"}`
disables the ordinary scanner finding gate without suppressing observed
findings. Adding `--strict` to that same scan overrides the configured
threshold with `low` and requires a score of at least 80. Incomplete
coverage still takes priority. Snapshots captured with otherwise identical
external configurations that differ only in `failOn` remain comparable:
the review command chooses its own gate from the saved evidence. Changing
a scan budget or exclusion is a separate policy decision; do not change
those settings simply to obtain a passing review.

## Selected text scope

The declared scope includes common JavaScript/TypeScript, JSON, YAML, Markdown, plain text, shell, markup/style, configuration, Python, Ruby, Go, Rust, Java/Kotlin, PHP, C#/C/C++, Swift, SQL and Terraform extensions. README/LICENSE names, .gitignore, .env and .env.* are recognized. An ignored .env remains excluded; type recognition does not override ignore policy.

Unsupported file types and symbolic links are counted policy exclusions. A selected text file containing binary data or invalid UTF-8 is an inspection failure. Nonportable paths are disclosed as UNSUPPORTED_PATH with a safe root marker. Full limits, issues and effective policy identity appear in JSON.

## Artifact bounds and output safety

Snapshots use a versioned envelope and schema-2 report. Input files are at most 32 MiB. Findings are limited to 10,000, issues to 2,000, checks to 128, and relative paths to 4,096 characters. The validator checks all collection, integer, score, count, fingerprint, catalog and digest invariants. Unknown fields and older unbounded report formats are refused rather than silently trusted.

Outputs are at most 64 MiB. Use --output with a new filename and an existing local parent directory. Directory-style output paths such as `report.json/`, `report.json/.`, `.`, `..` and `missing/child/..` are rejected with exit 2 before normalization and do not create a file. The writer refuses existing destinations, output symlinks and symlink parents, and publishes only a complete temporary file using an atomic hard link. There is no overwrite flag. Keep the destination directory stable while writing; choose another local directory if its filesystem does not support hard links.

If output access is denied, choose a writable, existing local directory
outside the scanned repository for scanner or snapshot output. Use a new
filename instead of changing permissions on the source project or retrying
with administrator privileges. Recent revisions distinguish denied access
from an unavailable parent; older revisions may show a more generic output
error. On a revision with bounded parent-recheck diagnostics, the
same guidance is used if the parent becomes unavailable or inaccessible
between initial validation and the write's second parent check. That
second-check failure occurs before a temporary artifact is opened; the
diagnostic does not echo the private parent path. Select a stable,
existing local destination rather than retrying with elevated access.
A failed save returns exit 2 and is not a passing review.

If the directory disappears later, while the file is being written or
before publication, newer revisions may say `Output directory became
unavailable during the write.` Older revisions can report a generic
publication error instead. Either way, choose a different stable, writable,
existing local directory and a new filename. Do not treat a leftover
temporary file as a saved report. If the parent was replaced, cleanup may
not be possible without following the replaced path.

If exclusive reservation of the temporary output file fails, newer
revisions distinguish the error `Could not reserve a temporary output
file. Choose another existing local directory or try again.` from an
existing final destination. This is a local publication failure (exit 2),
not evidence that the requested report already exists. No artifact is
published, and a pre-existing temporary file is left untouched. Older
revisions may instead report that the output already exists. Preserve
unfamiliar temporary files; do not delete them or use them as reports.
Choose a stable, permitted output directory with a new filename and
repeat only the intended save, keeping earlier evidence intact.

Newer revisions also distinguish failures while verifying, writing,
synchronizing, or closing a temporary output file from failures during
its final publication. A message beginning with `Could not synchronize
temporary output to storage.` means the attempt to make the temporary
bytes durable failed; it does not establish that hard links are
unsupported. Likewise, `Could not write temporary output.` and
`Could not close temporary output safely.` identify the operation, not
the specific cause. Older revisions may give generic hard-link guidance
even for failures before publication. Do not infer the storage cause from
that generic message. Specific storage diagnostics, when available, still
take precedence.

For any of these explicit-save failures (exit 2), check the destination
directory and storage, choose a stable permitted directory and fresh
filename, and repeat the save. A temporary file is not completed evidence.
Do not weaken the gate, change scan limits, or delete earlier snapshots
to recover a failed output.

For an existing saved comparison, a destination failure does not require
new snapshots. Keep the original inputs, their order, format, and threshold
unchanged; retry only the destination. For example, with these saved
snapshots and an existing alternative directory:

```sh
veyrost-review compare before.json after.json --fail-on low --format json --output ./alternative/review.json
```

Read the new exit code: a successful write can still return 1 or 4.
Do not alter the threshold or the evidence merely to obtain exit 0.

Recent revisions also distinguish a read-only filesystem from full storage
or an exhausted storage quota. For read-only output, choose another writable
existing local directory; do not change permissions on the scanned source.
For full storage or quota, free space only in files you intend to remove or
choose another destination. A failed publication does not replace existing
evidence and cannot establish a successful scan or review.

### Recover from a destination file size limit

A destination can reject a write with `EFBIG` even when free space is
available. Revisions with a specific diagnostic say `Output exceeds the
destination file size limit.`; older revisions can report a generic
publication failure. This differs from the application's 64 MiB artifact
limit: choosing another destination does not change that application limit.

For a failed explicit save, exit 2 means no completed artifact has been
published. Choose a different existing local directory that can hold the
complete file, and use a new filename. Do not shorten the evidence, reduce
the scan limits, or change the comparison threshold to make the file fit.
For scanner and snapshot output, keep the destination outside the project.
For a comparison, reuse the same snapshots, order, format, and gate.

When redirecting stdout, the receiving file can be truncated; a reported
terminal output failure is not proof of a complete report. Use an explicit
`--output` to a fresh filename for an atomic saved artifact and check the
actual exit status after recovery.

### Recover from a stale output filesystem handle

A filesystem can return `ESTALE` if its handle to the intended output
directory or file is no longer valid. Revisions with a specific diagnostic
say `Output filesystem reported a stale file handle.` In older revisions
the same error can appear as a generic unavailable directory or publication
failure; it does not establish that hard links are unsupported.

Restore access to the intended directory or choose another stable,
existing writable local directory and a fresh filename. Do not retry the
same stale handle, change permissions on the source project, or treat any
temporary file as completed evidence. If the destination parent cannot be
verified, automatic cleanup may leave a temporary file; never use it
as the completed report. For an explicit save, exit 2 is a failed publication.

For a comparison of saved snapshots, the input evidence remains usable:
keep both snapshot files, their order, format and gate unchanged.
For example, after the alternative directory is already available:

```sh
veyrost-review compare before.json after.json --fail-on low --format json --output ./alternative/recovered.json
```

Check the actual exit code after recovery; an artifact saved successfully
can still report a failing or provisional comparison (exit 1 or 4).

If the operating system reports an overlong output path (`ENAMETOOLONG`),
newer revisions explain that the directory or filename must be shorter.
Older revisions may instead report an unavailable output directory or a
generic publication failure. Path limits depend on the operating system
and filesystem; there is no fixed portable maximum filename length.
Choose a shorter new filename in the same allowed existing directory,
or an existing shorter directory outside the scanned project. For example,
from the parent of the project and an existing `artifacts` directory:

```sh
veyrost-devkit ./project --json --output ./artifacts/review.json
veyrost-review snapshot ./project --output ./artifacts/before.json
```

Run either command with a filename that does not already exist. The
shorter path does not relax the no-overwrite rule, output size limit, or
scan coverage policy. Retain the original exit status; correcting a path
is not proof that the next scan passes its configured gate.

### Recover from a symbolic-link loop in the output path

A native `ELOOP` error during destination lookup, temporary reservation
or publication means the output path could not be used normally.
Supporting revisions report `Output path contains a symbolic-link loop.`;
older revisions may give a generic path, reservation or publication
diagnostic. Choose a stable, existing local directory without symbolic
links and a new filename. Do not follow the loop, weaken the path
restrictions or delete earlier evidence. Exit 2 is failed publication,
not a review verdict or proof that hard links are unsupported.
For a saved comparison, keep the original snapshot files, their order,
format and gate unchanged; repeat only the intended save at the new
destination. A recovered save can still return exit 1 or 4.

Snapshot and scanner output must be outside the scanned repository. Compare inputs contain no absolute root, so comparison output cannot enforce a former scan boundary; use the same external artifacts directory. No existing source or evidence file is overwritten.
