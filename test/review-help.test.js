import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function run(args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: "utf8",
    timeout: 10000
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function help(args) {
  const result = run(args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  return result.stdout;
}

test("top-level review help without arguments or with a help option lists all review commands", () => {
  const text = help([]);
  assert.match(text, /veyrost-review snapshot \[DIRECTORY\]/);
  assert.match(text, /veyrost-review inspect SNAPSHOT\.json/);
  assert.match(text, /veyrost-review compare BEFORE\.json AFTER\.json/);
  assert.match(text, /--version.*standalone option/);
  for (const flag of ["--help", "-h"]) assert.equal(help([flag]), text);
});

test("review help can be requested as a command without snapshot inputs", () => {
  const index = help([]);
  assert.equal(help(["help"]), index);
  assert.match(index, /veyrost-review help \[snapshot\|inspect\|compare\|guide\]/);
  for (const command of ["snapshot", "inspect", "compare", "guide"]) {
    assert.equal(help(["help", command]), help([command, "--help"]));
  }
  for (const topic of [[""], ["unknown"], ["compare", "too-many"]]) {
    const result = run(["help", ...topic]);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "VEYROST REVIEW: Use veyrost-review help [snapshot|inspect|compare|guide].\n");
  }
});

test("snapshot help explains capture options and exit codes without compare flags", () => {
  const text = help(["snapshot", "--help"]);
  assert.equal(help(["snapshot", "-h"]), text);
  assert.match(text, /veyrost-review snapshot \[DIRECTORY\] --output FILE/);
  assert.match(text, /--output FILE, -o/);
  assert.match(text, /--config FILE/);
  assert.match(text, /outside the scanned directory/i);
  assert.match(text, /Snapshot evidence is always JSON/);
  assert.match(text, /^  4 .*incomplete/im);
  assert.doesNotMatch(text, /--format|--fail-on|^  1 /m);
});

test("compare help explains review options and exit codes without snapshot flags", () => {
  const text = help(["compare", "--help"]);
  assert.equal(help(["compare", "-h"]), text);
  assert.match(text, /veyrost-review compare BEFORE\.json AFTER\.json/);
  assert.match(text, /--output FILE, -o/);
  assert.match(text, /--format TYPE/);
  assert.match(text, /--fail-on LEVEL/);
  assert.match(text, /^  1 .*threshold/im);
  assert.match(text, /^  4 .*incomplete/im);
  assert.doesNotMatch(text, /--config|snapshot \[DIRECTORY\]/);
});

test("option separator still makes --help a positional path instead of a help request", () => {
  const result = run(["snapshot", "--", "--help"]);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /snapshot requires --output FILE/);
});

const wrongCommandOptions = [
  { args: ["snapshot", "--format=example-format"], option: "--format", command: "compare", value: "example-format", expected: "Snapshot output is always JSON. Use --format with compare or inspect --format markdown." },
  { args: ["snapshot", "--fail-on", "example-level"], option: "--fail-on", command: "compare", value: "example-level" },
  { args: ["compare", "--config=example-config.json"], option: "--config", command: "snapshot", value: "example-config.json" }
];

for (const { args, option, command, value, expected } of wrongCommandOptions) {
  test(`${args[0]} directs ${option} to ${command} help without showing the value`, () => {
    const result = run(args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, expected ? "VEYROST REVIEW: " + expected + "\n" :
      `VEYROST REVIEW: Unsupported option for this command: ${option} is only available with ${command}. Run veyrost-review ${command} --help.\n`);
    assert(!result.stderr.includes(value));
  });
}

test("snapshot and inspect format mistakes explain the supported local output without echoing values", () => {
  const cases = [
    {
      args: ["snapshot", "--json"],
      expected: "Snapshot output is already JSON. Omit --json and use snapshot --output FILE."
    },
    {
      args: ["inspect", "--format=html"],
      expected: "Inspect format must be text (default), json (compact summary), or markdown. --json is a shortcut for --format json. Run veyrost-review inspect --help."
    },
    {
      args: ["inspect", "--format", "example-format"],
      expected: "Inspect format must be text (default), json (compact summary), or markdown. --json is a shortcut for --format json. Run veyrost-review inspect --help."
    }
  ];
  for (const {args, expected} of cases) {
    const result = run(args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, `VEYROST REVIEW: ${expected}\n`);
    assert(!result.stderr.includes("example-format"));
  }
});

test("unknown flags direct users to known command help without echoing input", () => {
  for (const command of ["snapshot", "inspect", "compare"]) {
    const result = run([command, "--unlisted-demo-option=example-value"]);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, `VEYROST REVIEW: Unsupported option for this command. Run veyrost-review ${command} --help.\n`);
  }
});

test("the review executable exits without a stack trace when its stdout reader closes", async () => {
  const wrapper = [
    'import { pathToFileURL } from "node:url";',
    "for await (const chunk of process.stdin) { if (chunk.length) break; }",
    "await import(pathToFileURL(process.argv[1]));"
  ].join("\n");
  const child = spawn(process.execPath, ["--input-type=module", "-e", wrapper, "--", cli, "--help"], {
    stdio: ["pipe", "pipe", "pipe"],
    timeout: 5000
  });
  child.stdin.on("error", () => {});
  const completed = once(child, "close");
  child.stderr.setEncoding("utf8");
  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const pipeClosed = once(child.stdout, "close");
  child.stdout.destroy();
  await pipeClosed;
  child.stdin.end("start");
  const [status, signal] = await completed;
  assert.equal(signal, null);
  assert.equal(status, 1);
  assert.equal(stderr, "");
});

test("saved review help explains relative path bases and literal dash-first arguments", () => {
  const snapshot = help(["snapshot", "--help"]);
  const inspect = help(["inspect", "--help"]);
  const compare = help(["compare", "--help"]);
  assert.match(snapshot, /Relative --output paths start at the current working directory/);
  assert.match(snapshot, /relative to DIRECTORY, unless absolute/);
  assert.match(snapshot, /Put options before -- for a dash-prefixed directory/);
  assert.match(inspect, /Relative snapshot and output paths start at the current working directory/);
  assert.match(compare, /Relative snapshot and output paths start at the current working directory/);
  assert.match(compare, /Put options before -- for dash-prefixed snapshot filenames/);
  assert.match(compare, /before and after are used in the supplied order/i);
});
