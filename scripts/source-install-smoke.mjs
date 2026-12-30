#!/usr/bin/env node
// Verify the public commit archive, rather than packaging the workflow checkout.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createPackageTemporaryDirectory } from "./package-temp-root.mjs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { healthyProject, manifest } from "./fixtures/review-corpus.mjs";

const repository = "Khayom1/VEYROST-DEVKIT";
const checkout = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expectedVersion = JSON.parse(fs.readFileSync(path.join(checkout, "package.json"), "utf8")).version;
const temporary = createPackageTemporaryDirectory(undefined, "veyrost-source-install-");
const source = path.join(temporary, "source");
const pack = path.join(temporary, "pack");
const consumer = path.join(temporary, "consumer");
const evidence = path.join(temporary, "evidence");
const maxDownloadBytes = 8 * 1024 * 1024;
const maxExpandedBytes = 32 * 1024 * 1024;
const npm = "npm";

function run(command, args, cwd = temporary) {
  const result = spawnSync(command, args, {
    cwd, encoding: "utf8", timeout: 45000, maxBuffer: 4 * 1024 * 1024,
    env: {
      ...process.env, NO_COLOR: "1", npm_config_ignore_scripts: "true",
      npm_config_offline: "true", npm_config_update_notifier: "false",
      npm_config_audit: "false", npm_config_fund: "false",
      npm_config_cache: path.join(temporary, "npm-cache")
    }
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, "command must finish normally");
  assert.equal(result.status, 0, path.basename(command) + " failed: " + result.stderr.slice(0, 1500));
  return result.stdout;
}
function sha256(bytes) { return createHash("sha256").update(bytes).digest("hex"); }

async function download(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Source download timed out.")), 45000);
  try {
    const response = await fetch(url, { redirect: "error", signal: controller.signal });
    assert.equal(response.status, 200, "immutable public source archive must be available");
    if (response.headers.has("content-length")) {
      const length = Number(response.headers.get("content-length"));
      assert.ok(Number.isSafeInteger(length) && length > 0 && length <= maxDownloadBytes, "archive content length exceeds its bound");
    }
    assert.ok(response.body, "archive response must have a body");
    const storage = Buffer.alloc(maxDownloadBytes);
    let used = 0;
    for await (const chunk of response.body) {
      assert.ok(used + chunk.byteLength <= maxDownloadBytes, "archive stream exceeds its byte bound");
      storage.set(chunk, used);
      used += chunk.byteLength;
    }
    assert.ok(used > 0, "archive must not be empty");
    return storage.subarray(0, used);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

// stdlib tar parsing is used only after bounded decompression. Never extractall:
// accept regular files/directories only, validate paths before writing, and never
// recreate archive ownership, links, devices, sparse files or special mode bits.
const extract = String.raw`
import json, os, pathlib, sys, tarfile
archive, destination, prefix = sys.argv[1:]
root = pathlib.Path(destination)
seen, members = set(), []
files = entries = total = 0
with tarfile.open(archive, mode="r:") as source:
    for member in source:
        entries += 1
        if entries > 2000:
            raise ValueError("source archive entry bound exceeded")
        name = member.name.rstrip("/")
        if not name or len(name) > 4096 or "\\" in name or ":" in name:
            raise ValueError("unsafe source archive path")
        if any(ord(char) < 32 or 127 <= ord(char) <= 159 for char in name):
            raise ValueError("control character in source archive path")
        name.encode("utf-8", "strict")
        parts = name.split("/")
        if parts[0] != prefix or any(part in ("", ".", "..") for part in parts) or len(parts) > 33:
            raise ValueError("source archive path is outside its expected root")
        if name in seen:
            raise ValueError("duplicate source archive entry")
        seen.add(name)
        if member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE, tarfile.DIRTYPE) or getattr(member, "sparse", None) is not None:
            raise ValueError("unsupported source archive entry type")
        target = root.joinpath(*parts[1:])
        target.relative_to(root)
        if not member.isdir():
            if len(parts) == 1 or member.size < 0 or member.size > 4 * 1024 * 1024:
                raise ValueError("source archive file bound exceeded")
            total += member.size
            files += 1
            if total > 24 * 1024 * 1024:
                raise ValueError("source archive extracted byte bound exceeded")
        members.append((member, target))
    # Validate every member before creating any extracted path.
    for member, target in members:
        if member.isdir():
            target.mkdir(mode=0o700, parents=True, exist_ok=True)
            continue
        target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with source.extractfile(member) as incoming, open(target, "xb") as outgoing:
            remaining = member.size
            while remaining:
                chunk = incoming.read(min(65536, remaining))
                if not chunk:
                    raise ValueError("truncated source archive member")
                outgoing.write(chunk)
                remaining -= len(chunk)
        os.chmod(target, 0o755 if member.mode & 0o111 else 0o644)
print(json.dumps({"entries": entries, "files": files, "bytes": total}))
`;

try {
  for (const directory of [source, pack, consumer, evidence]) fs.mkdirSync(directory);
  const commit = run("git", ["rev-parse", "HEAD"], checkout).trim();
  const expectedCommit = process.env.DEVKIT_SOURCE_SHA;
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.match(expectedCommit || "", /^[a-f0-9]{40}$/, "DEVKIT_SOURCE_SHA must identify the intended public commit");
  assert.equal(commit, expectedCommit, "checkout must be the actual PR head or main push SHA, never a merge-ref substitute");
  const url = "https://codeload.github.com/" + repository + "/tar.gz/" + commit;
  const compressed = await download(url);
  const expanded = gunzipSync(compressed, { maxOutputLength: maxExpandedBytes });
  const archive = path.join(temporary, "source.tar");
  fs.writeFileSync(archive, expanded, { flag: "wx", mode: 0o600 });
  const extraction = JSON.parse(run("python3", ["-I", "-c", extract, archive, source, "VEYROST-DEVKIT-" + commit]));
  assert.ok(extraction.files > 0);
  const pkg = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
  assert.equal(pkg.name, "veyrost-devkit");
  assert.equal(pkg.version, expectedVersion);
  for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
    assert.equal(Object.keys(pkg[field] || {}).length, 0, "source distribution must remain dependency-free");
  }

  const packed = JSON.parse(run(npm, ["pack", "--json", "--offline", "--ignore-scripts", "--pack-destination", pack], source));
  assert.equal(packed.length, 1);
  assert.equal(packed[0].name, pkg.name);
  assert.equal(packed[0].version, expectedVersion);
  assert.equal(packed[0].filename, "veyrost-devkit-" + expectedVersion + ".tgz");
  assert.ok(packed[0].files.length > 0 && packed[0].files.length <= 2000);
  // Checking only the files that survived in the public archive could silently
  // accept an incomplete package (for example, an omitted shipped guide).
  const checkoutPack = JSON.parse(run(npm, ["pack", "--json", "--dry-run", "--offline", "--ignore-scripts"], checkout));
  assert.equal(checkoutPack.length, 1);
  assert.ok(checkoutPack[0].files.length > 0 && checkoutPack[0].files.length <= 2000);
  const packagePaths = (result) => result.files.map(file => file.path).sort();
  const archivePaths = packagePaths(packed[0]);
  const checkoutPaths = packagePaths(checkoutPack[0]);
  assert.ok(archivePaths.length === checkoutPaths.length && archivePaths.every((item, index) => item === checkoutPaths[index]),
    "public archive and checked-out commit must include the same package paths");
  for (const file of packed[0].files) {
    assert.ok(typeof file.path === "string" && !file.path.startsWith("/") && !/[\\:\x00-\x1f]/.test(file.path));
    assert.ok(file.path.split("/").every(part => part && part !== "." && part !== ".."));
    const publicFile = path.join(source, file.path);
    const checkedFile = path.join(checkout, file.path);
    const publicStat = fs.lstatSync(publicFile);
    const checkedStat = fs.lstatSync(checkedFile);
    assert.ok(publicStat.isFile() && checkedStat.isFile());
    assert.ok(publicStat.size <= 4 * 1024 * 1024 && checkedStat.size <= 4 * 1024 * 1024);
    assert.equal(sha256(fs.readFileSync(publicFile)), sha256(fs.readFileSync(checkedFile)),
      "public archive package input must match the checked-out commit: " + file.path);
  }

  fs.writeFileSync(path.join(consumer, "package.json"), JSON.stringify({ name: "public-source-consumer", private: true }));
  // Exercise npm-generated launchers even if the local npm config disables bin links.
  run(npm, ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--bin-links", "--package-lock=false",
    "--prefix", consumer, path.join(pack, packed[0].filename)]);
  const installedRoot = path.join(consumer, "node_modules", pkg.name);
  const installed = JSON.parse(fs.readFileSync(path.join(installedRoot, "package.json"), "utf8"));
  assert.equal(installed.name, pkg.name);
  assert.equal(installed.version, expectedVersion);
  // Successful CLI commands alone do not prove that packaged guides and assets
  // actually arrived in the consumer installation.
  for (const file of packed[0].files) {
    const installedFile = path.join(installedRoot, file.path);
    assert.ok(fs.existsSync(installedFile), "installed package is missing: " + file.path);
    const stat = fs.lstatSync(installedFile);
    assert.ok(stat.isFile() && stat.size <= 4 * 1024 * 1024);
    assert.equal(sha256(fs.readFileSync(installedFile)), sha256(fs.readFileSync(path.join(source, file.path))),
      "installed package content must match the public source: " + file.path);
  }
  const bin = path.join(consumer, "node_modules", ".bin");
  const legacy = path.join(bin, "veyrost-devkit");
  const review = path.join(bin, "veyrost-review");
  // Package metadata alone cannot prove that either installed entry point
  // reports the version of the intended public commit.
  for (const binary of [legacy, review]) {
    assert.equal(run(binary, ["--version"]), expectedVersion + "\n",
      path.basename(binary) + " must report the installed package version");
  }
  assert.match(run(legacy, ["--help"]), /VEYROST/i);
  const help = run(review, ["--help"]);
  assert.match(help, /snapshot/);
  assert.match(help, /compare/);

  const project = healthyProject(path.join(temporary, "project"));
  const initial = manifest(project);
  const before = path.join(evidence, "before.json");
  const after = path.join(evidence, "after.json");
  for (const target of [before, after]) {
    run(review, ["snapshot", project, "--output", target]);
    const snapshot = JSON.parse(fs.readFileSync(target, "utf8"));
    assert.equal(snapshot.kind, "veyrost-review-snapshot");
    assert.equal(snapshot.report.version, expectedVersion);
    assert.equal(snapshot.report.coverage.complete, true);
    assert.equal(snapshot.report.summary.score, 100);
    assert.equal(snapshot.report.findings.length, 0);
  }
  const compared = JSON.parse(run(review, ["compare", before, after, "--format", "json"]));
  assert.equal(compared.comparable, true);
  assert.equal(compared.status, "pass");
  for (const count of Object.values(compared.counts)) assert.equal(count, 0);
  assert.equal(manifest(project).sha256, initial.sha256);
  assert.equal(fs.existsSync(path.join(project, "EXECUTED.flag")), false);

  console.log("SOURCE_INSTALL_RESULT " + JSON.stringify({
    status: "passed", repository, sourceCommit: commit, sourceArchive: url,
    archiveSha256: sha256(compressed), archiveBytes: compressed.length,
    expandedArchiveBytes: expanded.length, extraction,
    package: { name: pkg.name, version: installed.version, files: packed[0].files.length, integrity: packed[0].integrity },
    node: process.version, npm: run(npm, ["--version"]).trim(), platform: process.platform,
    distribution: "public commit source archive; local offline pack/install",
    lifecycleScripts: "disabled", packagePathSetMatched: true, installedPackageFilesMatched: packed[0].files.length, installedVersionCommands: 2, installedHelpCommands: 2,
    cleanSnapshots: 2, cleanComparisons: 1, sourceUnchanged: true
  }));
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
