# CLI and configuration reference

## Scanner

    veyrost-devkit [DIRECTORY] [options]
    node src/cli.js [DIRECTORY] [options]

DIRECTORY defaults to the current directory. The scanner reports all observed findings and gates them at the configured threshold.

| Option | Meaning |
|---|---|
| --format text | Terminal report; default (terminal alias also supported) |
| --format json | Full schema-2 local report, including repository path |
| --format markdown | Markdown report (md alias also supported) |
| --format html | Standalone offline HTML report |
| --format svg | Animated SVG card; static with reduced motion |
| --format badge | Compact SVG badge |
| --json | Shortcut for --format json |
| --output FILE, -o FILE | Write a new file outside DIRECTORY; parent must already exist |
| --config FILE | Read bounded JSON config; relative to DIRECTORY unless absolute |
| --strict | Fail on low-or-higher findings or score below 80; incomplete still returns 4 |
| --help, -h | Usage and examples |

Separated option values cannot consume another option. For dash-prefixed paths use --output=-report.json or ./-report.json. Empty option values and unknown arguments are errors. Existing argument-validation behavior is retained.

    veyrost-devkit ./project --format html --output ./review.html
    veyrost-devkit ./project --config ./settings/scan.json
    veyrost-devkit ./project --json

## Review

    veyrost-review snapshot [DIRECTORY] --output FILE [--config FILE]
    veyrost-review compare BEFORE.json AFTER.json [options]
    node src/review-cli.js --help

Snapshot requires a new explicit output file outside the target directory. A complete capture succeeds even with debt. It saves incomplete evidence but exits 4. Snapshot accepts output/config/help options only; it does not suppress findings with a threshold.

| Compare option | Meaning |
|---|---|
| --format text | Terminal output; default (terminal alias supported) |
| --format summary | Compact terminal output with the decision, finding totals and before/after coverage |
| --format json | Structured comparison with counts, buckets, evidence and gate |
| --format markdown | Markdown review (md alias supported) |
| --format html | Standalone offline HTML |
| --output FILE, -o FILE | Write a new report instead of stdout |
| --fail-on LEVEL | critical, high (default), medium, low, info, none |
| --help, -h | Usage and examples |

The standalone --version option prints the package/tool version. The review CLI accepts -- to end option parsing before positional paths. Duplicate options, missing values and options for the wrong command return 2.

    veyrost-review snapshot ./project --output ./before.json
    veyrost-review snapshot ./project --output ./after.json
    veyrost-review compare ./before.json ./after.json --format json
    veyrost-review compare ./before.json ./after.json --fail-on low --format summary
    veyrost-review compare ./before.json ./after.json --fail-on medium --format html --output ./review.html

Use `summary` to skim the outcome without printing every finding. It still shows why an incomplete or incompatible comparison could not pass and preserves the same exit code as the full report. To inspect individual findings, coverage issues and checks, rerun the comparison on the same snapshots with `--format text`. Use `--format json` for scripts that parse result fields.

The after snapshot should represent actual changes made after before. Repeated scans without changes preserve existing debt. For detailed semantics, see [Offline change review](review.md).

## Exit codes

| Code | Scanner | Snapshot | Inspect | Compare |
|---:|---|---|---|---|
| 0 | Complete scan below finding/strict gate | Complete capture, including existing debt | Valid saved snapshot with complete declared coverage; not a gate result | Complete compatible evidence without threshold regressions |
| 1 | Finding threshold or strict score fails | Not used for existing debt | No finding gate; a closed output pipe can return 1 | Introduced/worsened findings meet threshold |
| 2 | Invalid arguments/config/target/output | Invalid arguments/config/target/output | Invalid arguments, unreadable/invalid snapshot, or unavailable output | Invalid arguments/artifact/output |
| 3 | Unexpected internal error | Unexpected internal error | Unexpected internal error | Unexpected internal error |
| 4 | Incomplete declared inspection | Incomplete evidence saved | Valid incomplete snapshot; summary printed or saved | Incomplete or incompatible evidence |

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

Outputs are at most 64 MiB. Use --output with a new filename and an existing local parent directory. The writer refuses existing destinations, output symlinks and symlink parents, and publishes only a complete temporary file using an atomic hard link. There is no overwrite flag. Keep the destination directory stable while writing; choose another local directory if its filesystem does not support hard links.

Snapshot and scanner output must be outside the scanned repository. Compare inputs contain no absolute root, so comparison output cannot enforce a former scan boundary; use the same external artifacts directory. No existing source or evidence file is overwritten.
