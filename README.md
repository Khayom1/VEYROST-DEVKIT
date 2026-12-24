# VEYROST-DEVKIT

**Offline repository health and change review.** Inspect project hygiene and selected credential patterns, capture portable evidence, and distinguish introduced regressions from existing debt. Every scan declares its coverage; an incomplete scan cannot pass a review gate.

![VEYROST-DEVKIT animated repository scanner](assets/animated-mark.svg)

<p align="center"><a href="https://veyrost.com/"><img src="https://img.shields.io/badge/Part%20of-VEYROST%20Ecosystem-8b7cf6?style=for-the-badge" alt="Part of VEYROST ecosystem"></a> <a href="https://github.com/Khayom1/Veyrost">Explore VEYROST ↗</a></p>

## What it does

- Checks README quality, licensing, ignore rules, package metadata, tests, CI, contribution/security documentation, and changelog presence.
- Scans selected text files for private-key headers, GitHub token patterns and AWS access-key patterns. This is deliberately narrower than a dedicated secret scanner.
- Bounds files, directories, entries, depth, bytes and findings. Read failures and exhausted budgets are visible coverage issues.
- Captures content-free evidence with relative locations, stable finding fingerprints and an integrity digest.
- Compares introduced, persisting, resolved and worsened occurrences, check changes and score changes. Existing debt remains visible without becoming a new regression.
- Produces terminal, JSON, Markdown, standalone HTML, animated SVG score cards and SVG badges. Incomplete visual reports clearly disclose their limits.
- Runs locally with no network calls, API keys, runtime dependencies or execution of repository code.

## Install from source

