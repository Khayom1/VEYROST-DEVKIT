# Keep the result of a saved-artifact review

A file has been saved. Does that mean the change passed review? **No.**
Keep the comparison's actual exit status together with the saved aggregate
report. This walkthrough works with existing local snapshots only. It does
not capture, scan, upload, deploy or trigger CI.

[Choose an artifact](report-selection.md) · [Local source installation](../README.md#install-from-source) · [15-language quick start](review-languages.md)

## Retain the exit code first

| Exit | Meaning for `compare` | Local reviewer action |
|---:|---|---|
| 0 | Complete, compatible evidence with no regression meeting the selected threshold | Review the recorded scope and remaining debt. This is not a universal quality certification. |
| 1 | At least one introduced or worsened finding meets the chosen threshold | Keep the report for review; the comparison did not pass. |
| 4 | Incomplete or incompatible evidence, including when the threshold is disabled | Keep the provisional report if saved. Review the coverage/compatibility details instead of accepting it. |
| 2 | Invalid arguments, input or output | Read the error; a new report may not exist. |
| 3 | Unexpected internal error | No successful gate result is available. |

An `inspect` exit of 0 validates one snapshot with complete recorded
coverage, not a comparison. Use the original snapshots to repeat an actual
comparison if needed. Choose a **new output name** in an existing local
directory. The tool refuses to replace a file; shell redirection does not
provide that protection. Do not infer a new result from an old file already
at the output path.

### POSIX terminal (tested on Linux)

In the directory with your two **already saved** files, run the following
as one block. The example uses `medium` only as a selected comparison
threshold; choose your intended threshold deliberately.

```sh
review_exit=0
veyrost-review compare before.json after.json --fail-on medium --format summary --output review-posix.txt || review_exit=$?
printf 'Review exit: %s\n' "$review_exit"
```

The `||` captures a nonzero result immediately, including in an
error-sensitive POSIX shell. Read the printed number and the saved report,
not the exit of `printf`. This block does not exit your interactive shell.
In a dedicated local shell script, use `exit "$review_exit"` as the final
line if you want the calling process to receive that exact status. Do not
turn 1 or 4 into 0. Avoid piping compare through another command; a pipeline
may instead report its last command's exit code.

### PowerShell terminal (syntax example, not native-tested)

On Windows, if your npm-installed native command is available as
`veyrost-review.cmd`, use the following at a normal interactive PowerShell
prompt. On PowerShell on other platforms, use the actual installed executable
name if available. Check the installed help first. Windows, native PowerShell
and generated Windows launchers were **not** available for the verification
below; these commands are an example of the shell convention, not proof of
a working Windows installation.

```powershell
veyrost-review.cmd compare before.json after.json --fail-on medium --format summary --output review-powershell.txt
$reviewExit = $LASTEXITCODE
Write-Host "Review exit: $reviewExit"
```

Read `$LASTEXITCODE` directly after the native command, before another
native invocation changes it. This example assumes the shell's normal
interactive handling of nonzero native exit codes. If your PowerShell
profile treats native nonzero exits as terminating errors, use a shell
configuration that lets you inspect the result or handle that error
explicitly; do not reinterpret it as success. A dedicated PowerShell script
may finish with `exit $reviewExit`; do not run that line in an interactive
session unless you intend to leave it.

### Optional acknowledgment-free save

Some newer source revisions provide `--quiet-save`; check your actually
installed command:

```sh
veyrost-review compare --help
```

Only if that help explicitly lists `--quiet-save`, add it to the existing
compact human save (`summary` or `summary-md` with `--output`, or compact
inspect text with `--output`). If installed `inspect --help` also lists
`markdown` as an accepted `--format` value, the optional quiet save applies to that compact
single-snapshot document too; see [the format decision](report-selection.md#optional-human-markdown-formats).
In the POSIX example, choose a new filename
and add the option as follows:

```sh
review_exit=0
veyrost-review compare before.json after.json --fail-on medium --format summary --output review-quiet.txt --quiet-save || review_exit=$?
printf 'Review exit: %s\n' "$review_exit"
```

It omits only the tool's save acknowledgment, including in English.
The saved report bytes and exit status remain the same; normal errors still
go to stderr. Exit 1 and 4 can produce a report without a confirmation.
An empty stdout is not a passing result. The original command line, other
diagnostics and even aggregate report data may still reveal private details.
See [privacy guidance](privacy.md#saved-artifacts-and-terminal-transcripts).
On older installed revisions that do not list the flag, omit it and use
the ordinary save example. This page does not assert the option is part of
a published package or main branch; use the actual installed help.

## Distinguish a delivery failure from the gate result

If a terminal consumer closes the output pipe, an otherwise successful
review returns 1; a previously determined nonzero outcome is retained.
That 1 does not by itself prove that findings met the threshold.
Newer source revisions also handle output storage errors such as a full
disk, an exhausted quota, a read-only destination or an I/O error:
an otherwise successful review returns 2, and an already determined
nonzero status remains unchanged. A bounded diagnostic is written to
stderr when available. For an unexpected terminal stream error, newer
revisions report `Terminal output could not be delivered` (exit 3 if the
command otherwise succeeded), again retaining any already determined
nonzero status. This is a delivery error, not on its own a finding or
a failed evidence comparison. Older versions may handle these failures
differently.

A stale terminal-output handle (`ESTALE`) is also a delivery failure.
Revisions with the specific message `Terminal output storage reported a
stale file handle.` return 2 for an otherwise successful command; older
revisions may report a generic stream error instead. This diagnosis is
not a verdict on the snapshots or the destination's available capacity.
Restore normal access to the intended destination, or choose a fresh
allowed output filename. Do not append to the possibly partial redirected
file or retry blindly: the failing stream might already contain some data.

If a report is redirected to a closed or unwritable output descriptor,
the destination is the problem, not the saved evidence. Newer revisions
give these specific diagnostics:

| System error | Diagnostic | Safe recovery |
|---|---|---|
| `EBADF` | `Terminal output destination is not an open writable descriptor.` | Reopen a working terminal or choose a fresh allowed output file. |
| `EACCES` / `EPERM` | `Terminal output destination access was denied.` | Choose a destination you already have permission to write. Do not weaken permissions. |

Both scanner and review commands return 2 for an otherwise successful
command on these newer revisions. An already determined nonzero result
is retained. Older versions may instead report a generic stream
diagnostic or native error; do not infer a gate result from that error
alone. This guidance concerns an error emitted by the tool's output
stream, not a shell redirection failure that prevents the command from
starting. No output is retried automatically.

In all these cases the terminal output may be incomplete. In particular,
exit 4 still means the evidence was incomplete or incompatible; a failure
to deliver its output does not turn it into a pass. If an artifact was
published before its terminal acknowledgment failed, verify the artifact
separately; do not assume it was lost or that the saved file is new.
Retain the original exit code and error, keep both input snapshots,
and choose a fresh allowed output filename when repeating the same review.
Do not change the finding threshold or suppress a nonzero code to obtain a
successful-looking result.

## Immediate status in your language

The common commands above stay in their original syntax. Choose your
language for the explanation; a translated guide is not a guarantee of
native-platform support.

| Language | Keep the status and file |
|---|---|
| [English](review-languages.md#en) | Save the native exit immediately (POSIX `review_exit`, PowerShell `$reviewExit` from `$LASTEXITCODE`). No confirmation or a saved file is not a pass; retain 1 and 4. Use `--quiet-save` only if the actual help lists it; errors remain visible. |
| [Тоҷикӣ](review-languages.md#tg) | Рамзи анҷомро фавран нигоҳ доред (POSIX — `review_exit`, PowerShell — `$reviewExit` аз `$LASTEXITCODE`). Файли сабтшуда ё хомӯшӣ нишонаи гузашт нест; рамзҳои 1 ва 4-ро нигоҳ доред. `--quiet-save`-ро танҳо агар дастури насбшуда нишон диҳад, истифода баред; хатоҳо намоён мемонанд. |
| [Русский](review-languages.md#ru) | Сохраните код сразу (POSIX: `review_exit`, PowerShell: `$reviewExit` из `$LASTEXITCODE`). Наличие файла или отсутствие сообщения не означает успех; сохраняйте 1 и 4. `--quiet-save` используйте только при наличии в справке установленной версии; ошибки остаются видимыми. |
| [O‘zbekcha](review-languages.md#uz) | Chiqish kodini darhol saqlang (POSIX: `review_exit`, PowerShell: `$LASTEXITCODE` dan `$reviewExit`). Fayl borligi yoki xabar yo‘qligi muvaffaqiyat emas; 1 va 4 kodlarini saqlang. `--quiet-save` ni faqat o‘rnatilgan yordamda ko‘rsatilsa ishlating; xatolar ko‘rinadi. |
| [Türkçe](review-languages.md#tr) | Çıkış kodunu hemen saklayın (POSIX: `review_exit`, PowerShell: `$LASTEXITCODE` değerinden `$reviewExit`). Dosyanın yazılması veya mesaj olmaması geçiş anlamına gelmez; 1 ve 4 kodlarını koruyun. `--quiet-save` yalnızca kurulu yardımda varsa kullanılabilir; hatalar görünür kalır. |
| [Español](review-languages.md#es) | Guarda el código inmediatamente (POSIX: `review_exit`, PowerShell: `$reviewExit` desde `$LASTEXITCODE`). Tener un archivo o no ver un mensaje no significa aprobar; conserva 1 y 4. Usa `--quiet-save` solo si aparece en la ayuda instalada; los errores siguen visibles. |
| [Français](review-languages.md#fr) | Conservez le code immédiatement (POSIX : `review_exit`, PowerShell : `$reviewExit` issu de `$LASTEXITCODE`). Un fichier enregistré ou l'absence de message ne valent pas validation ; gardez 1 et 4. N'utilisez `--quiet-save` que si l'aide installée le propose ; les erreurs restent visibles. |
| [Deutsch](review-languages.md#de) | Speichere den Exitcode sofort (POSIX: `review_exit`, PowerShell: `$reviewExit` aus `$LASTEXITCODE`). Datei oder fehlende Bestätigung bedeuten keinen Erfolg; bewahre 1 und 4. Nutze `--quiet-save` nur, wenn die installierte Hilfe es aufführt; Fehler bleiben sichtbar. |
| [Português](review-languages.md#pt) | Guarde o código imediatamente (POSIX: `review_exit`, PowerShell: `$reviewExit` a partir de `$LASTEXITCODE`). Um arquivo salvo ou a falta de mensagem não significa aprovação; mantenha 1 e 4. Use `--quiet-save` apenas se estiver na ajuda instalada; os erros continuam visíveis. |
| [Italiano](review-languages.md#it) | Conserva subito il codice (POSIX: `review_exit`, PowerShell: `$reviewExit` da `$LASTEXITCODE`). Il file salvato o l'assenza di conferma non equivalgono all'approvazione; mantieni 1 e 4. Usa `--quiet-save` solo se compare nell'aiuto installato; gli errori restano visibili. |
| [Bahasa Indonesia](review-languages.md#id) | Simpan kode keluar langsung (POSIX: `review_exit`, PowerShell: `$reviewExit` dari `$LASTEXITCODE`). Berkas tersimpan atau tidak ada pesan bukan berarti lulus; pertahankan kode 1 dan 4. Gunakan `--quiet-save` hanya jika tercantum pada bantuan yang terpasang; kesalahan tetap terlihat. |
| [Azərbaycanca](review-languages.md#az) | Çıxış kodunu dərhal saxlayın (POSIX: `review_exit`, PowerShell: `$LASTEXITCODE` dəyərindən `$reviewExit`). Saxlanmış fayl və ya bildirişin olmaması uğur demək deyil; 1 və 4 kodlarını qoruyun. `--quiet-save` yalnız quraşdırılmış köməkdə göstərildikdə istifadə olunsun; xətalar görünür qalır. |
| [简体中文](review-languages.md#zh) | 立即保留退出码（POSIX：`review_exit`；PowerShell：从 `$LASTEXITCODE` 保存到 `$reviewExit`）。文件已保存或没有确认消息不代表通过；保留 1 和 4。仅在实际帮助列出时使用 `--quiet-save`，错误仍会显示。 |
| [हिन्दी](review-languages.md#hi) | निकास कोड तुरंत सहेजें (POSIX: `review_exit`; PowerShell: `$LASTEXITCODE` से `$reviewExit`)। फ़ाइल सहेजना या सूचना न मिलना उत्तीर्ण होने का संकेत नहीं; 1 और 4 को बनाए रखें। `--quiet-save` केवल इंस्टॉल की गई सहायता में हो तो इस्तेमाल करें; त्रुटियाँ दिखती रहेंगी। |
| [日本語](review-languages.md#ja) | 終了コードを直ちに保存します（POSIX: `review_exit`、PowerShell: `$LASTEXITCODE` から `$reviewExit`）。ファイルが保存されたことや確認表示がないことは合格を意味しません。1 と 4 を保持してください。`--quiet-save` は実際のヘルプにある場合のみ使い、エラー表示は残ります。 |

## Repeat the local evidence check

The source checkout includes frozen ordinary synthetic stored artifacts
([fixture description](../test/fixtures/review-docs/README.md)). The check
runs only fixed argument lists and known POSIX shell blocks, never commands
extracted dynamically from documentation. It exercises actual comparison
exits 0, 1 and 4, checks the retained status and exact saved report bytes,
refuses an overwrite with exit 2 and confirms unchanged inputs. A known
missing artifact also reports exit 2 without a file. The optional quiet
form is exercised only if the tested package advertises it; otherwise
the unsupported form must fail without a write.

```sh
node --test test/review-exit-handoff-docs.test.js
node scripts/package-stored-path-smoke.mjs
```

The second command also tests actual installed POSIX launchers after a
local offline tarball installation; it doesn't capture a snapshot or scan
a project. On the Linux x64 test environment, these examples use actual
Bash and Node.js, not a PowerShell emulator. See [the platform verification
limits](package-portability.md). They do not certify native Windows,
PowerShell, macOS, Termux, devices, projects or real data. Do not publish
these source-only fixtures, a real private report, or a terminal transcript
as evidence of deployment or passing universal quality.
