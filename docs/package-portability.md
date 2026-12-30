# Identify local package installations

This guide supplements the [source installation](../README.md#install-from-source).
It uses only local command resolution and version information.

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
