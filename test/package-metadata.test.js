import test from "node:test";
import assert from "node:assert/strict";
import { checkPackage } from "../src/rules/package.js";
import { checkTests } from "../src/rules/tests.js";

const valid = { name: "@example/project", description: "A project", scripts: { test: "node --test" }, engines: { node: ">=18" } };
const scan = (packageJson) => ({ packageJson, files: ["test/example.test.js"] });
const ids = (check) => check.findings.map(({ruleId}) => ruleId);

test("valid nonempty package strings keep the existing full scores", () => {
  const input = scan(valid);
  assert.equal(checkPackage(input).points, 10);
  assert.equal(checkTests(input).points, 15);
});

test("truthy malformed metadata cannot receive full package or test points", () => {
  const input = scan({ name: {}, description: ["text"], scripts: { test: true }, engines: { node: 22 } });
  assert.deepEqual(ids(checkPackage(input)), ["PKG002", "PKG003", "PKG004", "PKG005"]);
  assert.equal(checkPackage(input).points, 2);
  assert.deepEqual(ids(checkTests(input)), ["TEST002"]);
  assert.equal(checkTests(input).points, 8);
});

test("whitespace-only strings are missing usable metadata and commands", () => {
  const input = scan({ name: " \t", description: "\n", scripts: { test: "  " }, engines: { node: "\r\n" } });
  assert.deepEqual(ids(checkPackage(input)), ["PKG002", "PKG003", "PKG004", "PKG005"]);
  assert.deepEqual(ids(checkTests(input)), ["TEST002"]);
});

test("test command checks agree for malformed, missing and valid values", () => {
  for (const value of [null, false, 0, 1, {}, [], ["node --test"], "", "  "]) {
    const input = scan({ ...valid, scripts: { test: value } });
    assert.ok(ids(checkPackage(input)).includes("PKG004"));
    assert.ok(ids(checkTests(input)).includes("TEST002"));
  }
  for (const scripts of [undefined, null, "node --test", [], {}]) {
    const input = scan({ ...valid, scripts });
    assert.ok(ids(checkPackage(input)).includes("PKG004"));
    assert.ok(ids(checkTests(input)).includes("TEST002"));
  }
  assert.equal(checkPackage(scan({ ...valid, scripts: { test: " npm run unit " } })).passed, true);
});

test("missing package and non-Node test files retain existing behavior", () => {
  assert.deepEqual(ids(checkPackage(scan(null))), ["PKG001"]);
  assert.equal(checkTests(scan(null)).passed, true);
  assert.deepEqual(ids(checkTests({ packageJson: valid, files: [] })), ["TEST001"]);
});

test("metadata findings do not include untrusted field contents", () => {
  const marker = "synthetic-private-marker";
  const input = scan({ ...valid, scripts: { test: { command: marker } }, engines: { node: [marker] } });
  assert.equal(JSON.stringify([checkPackage(input), checkTests(input)]).includes(marker), false);
});
