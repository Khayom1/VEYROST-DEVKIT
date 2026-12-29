import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("review delivery guidance distinguishes output failure from gate status",()=>{
  const doc=fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
  assert.match(doc,/a previously determined nonzero outcome is retained/);
  assert.match(doc,/That 1 does not by itself prove that findings met the threshold/);
  assert.match(doc,/an otherwise successful review returns 2, and an already determined/);
  assert.match(doc,/terminal output may be incomplete/);
  assert.match(doc,/verify the artifact\s+separately/);
});
