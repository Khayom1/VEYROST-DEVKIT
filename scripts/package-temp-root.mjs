import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Some operating systems and development environments use symlinked temporary
// directories. Run both package fixtures under its real parent so the CLI's
// intentional refusal of symbolic-link output paths stays fully exercised.
export function createPackageTemporaryDirectory(base = os.tmpdir(), prefix = "veyrost-package-smoke-") {
  return fs.mkdtempSync(path.join(fs.realpathSync(base), prefix));
}
