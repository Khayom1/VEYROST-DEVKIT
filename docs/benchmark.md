# Reproducible review acceptance and benchmark

## Execution status

**PASS on exact implementation commit [4950fb323721f9db25b235e663ba61aa62c1812e](https://github.com/Khayom1/VEYROST-DEVKIT/commit/4950fb323721f9db25b235e663ba61aa62c1812e).** Actual [Review acceptance run 49584599373](https://github.com/Khayom1/VEYROST-DEVKIT/actions/runs/49584599373) completed successfully on 2026-12-15. The independent [Node 18/20/22 CI run 49584599376](https://github.com/Khayom1/VEYROST-DEVKIT/actions/runs/49584599376) also passed.

- Installed package scenarios: **39/39 on Node 18.20.8 and 39/39 on Node 26.13.1**, through real tarball installation and both executable symlinks.
- Current-LTS unit/filesystem suite: **98/98 passed, zero skipped**. Repeated execution of the same suite by the legacy CI is not counted as additional unique tests.
- Browser: **8 HTML page/viewport scenarios and 4 SVG completeness/motion scenarios**, Chromium **160.0.8195.19**, Playwright **1.66.0**. HTML ran at 360px and 1280px; SVG tested reduced motion and normal motion. No remote report requests or browser errors were observed.
- Package: version **0.3.0**, **55 files**, **182,046 unpacked bytes**. Development scripts, tests, workflows and local evidence were excluded; the installed help, capture, comparison and legacy report commands worked.
- Benchmark: **45 actual CLI executions**, five corpora × three tools × three repetitions; official Gitleaks archive checksum passed before execution. Recorded at **2026-12-15T16:06:51.668Z**.

[Machine-readable results](benchmark-2026-12-15.json) retain every timing/RSS sample and the exact policy, manifest, environment and package integrity metadata. Repeated per-sample observation objects are normalized into one summary per case/tool. Raw job logs: [Node 26 and browser](https://github.com/Khayom1/VEYROST-DEVKIT/actions/runs/49584599373/job/152684982173), [Node 18](https://github.com/Khayom1/VEYROST-DEVKIT/actions/runs/49584599373/job/152684983000), [benchmark](https://github.com/Khayom1/VEYROST-DEVKIT/actions/runs/49584599373/job/152685543220).

One acceptance-test correction was necessary. [The first run](https://github.com/Khayom1/VEYROST-DEVKIT/actions/runs/49583338321) passed the installed workflows and HTML checks, then rejected a browser-computed SVG circumference with an unjustified fixed mathematical tolerance. SVG2 defines a user-agent-computed length, which can differ from exact 2πr. The corrected test retains exact authored radius 112, computed radius, 224px bounding dimensions, mathematical score/dash values and final CSS reveal checks, and compares the measured path length with an independently created circle in the same browser. Both measured **703.0150146484375**; authored circumference is **703.7167544041137**. Product SVG source was unchanged by that test correction. [SVG2 geometry interface](https://www.w3.org/TR/SVG2/types.html#InterfaceSVGGeometryElement) and [distance-along-path guidance](https://www.w3.org/TR/SVG2/paths.html#DistanceAlongAPath) explain the distinction.

## Measured observations

The new scanner takes more time and, in these cases, more peak RSS than the legacy scanner. Its canonical-path/file-identity checks, strict decoding, explicit coverage accounting and changed scope have measurable cost. It is not presented as a speed or memory improvement. All three complete-corpus new-DEVKIT median invocations in this run were below 335ms; this observation is not a universal latency guarantee.

| Corpus | Tool | Median wall ms | Min–max wall ms | Median peak RSS MiB |
| --- | --- | ---: | ---: | ---: |
| small-clean | DEVKIT 0.2.0 | 39.515 | 36.590–39.847 | 57.32 |
| small-clean | DEVKIT 0.3.0 | 50.673 | 49.994–51.576 | 62.27 |
| small-clean | Gitleaks 8.30.1 | 332.253 | 328.619–337.762 | 62.74 |
| many-small-files | DEVKIT 0.2.0 | 147.167 | 142.121–149.225 | 63.25 |
| many-small-files | DEVKIT 0.3.0 | 334.246 | 330.610–336.501 | 73.23 |
| many-small-files | Gitleaks 8.30.1 | 389.074 | 383.005–481.324 | 85.49 |
| mixed-source | DEVKIT 0.2.0 | 106.230 | 101.554–107.590 | 81.88 |
| mixed-source | DEVKIT 0.3.0 | 190.608 | 188.361–190.943 | 85.06 |
| mixed-source | Gitleaks 8.30.1 | 365.199 | 363.935–370.053 | 77.92 |
| file-count-budget | DEVKIT 0.2.0 | 47.424 | 42.468–47.847 | 58.45 |
| file-count-budget | DEVKIT 0.3.0 | 62.886 | 62.799–63.077 | 64.30 |
| file-count-budget | Gitleaks 8.30.1 | 350.266 | 346.110–352.613 | 74.86 |
| oversized-text | DEVKIT 0.2.0 | 40.330 | 39.831–46.024 | 60.05 |
| oversized-text | DEVKIT 0.3.0 | 46.652 | 44.253–48.855 | 61.49 |
| oversized-text | Gitleaks 8.30.1 | 333.907 | 333.716–336.710 | 63.55 |

These are whole installed CLI timings, including startup and JSON generation. Gitleaks runs a much broader default rule set; faster times here do not establish equivalent detection quality. Only three samples per cell were collected on a shared host.

| Corpus | Tool | Observed credential-pattern findings | Exit code | Completeness evidence |
| --- | --- | ---: | ---: | --- |
| mixed-source | DEVKIT 0.2.0 | 4 | 0 | No DEVKIT coverage schema |
| mixed-source | DEVKIT 0.3.0 | 5 | 0 | Complete for declared policy |
| mixed-source | Gitleaks 8.30.1 | 5 | 1 | No DEVKIT coverage schema |
| file-count-budget | DEVKIT 0.2.0 | 0 | 0 | No DEVKIT coverage schema |
| file-count-budget | DEVKIT 0.3.0 | 0 | 4 | Incomplete: MAX_FILES |
| file-count-budget | Gitleaks 8.30.1 | 1 | 1 | No DEVKIT coverage schema |
| oversized-text | DEVKIT 0.2.0 | 1 | 0 | No DEVKIT coverage schema |
| oversized-text | DEVKIT 0.3.0 | 0 | 4 | Incomplete: MAX_FILE_BYTES |
| oversized-text | Gitleaks 8.30.1 | 0 | 0 | No DEVKIT coverage schema |

On the mixed corpus, old DEVKIT observed four generated shapes; new DEVKIT and Gitleaks each observed five, including .env.production. This verifies the specific fixture, not representative recall or precision. The configured DEVKIT finding threshold is none for timing, so an observed credential can coexist with exit 0 on a complete scan. Exit 4 remains mandatory for new DEVKIT's exhausted scan budgets.

The file-count case demonstrates legacy clipping without completeness evidence, new DEVKIT's explicit MAX_FILES refusal, and the peer's different policy that continues to the tail token. The oversized-file case shows the old scanner reading the large file, new DEVKIT refusing a complete result, and Gitleaks skipping the file under its configured size limit. A peer exit 0 is not interpreted as a DEVKIT completeness assertion.

### Corpus identity and environment

| Corpus | Files on disk | Bytes on disk | Manifest SHA256 |
| --- | ---: | ---: | --- |
| small-clean | 22 | 5084 | ae8efc9bae670eb463dfd598e997c504bc9374a080857570ec6c0a74bb587c89 |
| many-small-files | 2510 | 242012 | 7d8b7398a3d95e66b2c3acb67c88e868d0d926ccfd797d7792b076b73485c6d3 |
| mixed-source | 1015 | 4098386 | 71f33107b3539821788ceaefb1fa843caf6eb42b83d545e406baadfc62e9e2a5 |
| file-count-budget | 711 | 91652 | aff168fa534e37ba21a275361cd085c94f94774d37c97e113cbd7cc396a24d97 |
| oversized-text | 12 | 2002181 | ccabfa645162c3a4c4114de37866827c369bb8dc412e8cf18234c3c6a73dd32f |

The benchmark names small-clean and many-small-files mean no seeded credential matches. To keep bare/suffixed environment files in scope, the generated .gitignore omits the .env exclusion; this deliberately produces a low-severity health finding. The private .benchmark-config.json is explicitly ignored by DEVKIT's content rules. File counts above describe all on-disk bytes, not a claim that every tool's default policy inspects identical selected bytes.

Machine: Linux x64, kernel **7.0.0-1018-aws**, **4 logical CPUs**, **Intel(R) Xeon(R) 6975P-C**, **16,464,277,504 bytes total memory**; runner image **ubuntu24 / 20261129.29.1**. Runtime: **Node 26.13.1**, **npm 11.20.0**. The installed GNU time binary reported its version as **UNKNOWN**; that value is retained rather than replaced with an assumed package version. Scanner versions and the verified peer asset digest are exact.

The benchmark does not publish a package, deploy a service, validate credentials, or upload project source. It generates disposable synthetic repositories, installs local tarballs with npm's offline mode, and deletes temporary corpora afterwards. Results remain in GitHub Actions logs and may be committed as a small synthetic result JSON. The workflow does not upload artifacts or enable cache storage.

## Acceptance workflow

[review-acceptance.yml](../.github/workflows/review-acceptance.yml) checks out the actual PR head SHA. It runs on standard public Ubuntu runners with read-only repository permissions and no persisted checkout credentials.

- Node 18 verifies the declared compatibility floor; Node 26 verifies the current LTS. The existing Node 18/20/22 regression workflow is preserved. Node 18/20 are upstream EOL and are not recommended for deployment.
- The current-LTS job also runs the complete unit/filesystem suite.
- package-smoke.mjs creates a real npm tarball, installs it into an empty consumer directory using --offline and --ignore-scripts, and invokes both installed executables. It resolves the temporary parent directory first so a symlinked system temporary-directory path does not spuriously trigger the CLI's refusal of symbolic-link output parents.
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
