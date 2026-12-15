import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

// These values are generated only for local synthetic verification, never issued credentials.
export function githubToken(seed = "fixture") {
  return "ghp" + "_" + createHash("sha256").update("veyrost-synthetic:" + seed).digest("hex").slice(0, 36);
}
export function awsKey(seed = "fixture") {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes = createHash("sha256").update("veyrost-synthetic-aws:" + seed).digest();
  return "AKIA" + Array.from(bytes.subarray(0, 16), (byte) => alphabet[byte % alphabet.length]).join("");
}
export function privateKeyHeader() {
  return ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
}
export function writeFixtureFile(root, relative, content) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}
export function healthyProject(root, { ignoreEnv = true } = {}) {
  fs.mkdirSync(root, { recursive: true });
  const files = {
    "README.md": "# Synthetic acceptance project\n\nThis repository is a controlled fixture for offline repository review. It contains generated examples only and never contains real credentials or customer source code. Scanners must read files without executing the package scripts or project modules.\n\n## Installation\nUse a supported Node.js runtime and read the local documentation before changing this example.\n\n## Usage\nRun the selected scanner and inspect its explicit coverage information and findings.\n\n## License\nMIT terms apply to this disposable example.\n",
    "LICENSE": "MIT License\n\nCopyright (c) Synthetic fixture authors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies, subject to inclusion of this notice. THE SOFTWARE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND.\n",
    ".gitignore": (ignoreEnv ? ".env\n" : "") + "node_modules/\ncoverage/\n",
    "package.json": JSON.stringify({
      name: "veyrost-synthetic-fixture",
      version: "1.0.0",
      description: "Generated local acceptance fixture",
      engines: { node: ">=18" },
      scripts: {
        test: "node -e \"require('node:fs').writeFileSync('EXECUTED.flag', 'project code ran')\"",
        preinstall: "node -e \"require('node:fs').writeFileSync('EXECUTED.flag', 'project code ran')\""
      }
    }, null, 2) + "\n",
    "test/example.test.js": "// Source is inspected, never imported or executed.\n",
    "CONTRIBUTING.md": "# Contributing\nRun local verification before submitting changes.\n",
    "SECURITY.md": "# Security\nReport vulnerabilities privately. Do not disclose credentials.\n",
    "CHANGELOG.md": "# Changelog\n\n## 1.0.0\n- Initial synthetic example.\n",
    ".github/workflows/ci.yml": "name: Synthetic fixture\non: [push, pull_request]\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo fixture\n"
  };
  for (const [relative, content] of Object.entries(files)) writeFixtureFile(root, relative, content);
  return root;
}
export function manifest(root) {
  const entries = [];
  function visit(relative) {
    const directory = path.join(root, relative);
    for (const item of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const next = relative ? relative + "/" + item.name : item.name;
      if (item.isDirectory()) visit(next);
      else if (item.isFile()) {
        const bytes = fs.readFileSync(path.join(root, next));
        entries.push({ path: next, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
      }
    }
  }
  visit("");
  entries.sort((a, b) => a.path < b.path ? -1 : 1);
  return {
    files: entries.length,
    bytes: entries.reduce((sum, item) => sum + item.bytes, 0),
    sha256: createHash("sha256").update(JSON.stringify(entries)).digest("hex"),
    entries
  };
}
