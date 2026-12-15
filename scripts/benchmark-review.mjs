import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { healthyProject, githubToken, awsKey, privateKeyHeader, writeFixtureFile, manifest } from "./fixtures/review-corpus.mjs";

// No network requests occur here. Download/checksum verification is a separate setup step.
const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const options = {};
for (let index = 2; index < process.argv.length; index += 2) {
  const key = process.argv[index];
  assert(["--baseline-root", "--baseline-commit", "--gitleaks", "--output"].includes(key), "unsupported option");
  assert(process.argv[index + 1] && !process.argv[index + 1].startsWith("--"), "option value required");
  options[key.slice(2)] = process.argv[index + 1];
}
assert(options["baseline-root"] && options.gitleaks, "--baseline-root and --gitleaks are required");
assert.match(options["baseline-commit"] || "", /^[a-f0-9]{40}$/, "exact baseline commit is required");
assert.equal(process.platform, "linux", "RSS collection uses Linux GNU time");
assert(fs.existsSync("/usr/bin/time"), "GNU /usr/bin/time is required");
const baselineRoot = path.resolve(options["baseline-root"]);
const gitleaks = path.resolve(options.gitleaks);
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-benchmark-"));
const repetitions = 3;
const reportRows = [];
const npm = "npm";
const maxFileBytes = 1_000_000; // Gitleaks --max-target-megabytes uses decimal MB.

