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
| --config FILE | Read bounded JSON config; relative to DIRECTORY unless absolute |
| --strict | Fail on low-or-higher findings or score below 80; incomplete still returns 4 |
| --help, -h | Usage and examples |
| --version | Print the tool version without scanning; use on its own |

The terminal report previews at most ten recommended next steps and labels the preview when there are more. This display limit does not change the report result or exit code.

Select one report locale at generation time; `--locale tg` and `--locale=tg` are equivalent. Omit the option for English. For the scanner, `--locale` requires `--format html`; `compare` also accepts it with compact human `--format summary` or `--format summary-md`, and `inspect` accepts it for text or compact Markdown (not with JSON (`--json` or `--format json`)). Unsupported or repeated locale values return exit 2 before writing a report. The review text formats have a separate supported-locale list from HTML. Raw evidence is not translated or changed. See [report languages](review.md#html-report-languages).

Choose one report format. Conflicting `--format` and `--json` selections exit 2 without writing a report; equivalent spellings such as `--json --format=json` still work.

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
    veyrost-review guide --help
    veyrost-review snapshot --help
    veyrost-review inspect --help
    veyrost-review compare --help
    node src/review-cli.js --help

The explicit `guide` command prints a deterministic local command guide, with
examples of **existing saved-artifact** inspect and compare commands. It accepts
`--locale CODE` (or `--locale=CODE`), the standalone `--locales` option, and help. The 15 local review text codes are
`en` (default), `tg`, `ru`, `uz`, `tr`, `es`, `fr`, `de`, `pt`, `it`, `id`,
`az`, `zh`, `hi`, `ja` (the latest additions are Simplified Chinese, Hindi and Japanese).
No path or output option is accepted and no examples, scans or comparisons
are executed. Output is text on stdout; invalid/repeated locale or unexpected
arguments return exit 2. `guide --help` and `help guide` show the same English
command-specific help. A guide exit of 0 only means the text printed. The
selected guide locale does not change any later command or JSON format.

For a format-specific language chooser, run:

    veyrost-review guide --locales

This fixed text lists language names and codes from the installed compact
human review and HTML registries. The compact column applies to `guide`,
`inspect` text/Markdown, and `compare --format summary` or `summary-md`;
HTML is reported separately. A missing HTML locale must be replaced with
an explicitly supported code such as `en`; the report command does not
silently change its language. Individual evidence is not translated.
`--locales` cannot be combined with `--locale`, a value, a path, an
output option or another report command. It reads nothing, writes no
report and has no gate result. Check installed `guide --help` before using
this option on an older revision; the individual command help lists the
supported locales there.

Snapshot requires a new explicit output file outside the target directory. A complete capture succeeds even with debt. It saves incomplete evidence but exits 4. Snapshot accepts output/config/help options only; it does not suppress findings with a threshold.

To check a saved snapshot before comparing it, run `veyrost-review inspect ./before.json`.
It validates one file using the same reader as compare, then prints a short plain-text summary:
UTC capture time, tool version, declared coverage, score, and selected counts.
It does not rescan the project, change the input or include file paths in the summary. A complete snapshot
returns 0 even if it contains findings; this is not a comparison decision or a guarantee of authenticity.
A valid but incomplete snapshot displays a provisional score and returns 4; unreadable or invalid inputs return 2.
Select `veyrost-review inspect ./before.json --locale tg` for human-readable text in any of the
15 review text languages. UTC capture time, tool version, values, grades, canonical coverage codes
and exit behavior stay unchanged. Omitted locale and `--locale en` produce identical English text.
`--locale` is incompatible with JSON; command help and errors remain English.
For a shareable human-readable document, choose explicit compact Markdown:

    veyrost-review inspect ./before.json --format markdown --locale tg --output ./inspection.md

It renders the same aggregate text as a heading, seven bullet lines and
integrity caveat, escaping Markdown syntax. It retains the captured UTC
time and values, complete/incomplete coverage, provisional status and
exit code, not paths, IDs or individual evidence. A compact artifact is
not automatically public or anonymous. When `inspect --help` lists all three
values, `--format text` is the same as default text and `--format json` is
the same compact JSON as `--json`; `--format markdown` selects the existing
compact Markdown. Do not combine `--json` with `--format` or repeat the format
flag. Older versions may accept only the Markdown value, or only default text
and `--json`; use the installed help to choose.
When saving text or Markdown with an explicit non-English locale, inspect confirms the
requested file was saved and prints the actual exit code, without printing
the destination path. Default and explicit English confirmations retain
their original path text. Explicit `--quiet-save` with `--output FILE`
and inspect text or Markdown omits only the save acknowledgment in any locale. It never
hides errors or changes the saved bytes or exit code; check the actual exit
and the file.
Use `veyrost-review inspect ./before.json --json` (or `--format json` when listed) for one JSON document with the same summary
fields and exit codes, not the full snapshot or a comparison. For example, `coverage.complete` and
`score.provisional` describe the evidence in that one file. Add `--output FILE` (or `-o FILE`) to save
the same text, Markdown or JSON to a new file instead of printing it. Inspect never overwrites an existing
file. It still exits 4 after saving a summary for a valid but incomplete snapshot.

| Compare option | Meaning |
|---|---|
| --format text | Terminal output; default (terminal alias supported) |
| --format summary | Compact terminal output with the decision, finding totals and before/after coverage |
| --format summary-md | Compact human Markdown with heading/list and aggregate coverage; no individual findings, paths, IDs or raw details |
| --format summary-json | Compact machine-readable comparison outcome; no individual findings, paths or fingerprints |
| --format json | Structured comparison with counts, buckets, evidence and gate |
| --format markdown | Markdown review (md alias supported) |
| --format html | Standalone offline HTML |
| --locale CODE | HTML or compact human text/Markdown language (separate locale lists per format, see compare --help) |
| --output FILE, -o FILE | Write a new report instead of stdout |
| --quiet-save | With `--output` and `summary` or `summary-md`, omit only the save acknowledgment |
| --fail-on LEVEL | critical, high (default), medium, low, info, none |
| --help, -h | Usage and examples |

The standalone --version option prints the package/tool version. The review CLI accepts -- to end option parsing before positional paths. Duplicate options, missing values and options for the wrong command return 2.

    veyrost-review snapshot ./project --output ./before.json
    veyrost-review snapshot ./project --output ./after.json
    veyrost-review compare ./before.json ./after.json --format json
    veyrost-review compare ./before.json ./after.json --fail-on low --format summary
    veyrost-review compare ./before.json ./after.json --fail-on medium --format html --output ./review.html

Use `--config` with `snapshot`; it sets the capture policy. Use `--format` and `--fail-on` with `compare` to select how the saved evidence is reviewed. If an option belongs to the other command, the CLI points to that command’s help without printing the option value.

Use `summary` to skim the outcome without printing every finding. It still shows why an incomplete or incompatible comparison could not pass and preserves the same exit code as the full report. Add `--locale tg` (or another supported code) for translated summary labels, status and gate explanation. Numeric fields and canonical comparison codes remain unchanged; English/default summaries remain identical. `summary-md` presents the same compact human information in Markdown (with
literal syntax escaped) and also accepts all 15 review text locale codes.
For `summary` and `summary-md`, a successful file write with an explicit
non-English locale prints a localized acknowledgment with the original exit
code and no destination path. It does not replace the saved body or indicate
that a comparison passed. English/default and other formats retain legacy
save confirmations. Add `--quiet-save` only with a saved compact human report;
it is a valueless flag, not a global silent mode. The report file is unchanged,
stdout remains empty for successful publication (including exits 1/4 when
evidence fails or is incomplete), and any error still goes to stderr. Check
the exit code and the actual report. Unsupported format/command combinations
return 2 before reading artifacts.
Default and explicit English Markdown are identical. A disabled threshold is explained
without changing coverage or compatibility. Full Markdown and JSON remain
unchanged; `--locale` is not available for full Markdown, `summary-json`
or full JSON. To inspect individual findings, coverage issues and checks, rerun the comparison on the same snapshots with `--format text`. Use `--format summary-json` for scripts that need only aggregate decision, score, counts, and coverage. Use `--format json` (or `--json`) for the complete structured comparison. Both formats preserve the comparison exit code.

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

If a review output pipe closes early (for example, when a downstream reader stops), the executable stops without a stack trace. It returns 1 if the review otherwise succeeded, or keeps the existing nonzero result (including 4 for incomplete evidence). Use a reader that consumes the full report for automation.

Incomplete has priority over finding thresholds and failOn none. A comparison never treats unobserved findings as confirmed resolved. Missing coverage in a legacy report is not evidence of a complete scan.

## Configuration

The default filename is veyrost.config.json in the target repository. An explicit --config path is resolved against that repository unless absolute. A user-selected external config remains bounded and must be a readable UTF-8 regular file; symlink config files are refused. Missing default config uses defaults. Missing explicit config, malformed JSON, unsupported keys or invalid values return 2.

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

Scanner configuration failOn accepts critical, high, medium, low or none. The compare command has its own --fail-on option and additionally accepts info. Thresholds do not change the coverage policy fingerprint.

## Selected text scope

The declared scope includes common JavaScript/TypeScript, JSON, YAML, Markdown, plain text, shell, markup/style, configuration, Python, Ruby, Go, Rust, Java/Kotlin, PHP, C#/C/C++, Swift, SQL and Terraform extensions. README/LICENSE names, .gitignore, .env and .env.* are recognized. An ignored .env remains excluded; type recognition does not override ignore policy.

Unsupported file types and symbolic links are counted policy exclusions. A selected text file containing binary data or invalid UTF-8 is an inspection failure. Nonportable paths are disclosed as UNSUPPORTED_PATH with a safe root marker. Full limits, issues and effective policy identity appear in JSON.

## Artifact bounds and output safety

Snapshots use a versioned envelope and schema-2 report. Input files are at most 32 MiB. Findings are limited to 10,000, issues to 2,000, checks to 128, and relative paths to 4,096 characters. The validator checks all collection, integer, score, count, fingerprint, catalog and digest invariants. Unknown fields and older unbounded report formats are refused rather than silently trusted.

Outputs are at most 64 MiB. Use --output with a new filename and an existing local parent directory. Directory-style output paths such as `report.json/`, `report.json/.`, `.`, `..` and `missing/child/..` are rejected with exit 2 before normalization and do not create a file. The writer refuses existing destinations, output symlinks and symlink parents, and publishes only a complete temporary file using an atomic hard link. There is no overwrite flag. Keep the destination directory stable while writing; choose another local directory if its filesystem does not support hard links.

Snapshot and scanner output must be outside the scanned repository. Compare inputs contain no absolute root, so comparison output cannot enforce a former scan boundary; use the same external artifacts directory. No existing source or evidence file is overwritten.
