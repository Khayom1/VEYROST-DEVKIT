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
