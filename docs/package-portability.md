# Local package portability and saved-report paths

This guide describes an optional offline package test, not a repository
scan or a public npm release. It complements the [source
installation](../README.md#install-from-source), [localized quick
starts](review-languages.md) and [dated benchmark](benchmark.md).
No source archive needs to be downloaded to run this test.

## Reproduce the local package check

From a complete source checkout, with Node.js and npm already available:

```sh
node scripts/package-stored-path-smoke.mjs
```

The script creates a temporary directory under the system's actual
temporary directory, packs the dependency-free source, and installs the
local tarball with an isolated npm cache, empty temporary npm configuration,
offline mode, lifecycle scripts disabled and no audit or funding lookup.
It uses directory names and an archive filename containing Cyrillic/Tajik
characters and spaces. Both generated POSIX command launchers must resolve
inside the installed package and report its version. The fixture checks
that the packed documentation matches the checkout, including navigation
for the 12 reader and review quick-start languages. Source-only tests and
scripts are not installed runtime commands.

Only the [frozen synthetic saved
reports](../test/fixtures/review-docs/README.md) are copied into this
disposable fixture. It invokes help/version, inspection and comparison
commands, not snapshot creation or the scanner. The stored-report CLI is
invoked through the installed launcher, directly via Node in the installed
package, and from the checkout. Their report bytes and exits must match.
It verifies complete and incomplete results, canonical JSON, Tajik HTML,
saved output bytes, no overwrite, and unchanged input files. All
paths are passed as separate arguments rather than interpolated into a
shell command. The script forbids external network operations and removes
only its own temporary fixture directory afterward.

## Identify which installed command is running

If an option shown in the documentation is rejected, first check which
executable your shell selects. A global install, a project-local
installation and a source checkout can coexist; changing a checkout does
not update a previously packed installation.

On a POSIX shell, these commands only resolve the selected launchers and
print their version:

```sh
command -v veyrost-devkit
command -v veyrost-review
veyrost-devkit --version
veyrost-review --version
```

In PowerShell, `Get-Command veyrost-devkit, veyrost-review -All` lists
matching commands; inspect the command type and path before selecting a
launcher. Run each known executable's standalone `--version` to compare
its reported version. Do not assume the first file listed is the source
checkout you intended to use.

Equal version strings do not establish equal source revisions.
Confirm the intended package or use the direct
[Node source entry points](../README.md#run-from-source-without-installing)
with an absolute checkout path. From inside that known checkout,
`git rev-parse HEAD` records the source commit separately; a dirty working
tree may contain additional changes. Neither version command performs a scan.
Check the selected command's help before using revision-dependent options.

Do not delete installations or edit persistent PATH settings merely to
diagnose a mismatch. Shell resolution paths and transcripts may reveal
local directories; keep them private unless you intentionally share them.

## Distinguish package installation from public archive verification

The local package smoke test (`node scripts/package-smoke.mjs`) packs and
installs the checkout without a network download. The separate
`scripts/source-install-smoke.mjs` test downloads a public archive of the
exact Git commit before packing and installing it locally in offline mode.
It requires `DEVKIT_SOURCE_SHA` to match the checkout's HEAD; an unpublished
or dirty checkout is not proof of a matching public archive.

The source-install smoke now checks that the archive's offline npm pack
includes the same package paths as an offline dry run in the checkout.
It also compares the SHA-256 of every packaged input file with its
checkout counterpart. An omitted shipped guide fails the path-set check
even when every remaining file matches; matching files alone are not
enough. This is package-input verification, not a claim that unshipped
files or an entire archive are byte-identical. Both installed launchers
must report the expected version and provide working help.

The newer smoke scripts create their disposable fixtures under the
canonical system temporary directory, including when the configured
temporary directory is a symbolic link. Their installation explicitly
enables npm bin links for the fixture without changing the user's saved
npm configuration. Both installed launchers are exercised. This keeps
the test compatible with a symlinked temporary root without relaxing the
scanner's refusal to write reports through symbolic-link destinations.

A locally mocked archive can test extraction and the subsequent offline
installation, but does not prove the live public archive was downloaded
successfully. Record the precise test route and source commit; do not
infer native Windows, macOS or Android compatibility from a POSIX run.

## Use local saved artifacts with spaces or Cyrillic names

For an actual installation, quote each path in your chosen shell, rather
than splitting it on spaces. These names are examples; select your own
existing saved snapshots, not an original project to scan.

```sh
veyrost-review inspect "сабти пешина тоҷикӣ.json"
veyrost-review compare "сабти пешина тоҷикӣ.json" "сабти баъдӣ тоҷикӣ.json" --fail-on none --format summary-json --output "хулосаи санҷишӣ.json"
```

Use a new filename and an existing, stable local directory that supports
the tool's hard-link output operation; the destination may not be a
symbolic link. Do not use shell redirection when you rely on the tool's
no-overwrite protection. See [output format and filesystem
limits](review.md#reports-and-output-files) and [privacy
guidance](privacy.md#saved-artifacts-and-terminal-transcripts). Existing
confirmation messages and the command line itself may contain a local
destination path; review the saved file and transcript separately before
sharing. An output file can be saved on exit 1 or 4; exit 4 is still
incomplete or incompatible evidence, including with `--fail-on none`.

## What was actually verified

Recorded on 2026-12-24 in the local Linux x64 environment. Exact source
baseline: [dd940d9d5f8b8a71da602e69a36e18067c0d20ea](https://github.com/Khayom1/VEYROST-DEVKIT/commit/dd940d9d5f8b8a71da602e69a36e18067c0d20ea),
with this documentation and the portable-path test applied. This is
branch-specific evidence, not a statement that a later integration or
public release has passed.

| Environment | Observed result |
|---|---|
| Linux x64, Node.js 24.24.0, npm 11.21.3 | Actual offline tarball installation in Unicode/space path, both generated POSIX launchers, inspection and comparison of frozen saved artifacts, output/no-overwrite checks |
| Other Node.js versions (project compatibility floor 18+) | Not verified by this particular run |
| macOS | No native run performed |
| Windows and generated `.cmd` launchers | No native run performed; this optional POSIX script does not certify Windows |
| Android / Termux | No physical handset run performed |

The observed fixture includes four version/help launcher checks, thirty
stored-artifact CLI executions with byte/exit parity across the source and
the two installed entry routes, ten saved outputs and ten refused overwrites, and four
canonical JSON checks. The actual file paths are synthetic test data. The
installation does not require real project source, account, network
connection or credentials. The 12 translated documentation sections are
distinct from the actual display languages of an installed revision; this
baseline checks Tajik HTML, not newly advertised terminal or HTML
locales from other branches. No browser rendering, runtime performance,
new repository collection, live targets or device certification is part of
this test.
