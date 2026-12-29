# VEYROST-DEVKIT

**Offline repository health and change review.** Inspect project hygiene and selected credential patterns, capture portable evidence, and distinguish introduced regressions from existing debt. Every scan declares its coverage; an incomplete scan cannot pass a review gate.

![VEYROST-DEVKIT animated repository scanner](assets/animated-mark.svg)

<p align="center"><a href="https://veyrost.com/"><img src="https://img.shields.io/badge/Part%20of-VEYROST%20Ecosystem-8b7cf6?style=for-the-badge" alt="Part of VEYROST ecosystem"></a> <a href="https://github.com/Khayom1/Veyrost">Explore VEYROST ↗</a></p>

**Documentation in 15 languages:** [English](docs/start-here.md#en) · [Tajik](docs/start-here.md#tg) · [Russian](docs/start-here.md#ru) · [Uzbek (Latin)](docs/start-here.md#uz) · [Turkish](docs/start-here.md#tr) · [Spanish](docs/start-here.md#es) · [French](docs/start-here.md#fr) · [German](docs/start-here.md#de) · [Portuguese](docs/start-here.md#pt) · [Italian](docs/start-here.md#it) · [Indonesian](docs/start-here.md#id) · [Azerbaijani (Latin)](docs/start-here.md#az) · [Simplified Chinese](docs/start-here.md#zh) · [Hindi](docs/start-here.md#hi) · [Japanese](docs/start-here.md#ja)

The README and CLI help are in English. Linked guides explain local installation and saved-artifact review in the selected language; available report locales depend on the installed revision.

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

If a command uses an older installation, [identify the selected executable](docs/package-portability.md#identify-which-installed-command-is-running) before changing your PATH or repacking.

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

Choose the report format explicitly: a filename ending in `.json` or `.html` does not select that format. Output filenames must be new, with an existing parent directory. Existing files are never overwritten; output symlinks and symlink parents are refused. Snapshot and scanner report files must be outside the scanned repository. See the [complete review guide](docs/review.md) for evidence validation, privacy and gate semantics. For an inaccessible destination or full storage, follow the [output safety and recovery guide](docs/cli-reference.md#artifact-bounds-and-output-safety).

## Inspect one repository

The original scanner and formats remain available:

    veyrost-devkit ./project
    veyrost-devkit ./project --format json
    veyrost-devkit ./project --format markdown --output ./project-report.md
    veyrost-devkit ./project --format html --output ./project-report.html
    veyrost-devkit ./project --format svg --output ./project-health.svg
    veyrost-devkit ./project --format badge --output ./project-badge.svg

In these examples the output is beside, not inside, the scanned project directory. The scanner gates all observed findings at the configured threshold; the review command gates changes between complete compatible snapshots.

For a whole-project visual scorecard, use the scanner's SVG or badge format. For a small before/after handoff, use the review command's compact comparison formats instead. The [artifact selection guide](docs/report-selection.md#choose-between-a-scanner-and-a-saved-review) explains which metadata travels with each report and why it cannot replace the original evidence.

For shell scripts, recent source revisions support an explicit quiet save. First check that `veyrost-devkit --help` lists `--quiet-save`, then use:

    veyrost-devkit ./project --json --output ./project-report.json --quiet-save

This writes the same full report without printing its destination to stdout. Diagnostics and exit codes remain active, including exit 4 for incomplete evidence. This option does not redact the saved report; it still contains the repository path. If installed help does not list the option, omit it and retain the normal save acknowledgment.

### Choose the gate that matches your goal

| Goal | Command | What a passing exit means |
|---|---|---|
| Check the whole observed project | `veyrost-devkit ./project` | Complete scan; no finding meets the configured threshold (high by default). |
| Require a stricter baseline | `veyrost-devkit ./project --strict` | Complete scan; score at least 80 and no low-or-higher finding. |
| Review a specific change | `veyrost-review compare before.json after.json --fail-on low` | Complete compatible snapshots; no introduced or worsened finding at low or higher. |

A change can pass comparison while the project still fails the strict scanner. For example, repairing a README can resolve a documentation finding without paying down unrelated existing debt. The [local regression test](test/review-vs-strict-scan.test.js) exercises that exact distinction on a synthetic project. Incomplete evidence returns exit 4 rather than success. See [exit codes](docs/cli-reference.md#exit-codes) before automating either gate.

## Choose the HTML report language

The scanner and saved-snapshot comparison provide an offline HTML interface. The original nine interface locales are English (`en`, default), Tajik (`tg`), Russian (`ru`), Uzbek Latin (`uz`), Turkish (`tr`), Spanish (`es`), French (`fr`), German (`de`) and Portuguese (`pt`).

Newer source revisions may also list Italian (`it`), Indonesian (`id`), Azerbaijani Latin (`az`), Simplified Chinese (`zh`), Hindi (`hi`) and Japanese (`ja`). Translated installation guides do not establish installed interface support. Check the actual help for the command you will use:

    veyrost-devkit --help
    veyrost-review compare --help

Choose a code listed for HTML reports in that help. These examples use base interface locales:

    veyrost-devkit ./project --format html --locale tg --output ./project-report-tg.html
    veyrost-review compare ./before.json ./after.json --format html --locale ru --output ./review-ru.html

The language choice translates interface headings, labels, navigation, status explanations and accessible controls. Finding titles, descriptions, recommendations, filenames and identifiers remain in their original language; generated English evidence is marked as English for assistive technologies. Scores, checks, coverage, thresholds and exit codes do not change. This is not a translation of the entire CLI, JSON, Markdown, terminal, SVG, badge or snapshots. Reports work without a translation service or an internet connection.

## Configuration and interpretation

Create a bounded JSON configuration in the target project or pass an explicit file. See [CLI reference](docs/cli-reference.md) for every limit, default, hard cap and exit code, and [the example configuration](examples/veyrost.config.json).

The public health score is normalized to 0–100 across nine checks worth 105 possible raw points. A changelog contributes five raw points. A score is a maintenance aid, not a security certification; incomplete scans or reports without verifiable coverage metadata have only provisional observed scores. See [Scoring](docs/scoring.md).

"Complete" means complete for the declared local policy. Default excluded directories, root ignore patterns, unsupported file types and symlink exclusions still limit scope. The tool does not inspect Git history, execute tests, validate live credentials or certify security.

## Verification, comparisons and maintenance

- [Review workflow and limitations](docs/review.md)
- [Choose the right review artifact](docs/report-selection.md) (single-snapshot vs comparison formats, installed-help fallbacks, coverage and 15-language guidance)
- [CLI and configuration reference](docs/cli-reference.md)
- [Security model](docs/security-model.md), [privacy](docs/privacy.md), [architecture](docs/architecture.md)
- [Peer comparison](docs/comparison.md) and [reproducible benchmark](docs/benchmark.md)
- [Local package and Unicode-path verification](docs/package-portability.md) (actual offline install, saved artifacts, platform limits)
- [Retain the saved-review exit status](docs/exit-status-handoff.md) (local POSIX and PowerShell handoff)
- [Contribution guide](CONTRIBUTING.md) and [changelog](CHANGELOG.md)

The [source-install workflow](.github/workflows/source-install.yml) also downloads the public archive of the exact commit, validates its extraction, and tests a real offline installation and review. This verifies the source distribution path as well as the locally packed package. Exact commits and actual CI results belong to the pull request and benchmark records. A passing scanner score is not evidence that a repository's tests ran. Verified runtime platforms for this version are Linux x64 and offline Chromium. Physical Termux/Android devices, Windows/macOS, Firefox/WebKit and screen readers have not been validated by these runs.

## Author

**Khayom Abdurahmonov** — [@Khayom1](https://github.com/Khayom1).

## License

MIT. See [LICENSE](LICENSE).
