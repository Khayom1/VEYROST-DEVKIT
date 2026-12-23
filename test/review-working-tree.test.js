import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const gitAvailable = spawnSync("git", ["--version"], { encoding: "utf8", timeout: 5000 }).status === 0;

test("review snapshots follow the Git working tree, not the index or HEAD", { skip: !gitAvailable }, (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-working-tree-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const target = path.join(root, "garden");
  fs.mkdirSync(target);
  const gitConfig = path.join(root, "empty-git-config");
  fs.writeFileSync(gitConfig, "");
  const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  gitEnv.GIT_CONFIG_NOSYSTEM = "1";
  gitEnv.GIT_CONFIG_GLOBAL = gitConfig;

  function execute(command, args, expected = 0, env = process.env) {
    const result = spawnSync(command, args, { cwd: target, env, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result.stdout;
  }
  const git = (...args) => execute("git", args, 0, gitEnv).trimEnd();
  const run = (expected, ...args) => execute(process.execPath, [cli, ...args], expected);

  const readme = path.join(target, "README.md");
  const complete = [
    "# Garden notes",
    "Use this shared notebook to track seedlings, seasonal changes, rainfall, and watering throughout the year.",
    "## Installation",
    "Copy the example notebook to a local folder.",
    "## Usage",
    "Write the date and update the notes when something changes.",
    "## License",
    "Use these sample notes for local practice.",
    "",
  ].join("\n");
  const short = "# Garden notes\n## Installation\n## Usage\n## License\n";
  git("init", "-q", "--template=");
  fs.writeFileSync(readme, complete);
  git("add", "README.md");
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Ordinary garden notes");
  const head = git("rev-parse", "HEAD");

  const baseline = path.join(root, "baseline.json");
  const stagedOnly = path.join(root, "staged-only.json");
  const onDisk = path.join(root, "on-disk.json");
  run(0, "snapshot", ".", "--output", baseline);
  fs.writeFileSync(readme, short);
  git("add", "README.md");
  fs.writeFileSync(readme, complete);
  assert.match(git("status", "--porcelain"), /^MM README\.md$/);
  run(0, "snapshot", ".", "--output", stagedOnly);
  const options = ["--format", "json", "--fail-on", "low"];
  const unchanged = JSON.parse(run(0, "compare", baseline, stagedOnly, ...options));
  assert.equal(unchanged.comparable, true);
  assert.deepEqual(unchanged.introduced, []);

  fs.writeFileSync(readme, short);
  assert.equal(git("rev-parse", "HEAD"), head);
  run(0, "snapshot", ".", "--output", onDisk);
  const changed = JSON.parse(run(1, "compare", baseline, onDisk, ...options));
  assert.equal(changed.comparable, true);
  assert.deepEqual(changed.introduced.map(({ ruleId, location }) => [ruleId, location.file]), [["DOC002", "README.md"]]);
});
