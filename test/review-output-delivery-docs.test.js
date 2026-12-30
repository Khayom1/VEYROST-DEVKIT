import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("review delivery guidance distinguishes output failure from gate status",()=>{
  const doc=fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
  assert.match(doc,/a previously determined nonzero outcome is retained/);
  assert.match(doc,/That 1 does not by itself prove that findings met the threshold/);
  assert.match(doc,/an otherwise successful review returns 2, and an already determined/);
  assert.match(doc,/terminal output may be incomplete/);
  assert.match(doc,/stale terminal-output handle \(`ESTALE`\)/);
  assert.match(doc,/Terminal output storage reported a\s+stale file handle\. Check the output destination\.` return 2/);
  assert.match(doc,/older revisions may report a generic stream error/);
  assert.match(doc,/Do not append to\s+a possibly partial redirected file or retry blindly/);

  assert.match(doc,/verify the artifact\s+separately/);
});
