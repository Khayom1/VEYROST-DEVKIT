# Reproducible review acceptance and benchmark

## Execution status

**NOT YET EXECUTED for the integrated review implementation.** The scripts and workflow are reviewable source. Replace this section with the exact commit, CI run, measured results and limitations after actual execution; do not treat a workflow definition as a passing test.

The benchmark does not publish a package, deploy a service, validate credentials, or upload project source. It generates disposable synthetic repositories, installs local tarballs with npm's offline mode, and deletes temporary corpora afterwards. Results remain in GitHub Actions logs and may be committed as a small synthetic result JSON. The workflow does not upload artifacts or enable cache storage.

## Acceptance workflow

[review-acceptance.yml](../.github/workflows/review-acceptance.yml) checks out the actual PR head SHA. It runs on standard public Ubuntu runners with read-only repository permissions and no persisted checkout credentials.

- Node 18 verifies the declared compatibility floor; Node 26 verifies the current LTS. The existing Node 18/20/22 regression workflow is preserved. Node 18/20 are upstream EOL and are not recommended for deployment.
- The current-LTS job also runs the complete unit/filesystem suite.
- package-smoke.mjs creates a real npm tarball, installs it into an empty consumer directory using --offline and --ignore-scripts, and invokes both installed executables.
- CLI checks cover clean/debt/new/resolved review, material credential changes, duplicate occurrences, line moves, .env variants, seven resource budgets, binary/invalid UTF8, incompatible policies, redaction, malformed/re-signed hostile evidence, safe output, and legacy report disclosure.
- On Node 26, the root-owned report-browser-smoke.mjs opens real complete, incomplete, comparison and hostile-text HTML in offline Chromium at 360px and 1280px; it checks visible results, structure, escaping, overflow and absence of remote requests.
- Playwright 1.66.0 is a temporary development-only dependency outside the package, pinned to the version checked in the official release and Apache-2.0 LICENSE; it is not a runtime dependency or uploaded artifact.
- The benchmark starts only when installed-command and browser acceptance pass.

These are synthetic Linux tests. They do not verify physical Termux/Android, Windows/macOS, live repositories changing concurrently, hostile kernel/filesystem implementations, or every possible rule false positive/negative.

## Benchmark method

The legacy baseline is main commit **f5cce2f7fa4c33895468d40d553764702203bede**, package 0.2.0. The new version is the exact checked-out integration commit and is recorded at runtime. Both are npm-packed and locally installed; timing invokes their installed veyrost-devkit binaries rather than imports into an already running process.

The external peer is **Gitleaks 8.30.1 Linux x64**, downloaded from its official GitHub release and verified before extraction/execution:

- Asset: https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz
- SHA256: 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
- Official release API: https://api.github.com/repos/gitleaks/gitleaks/releases/tags/v8.30.1

The cap's decimal-byte interpretation is verified in [Gitleaks directory.go at 8.30.1](https://github.com/gitleaks/gitleaks/blob/v8.30.1/cmd/directory.go). The new DEVKIT benchmark uses that same explicit per-file cap; its normal default remains 1 MiB.

The bundled Gitleaks rules/allowlists are used, with directory mode, full redaction, a 1,000,000-byte target-size cap, no archive traversal or recursive decoding, a 30-second timeout and exit 1 for findings. No custom matched rule set makes the tools artificially equivalent. DEVKIT uses its three credential patterns plus health rules. The old implementation does not understand the new byte/directory/finding limits. Gitleaks has no equivalent configured file-count or aggregate-byte budget in this run.

| Generated case | Main workload | Purpose |
| --- | --- | --- |
| small-clean | 12 source files of 256 bytes plus healthy project metadata | Small-project CLI startup and report cost |
| many-small-files | 2,500 source files of 96 bytes plus metadata | Enumeration and per-file overhead |
| mixed-source | 1,000 files of 4,096 bytes; generated GitHub/AWS/private-key shapes, bare and suffixed environment files | Moderate text workload and observed policy differences |
| file-count-budget | 700 source files, a tail token, maxFiles 100 for DEVKIT | Resource-policy probe; legacy clipping vs explicit incompleteness |
| oversized-text | Text larger than 2,000,000 bytes with a token at its end; 1,000,000-byte per-file limit in new DEVKIT and Gitleaks | Resource-policy probe; exceeding a limit is not proof of no findings |

Every tool receives the same directory bytes for a case. The manifest records exact file count, byte count and SHA256 of sorted relative-path/content-digest entries. The scanner must leave the corpus manifest unchanged.

Each tool runs three times per case. Order rotates on each repetition; there are no discarded warmups, no forced filesystem-cache flush and no performance pass/fail threshold. The observations retain minimum, maximum and median wall time plus all samples. Timings include complete CLI process startup, reading, analysis and JSON reporting; installation/download/generation costs are excluded.

Linux GNU time records maximum resident set size in KiB, user time and system time per scanner process. This is peak RSS, not cumulative allocation or memory used by npm setup. Node/runtime, kernel, CPU, available system memory and runner image are recorded. Shared CI hosts and only three repetitions make small timing differences especially uncertain.

Counts and relative finding locations are logged without raw credentials or source excerpts. Only seeded pattern observations are checked, not universal recall or precision. No real credential is generated, verified or contacted. The scanner commands are local and npm installation is explicitly offline; runner network access is not forcibly sandbox-disabled.

## Reproduce

Use Linux with Node.js, npm, Git, curl, tar and GNU time. From the intended checkout:

    node scripts/package-smoke.mjs

Prepare a separate legacy directory using git archive at the pinned baseline; download and verify the pinned Gitleaks archive using the commands in the workflow. Then run:

    node scripts/benchmark-review.mjs \
      --baseline-root /absolute/path/to/legacy-tree \
      --baseline-commit f5cce2f7fa4c33895468d40d553764702203bede \
      --gitleaks /absolute/path/to/verified/gitleaks \
      --output /absolute/path/to/new-result.json

The optional output destination must not already exist. The script also emits machine-readable BENCHMARK_SAMPLE and BENCHMARK_RESULT lines to stdout. Package installation uses local tarballs and disables lifecycle scripts, auditing and funding requests; peer download is separate setup. Temporary files are removed even if an assertion fails.

## Reading the results

A schema1 legacy report has **no completeness evidence**; absence of coverage is recorded as unknown, not assumed true. A new report's complete flag applies only to its declared supported types and rule policy. Gitleaks size-skipping behavior is recorded without inventing a DEVKIT-style completeness flag.

The same five generated shapes are not equal work: the peer's detector breadth is much larger, file-policy choices differ, and DEVKIT also evaluates health rules. Timing and RSS observations therefore describe these particular commands and corpora. They do not establish general superiority, equivalent detection quality, or security of a scanned repository. See [comparison.md](comparison.md) for the wider documented feature comparison.

Browser tooling primary sources, checked 2026-12-15: [Playwright 1.66.0 release](https://github.com/microsoft/playwright/releases/tag/v1.66.0), [Apache-2.0 license](https://github.com/microsoft/playwright/blob/v1.66.0/LICENSE). The browser version actually executed is printed in the acceptance log.
