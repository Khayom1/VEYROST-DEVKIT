import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createPackageTemporaryDirectory } from "../scripts/package-temp-root.mjs";

test("the package smoke creates its fixture under the canonical temporary parent", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-temp-parent-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const actual = path.join(root, "real");
  const alias = path.join(root, "alias");
  fs.mkdirSync(actual);
  try {
    fs.symlinkSync(actual, alias, process.platform === "win32" ? "junction" : "dir");
  } catch (error) {
    if (["EPERM", "EACCES", "ENOSYS", "ENOTSUP"].includes(error.code)) {
      t.skip("filesystem does not permit a directory link");
      return;
    }
    throw error;
  }
  for (const [prefix, pattern] of [
    [undefined, /^veyrost-package-smoke-/],
    ["veyrost-source-install-", /^veyrost-source-install-/],
  ]) {
    const temporary = createPackageTemporaryDirectory(alias, prefix);
    assert.equal(path.dirname(temporary), fs.realpathSync(actual));
    assert.equal(temporary, fs.realpathSync(temporary));
    assert.match(path.basename(temporary), pattern);
  }
});