function invoke(command, args, cwd = temporary) {
  const result = spawnSync(command, args, {
    cwd, encoding: "utf8", timeout: 60000, maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1", npm_config_update_notifier: "false" }
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, "subprocess was interrupted");
  return result;
}
function installLocal(root, name) {
  const packDirectory = path.join(temporary, "pack-" + name);
  const consumer = path.join(temporary, "consumer-" + name);
  fs.mkdirSync(packDirectory);
  fs.mkdirSync(consumer);
  const pack = invoke(npm, ["pack", "--json", "--offline", "--ignore-scripts", "--pack-destination", packDirectory], root);
  assert.equal(pack.status, 0, "npm pack failed: " + pack.stderr.slice(0, 500));
  const packed = JSON.parse(pack.stdout)[0];
  fs.writeFileSync(path.join(consumer, "package.json"), JSON.stringify({ name: "benchmark-" + name, private: true }));
  const install = invoke(npm, ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false", "--prefix", consumer, path.join(packDirectory, packed.filename)]);
  assert.equal(install.status, 0, "offline package install failed: " + install.stderr.slice(0, 500));
  const packageJson = JSON.parse(fs.readFileSync(path.join(consumer, "node_modules", "veyrost-devkit", "package.json"), "utf8"));
  return { bin: path.join(consumer, "node_modules", ".bin", "veyrost-devkit"), version: packageJson.version, packageIntegrity: packed.integrity };
}
function generatedText(index, bytes) {
  const line = "// deterministic synthetic source record " + String(index).padStart(6, "0") + "; no project code is executed.\n";
  return line.repeat(Math.ceil(bytes / line.length)).slice(0, bytes - 1) + "\n";
}
function makeCase(id, fileCount, bytesPerFile, { secrets = false, fileLimit = 5000, oversized = false } = {}) {
  const root = healthyProject(path.join(temporary, "corpus", id), { ignoreEnv: false });
  for (let index = 0; index < fileCount; index++) {
    writeFixtureFile(root, "src/file-" + String(index).padStart(5, "0") + ".js", generatedText(index, bytesPerFile));
  }
  const seededLocations = [];
  if (secrets) {
    const values = [
      ["credentials/github.js", 'const token = "' + githubToken(id + "-github") + '";\n', "github-token"],
      ["credentials/aws.txt", "aws_access_key_id=" + awsKey(id) + "\n", "aws-key"],
      ["credentials/key.txt", privateKeyHeader() + "\n" + Buffer.alloc(96, 37).toString("base64") + "\n-----END PRIVATE KEY-----\n", "private-key"],
      [".env", "TOKEN=" + githubToken(id + "-bare-env") + "\n", "github-token"],
      [".env.production", "TOKEN=" + githubToken(id + "-suffixed-env") + "\n", "github-token"]
    ];
    for (const [file, content, rule] of values) {
      writeFixtureFile(root, file, content);
      seededLocations.push({ path: file, pattern: rule });
    }
  }
  if (fileLimit < fileCount) {
    writeFixtureFile(root, "z-last.txt", githubToken(id + "-tail") + "\n");
    seededLocations.push({ path: "z-last.txt", pattern: "github-token" });
  }
  if (oversized) {
    writeFixtureFile(root, "large.txt", generatedText(9999, 2 * maxFileBytes) + githubToken(id + "-large") + "\n");
    seededLocations.push({ path: "large.txt", pattern: "github-token" });
  }
  const config = {
    maxFiles: fileLimit, maxFileBytes, maxTotalBytes: 16 * 1024 * 1024,
    maxDirectories: 5000, maxEntries: 50000, maxDepth: 32,
    maxFindings: 1000, maxIssues: 200,
    ignorePatterns: [".benchmark-config.json"], failOn: "none"
  };
  writeFixtureFile(root, ".benchmark-config.json", JSON.stringify(config) + "\n");
  const contents = manifest(root);
  return {
    id, root, manifest: { files: contents.files, bytes: contents.bytes, sha256: contents.sha256 },
    config, seededLocations, expectedNewComplete: !oversized && fileLimit >= fileCount,
    purpose: oversized || fileLimit < fileCount ? "resource-policy probe; unequal supported budgets are explicit" : "CLI timing on identical synthetic files; detection policies differ"
  };
}
function ruleCounts(findings, key) {
  const counts = {};
  for (const finding of findings) counts[finding[key]] = (counts[finding[key]] || 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort());
}
function safeEnvironment() {
  const result = { ...process.env, NO_COLOR: "1" };
  for (const key of ["GITLEAKS_CONFIG", "GITLEAKS_CONFIG_TOML", "GITLEAKS_LICENSE"]) delete result[key];
  return result;
}
function measure(tool, corpus, iteration, installed) {
  const timeFile = path.join(temporary, "time-" + corpus.id + "-" + tool + "-" + iteration + ".txt");
  const peerReport = path.join(temporary, "peer-" + corpus.id + "-" + iteration + ".json");
  const command = tool === "gitleaks" ? gitleaks : installed[tool].bin;
  const args = tool === "gitleaks"
    ? ["dir", corpus.root, "--no-banner", "--no-color", "--redact=100", "--log-level", "error",
       "--exit-code", "1", "--report-format", "json", "--report-path", peerReport,
       "--max-target-megabytes", "1", "--max-archive-depth", "0", "--max-decode-depth", "0", "--timeout", "30"]
    : [corpus.root, "--format", "json", "--config", ".benchmark-config.json"];
  const start = process.hrtime.bigint();
  const result = spawnSync("/usr/bin/time", ["-f", "%e %M %U %S", "-o", timeFile, "--", command, ...args], {
    cwd: temporary, encoding: "utf8", timeout: 60000, maxBuffer: 16 * 1024 * 1024, env: safeEnvironment()
  });
  const wallMs = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ifError(result.error);
  assert.equal(result.signal, null, "timed process was interrupted");
  const metrics = fs.readFileSync(timeFile, "utf8").trim().split("\n").at(-1).split(/\s+/).map(Number);
  assert.equal(metrics.length, 4);
  assert(metrics.every(Number.isFinite), "invalid GNU time output");
  let observed;
  if (tool === "gitleaks") {
    assert([0, 1].includes(result.status), "Gitleaks failed: " + result.stderr.slice(0, 500));
    const findings = JSON.parse(fs.readFileSync(peerReport, "utf8"));
    assert(Array.isArray(findings));
    observed = {
      totalFindings: findings.length, secretFindings: findings.length,
      rules: ruleCounts(findings, "RuleID"),
      locations: findings.map((item) => path.isAbsolute(item.File) ? path.relative(corpus.root, item.File).split(path.sep).join("/") : item.File).sort(),
      coverage: null,
      coverageNote: "No DEVKIT coverage schema; configured size skips are not an equivalent completeness assertion"
    };
    if (corpus.id === "mixed-source") {
      assert(findings.some((item) => item.RuleID === "github-pat"), "peer must actually detect the seeded GitHub pattern");
      assert(findings.some((item) => item.RuleID === "aws-access-token"), "peer must actually detect the seeded AWS pattern");
      assert(findings.some((item) => item.RuleID === "private-key"), "peer must actually detect the seeded private key pattern");
    }
  } else {
    assert([0, 4].includes(result.status), "DEVKIT failed: " + result.stderr.slice(0, 500));
    const report = JSON.parse(result.stdout);
    const secrets = report.findings.filter((item) => /^SECRET/.test(item.ruleId));
    observed = {
      schemaVersion: report.schemaVersion, totalFindings: report.findings.length,
      secretFindings: secrets.length, rules: ruleCounts(secrets, "ruleId"),
      locations: secrets.map((item) => item.location?.file).sort(),
      coverage: report.coverage || null,
      coverageNote: report.coverage ? "Complete applies only to the declared rule and scope policy" : "Legacy schema1 provides no completeness evidence"
    };
    if (tool === "new-devkit") {
      assert.equal(report.schemaVersion, 2);
      assert.equal(report.coverage.complete, corpus.expectedNewComplete, corpus.id + " completeness");
      assert.equal(result.status, corpus.expectedNewComplete ? 0 : 4);
    }
  }
  const row = {
    case: corpus.id, tool, iteration, exitCode: result.status,
    wallMs: Number(wallMs.toFixed(3)), elapsedSeconds: metrics[0],
    maxRssKiB: metrics[1], userSeconds: metrics[2], systemSeconds: metrics[3], observed
  };
  console.log("BENCHMARK_SAMPLE " + JSON.stringify(row));
  return row;
}
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

try {
  const installed = { "old-devkit": installLocal(baselineRoot, "old"), "new-devkit": installLocal(sourceRoot, "new") };
  const peerVersionResult = invoke(gitleaks, ["version"]);
  assert.equal(peerVersionResult.status, 0);
  const peerVersion = peerVersionResult.stdout.trim();
  assert.match(peerVersion, /8\.30\.1/);
  const headResult = invoke("git", ["-C", sourceRoot, "rev-parse", "HEAD"]);
  assert.equal(headResult.status, 0);
  const cases = [
    makeCase("small-clean", 12, 256),
    makeCase("many-small-files", 2500, 96),
    makeCase("mixed-source", 1000, 4096, { secrets: true }),
    makeCase("file-count-budget", 700, 128, { fileLimit: 100 }),
    makeCase("oversized-text", 1, 128, { oversized: true })
  ];
  const tools = ["old-devkit", "new-devkit", "gitleaks"];
  for (const corpus of cases) {
    for (let iteration = 0; iteration < repetitions; iteration++) {
      const order = tools.slice(iteration).concat(tools.slice(0, iteration));
      for (const tool of order) reportRows.push(measure(tool, corpus, iteration + 1, installed));
    }
    assert.equal(manifest(corpus.root).sha256, corpus.manifest.sha256, "scanner mutated corpus");
  }
  const summaries = cases.flatMap((corpus) => tools.map((tool) => {
    const rows = reportRows.filter((row) => row.case === corpus.id && row.tool === tool);
    const observations = rows.map((row) => JSON.stringify(row.observed));
    assert.equal(new Set(observations).size, 1, "non-deterministic observations");
    return {
      case: corpus.id, tool, repetitions,
      medianWallMs: Number(median(rows.map((row) => row.wallMs)).toFixed(3)),
      minWallMs: Math.min(...rows.map((row) => row.wallMs)),
      maxWallMs: Math.max(...rows.map((row) => row.wallMs)),
      medianMaxRssKiB: median(rows.map((row) => row.maxRssKiB)),
      minMaxRssKiB: Math.min(...rows.map((row) => row.maxRssKiB)),
      maxMaxRssKiB: Math.max(...rows.map((row) => row.maxRssKiB)),
      exitCodes: [...new Set(rows.map((row) => row.exitCode))], observed: rows[0].observed
    };
  }));
  const result = {
    schemaVersion: 1, recordedAt: new Date().toISOString(),
    baselineCommit: options["baseline-commit"], currentCommit: headResult.stdout.trim(),
    peer: { name: "Gitleaks", version: peerVersion, assetSha256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb" },
    devkit: {
      before: { version: installed["old-devkit"].version, packageIntegrity: installed["old-devkit"].packageIntegrity },
      after: { version: installed["new-devkit"].version, packageIntegrity: installed["new-devkit"].packageIntegrity }
    },
    environment: {
      node: process.version, platform: process.platform, release: os.release(), architecture: process.arch,
      cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, totalMemoryBytes: os.totalmem(),
      npm: invoke(npm, ["--version"]).stdout.trim(),
      gnuTime: invoke("/usr/bin/time", ["--version"]).stdout.split("\n")[0],
      runnerImage: process.env.ImageOS || null, runnerImageVersion: process.env.ImageVersion || null,
      githubRunId: process.env.GITHUB_RUN_ID || null
    },
    method: {
      repetitions, toolOrder: "rotated each repetition", warmupRuns: 0,
      timing: "whole installed CLI invocation including startup, analysis, and JSON output; no setup/install time",
      memory: "GNU time maximum resident set size in KiB for each scanner invocation; not total allocation",
      cache: "OS filesystem cache is not flushed; first and later observations retained; no benchmark performance gate",
      privacy: "generated synthetic corpora only; no credential validation; no raw findings or source logged",
      scope: "same immutable files for all tools; different detector sets and supported resource budgets; not quality equivalence",
      network: "package installation uses npm --offline; scanners are local commands with no network validation configured; runner networking is not sandbox-disabled"
    },
    policies: {
      oldDevkit: "exact baseline; three credential regexes and health checks; maxFiles honored, new byte/directory/finding settings ignored by legacy code",
      newDevkit: "three credential regexes plus repository health; explicit config below; .env.* included; limits and read failures fail with exit4",
      gitleaks: "v8.30.1 default bundled rules/allowlists, dir mode; max-target-megabytes1; redaction100%; archive/decode depth0; timeout30s; exit1 on findings; no file-count/total-byte budget equivalent"
    },
    corpora: cases.map(({ root, ...description }) => description),
    summaries, samples: reportRows
  };
  if (options.output) {
    const destination = path.resolve(options.output);
    const descriptor = fs.openSync(destination, "wx", 0o600);
    try { fs.writeFileSync(descriptor, JSON.stringify(result, null, 2) + "\n"); }
    finally { fs.closeSync(descriptor); }
  }
  console.log("BENCHMARK_RESULT " + JSON.stringify(result));
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