Version 0.3.0 is distributed as source through this repository. Pack it locally and install the resulting dependency-free tarball. No npm registry release or GitHub version tag is claimed. [PR #7](https://github.com/Khayom1/VEYROST-DEVKIT/pull/7) records the integration and exact validation commits.

Requires Node.js 18 or newer. Use an actively supported Node release for normal use; the compatibility floor does not imply ongoing upstream support for every older version.

    git clone https://github.com/Khayom1/VEYROST-DEVKIT.git
    cd VEYROST-DEVKIT
    npm test
    npm run check
    npm pack --offline --ignore-scripts
    npm install --global --offline --ignore-scripts --no-audit --no-fund --bin-links ./veyrost-devkit-0.3.0.tgz

To reproduce a particular validated source revision, check out its full commit SHA from the [acceptance record](docs/benchmark.md) before packing. Main may receive later changes. Installation uses local source and does not require a registry account or an API key.

The package installs both commands:

    veyrost-devkit --help
    veyrost-review --help

The `--bin-links` flag creates these command launchers for this installation, even if your npm settings normally disable them. It does not change your saved npm settings. If you prefer not to create launchers, use the direct Node commands below.

### Install without a global npm prefix

If you cannot install globally, keep the executables in a directory you own outside any project you will inspect. On a POSIX shell, run this from the source checkout after packing the tarball:

    tool_dir="$HOME/veyrost-tools"
    mkdir -p "$tool_dir"
    npm install --prefix "$tool_dir" --offline --ignore-scripts --no-audit --no-fund --bin-links --package-lock=false ./veyrost-devkit-0.3.0.tgz
    "$tool_dir/node_modules/.bin/veyrost-devkit" --help
    "$tool_dir/node_modules/.bin/veyrost-review" --help

Use those executable paths from your target project, or add that bin directory to your session's `PATH`. No system-wide installation or npm registry access is needed.

### Run from source without installing

If you already have a source checkout and Node.js, no npm install or package build is needed. Stay in the project you want to inspect, set an absolute path to the tool checkout, and run:

    tool_source="/path/to/VEYROST-DEVKIT"
    node "$tool_source/src/cli.js" --help
    node "$tool_source/src/review-cli.js" --help

In the examples below, replace `veyrost-devkit` with `node "$tool_source/src/cli.js"` and `veyrost-review` with `node "$tool_source/src/review-cli.js"`. The rest of each command stays the same. For example, `snapshot .` still captures the current project, not the tool checkout.

The package includes runtime source, user documentation, examples, public project metadata and visual assets. Development tests, workflow files, benchmark scripts and generated local artifacts are excluded from the package. Clone the repository for development and benchmarking.

## Review a change

Run from the project you want to inspect. Keep evidence in a sibling directory so the next scan does not inspect its own output.

    mkdir ../review-artifacts
    veyrost-review snapshot . --output ../review-artifacts/before.json

Make and test your changes, then capture the second scan:

    veyrost-review snapshot . --output ../review-artifacts/after.json
    veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json

Choose snapshots of the same intended project. Portable evidence deliberately omits the repository path and does not authenticate project identity or bind a Git commit; compatible policies alone do not prove two snapshots belong together.

A complete snapshot exits 0 even when it contains existing findings. A comparison exits 1 for introduced or worsened high/critical findings by default. Unchanged debt remains listed. Incomplete scans or incompatible policies return 4 even with a disabled finding threshold.

Export a standalone review:

    veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json --format html --output ../review-artifacts/review.html
    veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json --format json
    veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json --fail-on medium

Choose the report format explicitly: a filename ending in `.json` or `.html` does not select that format. Output filenames must be new, with an existing parent directory. Existing files are never overwritten; output symlinks and symlink parents are refused. Snapshot and scanner report files must be outside the scanned repository. See the [complete review guide](docs/review.md) for evidence validation, privacy and gate semantics.

## Inspect one repository

The original scanner and formats remain available:

    veyrost-devkit ./project
    veyrost-devkit ./project --format json
    veyrost-devkit ./project --format markdown --output ./project-report.md
    veyrost-devkit ./project --format html --output ./project-report.html
    veyrost-devkit ./project --format svg --output ./project-health.svg
    veyrost-devkit ./project --format badge --output ./project-badge.svg

In these examples the output is beside, not inside, the scanned project directory. The scanner gates all observed findings at the configured threshold; the review command gates changes between complete compatible snapshots.

## Discover supported languages and local review formats

    veyrost-review guide --locales
    veyrost-review guide --locale en

The locale chooser lists installed compact review and HTML support separately.
The static guide supports the 15 local review languages listed below. It explains
which saved-snapshot inspection or comparison format to select, how to
read actual exit codes and coverage, and which details to keep private.
It prints only instructions to stdout: no project or snapshot is read,
no example runs and no output file is written. English is the default;
`guide --help` and CLI errors remain English. A guide exit of 0 is not a
review result. If installed help does not list `--locales`, check each format's
help instead. On older installations without `guide`, use the
[CLI reference](docs/cli-reference.md). See the [review guide](docs/review.md)
for localized examples.

## Choose the HTML report language

Both the scanner and saved-snapshot comparison can generate an offline HTML interface in English (`en`, default), Tajik (`tg`), Russian (`ru`), Uzbek Latin (`uz`), Turkish (`tr`), Spanish (`es`), French (`fr`), German (`de`) and Portuguese (`pt`). Select a language explicitly when generating the report:

    veyrost-devkit ./project --format html --locale en --output ./project-report-en.html
    veyrost-review compare ./before.json ./after.json --format html --locale en --output ./review-en.html

The language choice translates interface headings, labels, navigation, status explanations and accessible controls. Finding titles, descriptions, recommendations, filenames and identifiers remain in their original language; generated English evidence is marked as English for assistive technologies. Scores, checks, coverage, thresholds and exit codes do not change. Reports work without a translation service or an internet connection.

### Compact comparison summary language

The local human-facing `guide`, compact `inspect` text/Markdown, `compare --format summary`
and `compare --format summary-md` support the original nine locales plus
Italian (`it`), Indonesian (`id`), Azerbaijani Latin (`az`), Simplified Chinese (`zh`), Hindi (`hi`) and Japanese (`ja`).
The HTML interface's locale list is separate; check `compare --help` or
the scanner's help for the HTML codes supported by your installed revision.
To read an English compact comparison (select the supported locale that you need):

    veyrost-review compare ./before.json ./after.json --format summary --locale en

Selecting a supported non-English locale translates the compact labels and gate explanation while scores, counts, exit status and canonical gate/reason codes remain unchanged. The compact summary omits individual evidence in every locale. English is still the default, and full terminal reports, JSON (including `summary-json`), full Markdown, SVG, badges and command help are not localized.

### Compact Markdown review

For a human-readable aggregate handoff as Markdown rather than raw
terminal text, choose the explicit compact format:

    veyrost-review compare ./before.json ./after.json --format summary-md --locale en --output ./review-en.md

It presents the existing short summary as a heading, list and before/after
coverage section in any of the 15 local review text languages. Individual findings,
paths, timestamps, fingerprints and check identifiers are not included.
This is not a redacted full report or a machine-readable schema; aggregate
scores and counts can still be private. The selected threshold, provisional
status, coverage and actual exit code are unchanged. Markdown syntax is
escaped for readable display; use `summary-json` for canonical machine
fields. Full detailed `--format markdown` (or `md`) remains unchanged and
can contain individual evidence. Use a new output filename.

### Saved snapshot summary language

Use the same 15 review text locales for the compact text inspection of one existing
snapshot, without accessing the original project:

    veyrost-review inspect ./before.json --locale en

It translates the labels and integrity caveat, not the capture values,
score, grade, counts or canonical coverage status. An incomplete snapshot
still displays its provisional score and exits 4; inspection is not a
comparison or authenticity proof. Default and explicit English output
remain identical. On versions listing the explicit formats in `inspect --help`,
choose `--format text` for the same text or `--format json` for the same compact
JSON as `--json`. Select the format only once; JSON cannot be localized and is
not the full snapshot. Older versions retain default text and `--json`.

For a Markdown handoff about one saved snapshot, choose the explicit
compact inspection format:

    veyrost-review inspect ./before.json --format markdown --locale en --output ./inspection-en.md

This is the same seven aggregate information lines, localized heading and
integrity caveat in literal Markdown. It does not include paths, raw
evidence, individual findings or a comparison gate. Time, score and counts
can still be private; it is not anonymization. A valid incomplete snapshot
still shows the provisional marker and exits 4. Check the installed
`inspect --help`; older revisions without this option use compact text
or `--json`. The option differs from detailed Markdown with `compare`.

Saving `inspect` text/Markdown, `summary` or `summary-md` with an explicit non-English
locale prints a localized file-saved acknowledgment and the actual exit
code, without revealing the local destination path. It writes the same
summary bytes to the requested file and does not turn a failing or
incomplete gate into a pass. Default/English and other formats retain their
existing confirmations. For a saved compact human report in any locale,
add the explicit `--quiet-save` option to suppress only the acknowledgment:

    veyrost-review inspect ./before.json --output ./review.txt --quiet-save
    veyrost-review compare ./before.json ./after.json --format summary-md --locale en --output ./quiet-review-en.md --quiet-save

The output file and exit code are unchanged; stdout stays empty following a
completed save, including comparison exits 1 and 4. Errors still appear on
stderr. Check the exit code and the saved file; empty stdout is not evidence
of a passing gate. The option requires `--output` with compact inspect text/Markdown,
`summary` or `summary-md`, not JSON, detailed reports, or snapshot capture.
Still review the terminal transcript and file before sharing either.

## Configuration and interpretation

Create a bounded JSON configuration in the target project or pass an explicit file. See [CLI reference](docs/cli-reference.md) for every limit, default, hard cap and exit code, and [the example configuration](examples/veyrost.config.json).

The public health score is normalized to 0–100 across nine checks worth 105 possible raw points. A changelog contributes five raw points. A score is a maintenance aid, not a security certification; incomplete scans have only provisional observed scores. See [Scoring](docs/scoring.md).

"Complete" means complete for the declared local policy. Default excluded directories, root ignore patterns, unsupported file types and symlink exclusions still limit scope. The tool does not inspect Git history, execute tests, validate live credentials or certify security.

## Verification, comparisons and maintenance

- [Review workflow and limitations](docs/review.md)
- [CLI and configuration reference](docs/cli-reference.md)
- [Security model](docs/security-model.md), [privacy](docs/privacy.md), [architecture](docs/architecture.md)
- [Peer comparison](docs/comparison.md) and [reproducible benchmark](docs/benchmark.md)
- [Contribution guide](CONTRIBUTING.md) and [changelog](CHANGELOG.md)

The [source-install workflow](.github/workflows/source-install.yml) also downloads the public archive of the exact commit, validates its extraction, and tests a real offline installation and review. This verifies the source distribution path as well as the locally packed package. Exact commits and actual CI results belong to the pull request and benchmark records. A passing scanner score is not evidence that a repository's tests ran. Verified runtime platforms for this version are Linux x64 and offline Chromium. Physical Termux/Android devices, Windows/macOS, Firefox/WebKit and screen readers have not been validated by these runs.

## Author

**Khayom Abdurahmonov** — [@Khayom1](https://github.com/Khayom1).

## License

MIT. See [LICENSE](LICENSE).
